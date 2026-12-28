import type { Data, Entry } from "./model";
export type Period = { amount: number; reserved: number; payment?: string };
export type Bill = {
  id: string;
  name: string;
  kind: "Única" | "Mensual" | "Cuotas";
  first: string;
  amount: number;
  count: number | null;
  periods: Record<number, Period>;
};
export type Due = Period & { bill: Bill; index: number; date: string };
export function monthNumber(s: string) {
  return Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7)) - 1;
}
// Start from the original day every time, so February never shifts March.
export function dueDate(first: string, i: number) {
  const m = monthNumber(first) + i;
  const day = Math.min(
    +first.slice(8),
    new Date(Date.UTC(Math.floor(m / 12), (m % 12) + 1, 0)).getUTCDate(),
  );
  return [
    Math.floor(m / 12),
    String((m % 12) + 1).padStart(2, "0"),
    String(day).padStart(2, "0"),
  ].join("-");
}
export function occurrence(bill: Bill, index: number): Due {
  return {
    bill,
    index,
    date: dueDate(bill.first, index),
    ...(bill.periods[index] ?? { amount: bill.amount, reserved: 0 }),
  };
}
export function schedule(bills: Bill[], through: string) {
  const dates: Due[] = [];
  for (const b of bills) {
    let count =
      b.count ?? Math.max(1, monthNumber(through) - monthNumber(b.first) + 2);
    while (b.count === null && b.periods[count - 1]?.payment) count++;
    for (let i = 0; i < count; i++) dates.push(occurrence(b, i));
    // Include reservations and early payments beyond the visible calendar.
    for (const key of Object.keys(b.periods))
      if (+key >= count) dates.push(occurrence(b, +key));
  }
  return dates.sort((a, b) => a.date.localeCompare(b.date));
}
export function summary(bills: Bill[], day: string, through = day) {
  const rows = schedule(bills, through);
  const pending = rows.filter((r) => !r.payment);
  const month = day.slice(0, 7);
  const sum = (list: Due[]) => list.reduce((a, x) => a + x.amount, 0);
  return {
    rows,
    pending,
    monthTotal: sum(pending.filter((x) => x.date.startsWith(month))),
    overdue: sum(pending.filter((x) => x.date < day)),
    reserved: pending.reduce((s, x) => s + x.reserved, 0),
    commitments: pending.map((x) => ({
      pending: x.amount,
      reserved: x.reserved,
      due: x.date.slice(0, 7) <= month,
    })),
  };
}
export function suggestion(row: Due, day: string) {
  return Math.ceil(
    (row.amount - row.reserved) /
      Math.max(1, monthNumber(row.date) - monthNumber(day) + 1),
  );
}
export function progress(b: Bill) {
  const periods = Object.values(b.periods);
  const paid = periods.filter((x) => x.payment).length;
  const remaining =
    ((b.count ?? 0) - periods.length) * b.amount +
    periods.reduce((s, x) => s + (x.payment ? 0 : x.amount), 0);
  return { paid, remaining };
}
export function setPeriod(row: Due, value: Period) {
  return { ...row.bill, periods: { ...row.bill.periods, [row.index]: value } };
}
export function paymentFor(row: Due, place: string, date: string) {
  if (row.payment) throw Error("Ya se pagó este vencimiento.");
  const entry: Entry = {
    id: crypto.randomUUID(),
    kind: "Gasto",
    category: "Cuentas",
    amount: row.amount,
    date,
    created: Date.now(),
    place,
  };
  // Retain the prior reservation only for reversing the payment.
  return {
    entry,
    bill: setPeriod(row, {
      amount: row.amount,
      reserved: row.reserved,
      payment: entry.id,
    }),
  };
}
export function linked(d: Data, id: string) {
  for (const b of d.bills) {
    for (const [i, p] of Object.entries(b.periods))
      if (p.payment === id) return occurrence(b, +i);
  }
}
export function validateBills(d: Data, unique: (id: string) => void) {
  function check(ok: unknown) {
    if (!ok)
      throw Error("Revisa los datos de la cuenta, sus montos y sus pagos.");
  }
  const positive = (n: number) => Number.isSafeInteger(n) && n > 0;
  const entries = new Map(d.entries.map((m) => [m.id, m]));
  const used = new Set<string>();
  check(Array.isArray(d.bills));
  for (const b of d.bills) {
    unique(b.id);
    check(
      Object.keys(b).length === 7 &&
        typeof b.name === "string" &&
        b.name.trim() &&
        b.name.length <= 50 &&
        positive(b.amount),
    );
    check(
      typeof b.first === "string" &&
        /^[1-9]\d{3}-\d\d-\d\d$/.test(b.first) &&
        Number.isFinite(Date.parse(b.first)) &&
        new Date(b.first).toISOString().startsWith(b.first),
    );
    check(
      (b.kind === "Única" && b.count === 1) ||
        (b.kind === "Mensual" && (b.count === null || positive(b.count))) ||
        (b.kind === "Cuotas" &&
          b.count !== null &&
          positive(b.count) &&
          b.count <= 1200),
    );
    if (b.count !== null)
      check(
        monthNumber(b.first) + b.count <= 120000 &&
          Number.isSafeInteger(b.amount * b.count),
      );
    check(
      b.periods && typeof b.periods === "object" && !Array.isArray(b.periods),
    );
    for (const [i, p] of Object.entries(b.periods)) {
      check(
        /^(0|[1-9]\d*)$/.test(i) &&
          +i < (b.count ?? Infinity) &&
          monthNumber(b.first) + Number(i) < 120000,
      );
      check(
        positive(p.amount) &&
          Number.isSafeInteger(p.reserved) &&
          p.reserved >= 0 &&
          p.reserved <= p.amount &&
          Object.keys(p).every((k) =>
            ["amount", "payment", "reserved"].includes(k),
          ),
      );
      if (p.payment !== undefined) {
        const entry = entries.get(p.payment);
        check(
          !used.has(p.payment) &&
            entry?.kind === "Gasto" &&
            entry.category === "Cuentas" &&
            entry.amount === p.amount,
        );
        used.add(p.payment);
      }
    }
    if (b.count !== null) check(Number.isSafeInteger(progress(b).remaining));
  }
}

export const duePath = (r: Due) =>
  r.bill.id.startsWith("loan:")
    ? "/prestamos/" + r.bill.id.split(":")[1]
    : r.bill.id.startsWith("tc:")
      ? "/tarjeta/factura/" + r.bill.id.slice(3)
      : "/cuentas/" + r.bill.id + "/" + r.index;
