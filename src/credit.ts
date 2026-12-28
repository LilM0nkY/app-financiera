import { dueDate, type Bill } from "./bills";
import type { Data, Entry } from "./model";
import { validExtras, type Extras } from "./personal";
import {
  cards,
  cardName,
  statementKey,
  loanBills,
  loanMoves,
  split,
} from "./debts";
export type Purchase = Extras & {
  expenseId?: string;
  charge?: "Saldo inicial" | "Interés" | "Comisión";
  id: string;
  name: string;
  category: string;
  date: string;
  amount: number;
  count: number;
  created: number;
};
export type Payment = {
  place: string;
  date: string;
  amount: number;
  created: number;
};
export type Adjustment = {
  partials?: (Payment & { released: number })[];
  corrected?: number;
  reserved?: number;
  payment?: Payment;
};
export type Card = {
  id?: string;
  name?: string;
  limit: number;
  cut: number;
  payDay: number;
  purchases: Purchase[];
  changes: Record<string, Adjustment>;
};
type Line = { purchase: Purchase; amount: number; number: number };
export type Statement = {
  billed: number;
  paid: number;
  close: string;
  due: string;
  lines: Line[];
  original: number;
  amount: number;
  reserved: number;
  payment?: Payment;
  corrected?: number;
};
const anchor = (date: string, n: number) =>
  date.slice(0, 8) + String(n).padStart(2, "0");
export function cycle(
  date: string,
  c: Pick<Card, "cut" | "payDay">,
  offset = 0,
) {
  const base = anchor(date, c.cut);
  const close = dueDate(base, offset + (date > dueDate(base, 0) ? 1 : 0));
  const payment = anchor(close, c.payDay);
  const due = dueDate(payment, dueDate(payment, 0) <= close ? 1 : 0);
  return { close, due };
}
export function statements(c: Card) {
  const map = new Map<string, Statement>();
  for (const p of c.purchases) {
    for (let i = 0; i < p.count; i++) {
      const { close, due } = cycle(p.date, c, i);
      const s: Statement = map.get(close) ?? {
        billed: 0,
        paid: 0,
        close,
        due,
        original: 0,
        amount: 0,
        reserved: 0,
        lines: [],
      };
      const amount = split(p.amount, p.count, i);
      s.lines.push({ purchase: p, number: i + 1, amount });
      s.original += amount;
      map.set(close, s);
    }
  }
  return [...map.values()]
    .sort((a, b) => a.close.localeCompare(b.close))
    .map((s) => {
      const change = c.changes[s.close];
      const billed = change?.corrected ?? s.original;
      const paid = (change?.partials ?? []).reduce((n, p) => n + p.amount, 0);
      return {
        ...s,
        billed,
        paid,
        corrected: change?.corrected,
        amount: billed - paid,
        reserved: change?.reserved ?? 0,
        payment: change?.payment,
      };
    });
}
export function creditTotals(c: Card) {
  const rows = statements(c);
  const pending = rows.filter((s) => !s.payment && s.amount > 0);
  const debt = pending.reduce((a, s) => a + s.amount, 0);
  return { rows, pending, debt, free: c.limit - debt };
}
// Only project statements into the calendar. No duplicate bill records are persisted.
export function calendar(d: Data): Bill[] {
  return [
    ...d.bills,
    ...loanBills(d),
    ...cards(d).flatMap((c) =>
      statements(c)
        .filter((s) => s.amount > 0)
        .map((s): Bill => ({
          id: "tc:" + statementKey(c, s.close),
          kind: "Única",
          name: cardName(c),
          first: s.due,
          count: 1,
          amount: s.amount,
          periods: {
            0: {
              amount: s.amount,
              reserved: s.reserved,
              payment: s.payment ? "paid" : undefined,
            },
          },
        })),
    ),
  ];
}
export function amend(c: Card, close: string, patch: Adjustment): Card {
  const changes = { ...c.changes };
  const next = { ...changes[close], ...patch };
  if (next.corrected === undefined) delete next.corrected;
  if (!next.reserved) delete next.reserved;
  if (!next.payment) delete next.payment;
  if (!next.partials?.length) delete next.partials;
  if (Object.keys(next).length) changes[close] = next;
  else delete changes[close];
  return { ...c, changes };
}
export function settle(
  c: Card,
  close: string,
  place: string,
  date: string,
  value?: number,
) {
  const s = statements(c).find((r) => r.close === close);
  if (!s || s.payment || !s.amount)
    throw Error("Esta factura no tiene saldo pendiente.");
  if (s.lines.some((l) => l.purchase.date > date))
    throw Error("El pago es anterior a una compra de la factura.");
  const amount = value ?? s.amount;
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > s.amount)
    throw Error("El abono debe ser positivo y no superar el saldo pendiente.");
  if (amount < s.amount) {
    const released = Math.min(amount, s.reserved);
    return amend(c, close, {
      reserved: s.reserved - released,
      partials: [
        ...(c.changes[close]?.partials ?? []),
        { amount, place, date, created: Date.now(), released },
      ],
    });
  }
  return amend(c, close, {
    payment: { place, date, amount: s.amount, created: Date.now() },
  });
}
export function undoPayment(c: Card, close: string) {
  const a = c.changes[close];
  if (a?.payment) return amend(c, close, { payment: undefined });
  const last = a?.partials?.at(-1);
  if (!last) throw Error("No hay pagos que deshacer.");
  return amend(c, close, {
    partials: a.partials!.slice(0, -1),
    reserved: (a.reserved ?? 0) + last.released,
  });
}
export function simulate(
  c: Card,
  date: string,
  price: number,
  fee: number,
  count: number,
) {
  const total = price + fee;
  if (
    !Number.isSafeInteger(total) ||
    price <= 0 ||
    fee < 0 ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > 1200 ||
    count > total
  )
    throw Error("Revisa el costo y las cuotas.");
  const { rows, free } = creditTotals(c);
  const current = new Map(rows.map((s) => [s.close, s]));
  const schedule = Array.from({ length: count }, (_, i) => {
    const { close, due } = cycle(date, c, i);
    const previous = current.get(close);
    const installment = split(total, count, i);
    const before = previous && !previous.payment ? previous.amount : 0;
    return {
      close,
      due,
      installment,
      before,
      after: before + installment,
      locked:
        !!previous &&
        (!!previous.payment ||
          !!previous.paid ||
          previous.corrected !== undefined),
    };
  });
  return { total, free: free - total, schedule };
}
export function replacePurchase(c: Card, id: string, p?: Purchase): Card {
  const purchases = c.purchases.filter((r) => r.id !== id);
  if (p) purchases.push(p);
  let next = { ...c, purchases };
  const after = new Map(statements(next).map((s) => [s.close, s]));
  for (const s of statements(c)) {
    const changed =
      s.lines.some((x) => x.purchase.id === id) ||
      after.get(s.close)?.lines.some((x) => x.purchase.id === id);
    if (!changed) continue;
    const adding = p && !c.purchases.some((item) => item.id === id);
    if (adding && s.corrected === undefined) {
      // A new charge after an early payoff reopens the cycle with the original payment intact.
      if (s.payment)
        next = amend(next, s.close, {
          payment: undefined,
          reserved: 0,
          partials: [
            ...(c.changes[s.close]?.partials ?? []),
            { ...s.payment, released: s.reserved },
          ],
        });
      continue;
    }
    if (s.payment || s.paid)
      throw Error(
        "Deshaz primero el pago de la factura del " +
          s.close.split("-").reverse().join("-") +
          ".",
      );
    if (s.corrected !== undefined)
      throw Error(
        "Restablece el monto calculado del cierre del " +
          s.close.split("-").reverse().join("-") +
          " antes de modificar sus compras.",
      );
    if (s.reserved > (after.get(s.close)?.amount ?? 0))
      throw Error("Reduce primero el apartado de esa factura.");
  }
  return next;
}
export type HistoryItem = Omit<Entry, "kind"> & {
  kind: Entry["kind"] | "Compra" | "Pago" | "Préstamo" | "Saldo inicial";
  cardLabel?: string;
  label?: string;
  url?: string;
};
export function historyRows(d: Data) {
  // Ignore expense labels on older income records without changing stored entries.
  const result: HistoryItem[] = d.entries.map((m) =>
    m.kind === "Ingreso" && m.category ? { ...m, category: undefined } : m,
  );
  for (const l of d.debts?.loans ?? []) result.push(...loanMoves(l));
  for (const c of cards(d)) {
    for (const p of c.purchases) {
      if (p.expenseId) continue;
      result.push({
        ...p,
        place: "",
        kind: p.charge === "Saldo inicial" ? "Saldo inicial" : "Compra",
        cardLabel: cardName(c),
        label: p.name,
        url: "/tarjeta/compra/" + p.id,
      });
    }
    for (const [key, a] of Object.entries(c.changes))
      for (const [i, p] of payments(a).entries())
        result.push({
          ...p,
          kind: "Pago",
          id: "tc:" + statementKey(c, key) + ":" + i,
          label: c.name ? "Pago · " + c.name : "Pago de tarjeta",
          url: "/tarjeta/factura/" + statementKey(c, key),
        });
  }
  return result;
}
export const payments = (a: Adjustment): Payment[] => [
  ...(a.partials ?? []),
  ...(a.payment ? [a.payment] : []),
];
export function validateCredit(
  d: Data,
  unique: (id: string) => void,
  categories: string[],
) {
  for (const c of cards(d)) {
    function check(v: unknown) {
      if (!v)
        throw Error(
          "Revisa la tarjeta, las fechas y los montos de sus facturas.",
        );
    }
    const int = (n: number) => Number.isSafeInteger(n) && n >= 0;
    const date = (s: string) =>
      typeof s === "string" &&
      /^[1-9]\d{3}-\d\d-\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().startsWith(s);
    check(
      Object.keys(c).every((k) =>
        [
          "limit",
          "cut",
          "payDay",
          "changes",
          "purchases",
          "id",
          "name",
        ].includes(k),
      ) &&
        (c.name === undefined ||
          (typeof c.name === "string" &&
            c.name.trim() &&
            c.name.length <= 30 &&
            !/\d{12}/.test(c.name.replace(/\D/g, "")))) &&
        int(c.limit) &&
        c.limit > 0 &&
        [c.cut, c.payDay].every((x) => int(x) && x > 0 && x <= 31),
    );
    check(
      Array.isArray(c.purchases) &&
        c.changes &&
        typeof c.changes === "object" &&
        !Array.isArray(c.changes),
    );
    for (const p of c.purchases) {
      unique(p.id);
      check(
        Object.keys(p).every((key) =>
          [
            "id",
            "name",
            "category",
            "date",
            "amount",
            "count",
            "created",
            "favorite",
            "description",
            "charge",
            "expenseId",
          ].includes(key),
        ) &&
          validExtras(p) &&
          (p.charge === undefined ||
            ["Saldo inicial", "Interés", "Comisión"].includes(p.charge)) &&
          typeof p.name === "string" &&
          p.name.trim() &&
          p.name.length <= 50 &&
          categories.includes(p.category) &&
          date(p.date) &&
          int(p.amount) &&
          int(p.count) &&
          p.count > 0 &&
          p.count <= 1200 &&
          p.count <= p.amount &&
          int(p.created),
      );
      check(date(cycle(p.date, c, p.count - 1).due));
    }
    const { rows, debt } = creditTotals(c);
    check(int(debt) && rows.every((x) => int(x.original)));
    const map = new Map(rows.map((s) => [s.close, s]));
    for (const [key, a] of Object.entries(c.changes)) {
      const s = map.get(key);
      check(
        s &&
          a &&
          typeof a === "object" &&
          !Array.isArray(a) &&
          Object.keys(a).every((k) =>
            ["reserved", "corrected", "payment", "partials"].includes(k),
          ),
      );
      check(
        (a.corrected === undefined || int(a.corrected)) &&
          (a.reserved === undefined || int(a.reserved)) &&
          s!.reserved <= s!.amount,
      );
      const pay = a.payment;
      if (a.partials !== undefined) {
        check(
          Array.isArray(a.partials) &&
            a.partials.length > 0 &&
            s!.amount > 0 &&
            int(s!.paid),
        );
        for (const p of a.partials)
          check(
            Object.keys(p).length === 5 &&
              int(p.amount) &&
              p.amount > 0 &&
              int(p.released) &&
              p.released <= p.amount &&
              int(p.created) &&
              d.places.some((x) => x.id === p.place) &&
              date(p.date) &&
              s!.lines.some((l) => l.purchase.date <= p.date),
          );
      }
      if (pay !== undefined)
        check(
          pay &&
            Object.keys(pay).length === 4 &&
            pay.amount === s!.amount &&
            pay.amount > 0 &&
            d.places.some((p) => p.id === pay.place) &&
            date(pay.date) &&
            s!.lines.every((l) => l.purchase.date <= pay.date) &&
            int(pay.created),
        );
    }
  }
}
