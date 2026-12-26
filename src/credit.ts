import { dueDate, type Bill } from "./bills";
import type { Data, Entry } from "./model";
import { validExtras, type Extras } from "./personal";
export type Purchase = Extras & {
  id: string;
  name: string;
  category: string;
  date: string;
  amount: number;
  count: number;
  created: number;
};
type Payment = { place: string; date: string; amount: number; created: number };
export type Adjustment = {
  corrected?: number;
  reserved?: number;
  payment?: Payment;
};
export type Card = {
  limit: number;
  cut: number;
  payDay: number;
  purchases: Purchase[];
  changes: Record<string, Adjustment>;
};
type Line = { purchase: Purchase; amount: number; number: number };
export type Statement = {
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
        close,
        due,
        original: 0,
        amount: 0,
        reserved: 0,
        lines: [],
      };
      const amount =
        Math.floor(p.amount / p.count) + (i < p.amount % p.count ? 1 : 0);
      s.lines.push({ purchase: p, number: i + 1, amount });
      s.original += amount;
      map.set(close, s);
    }
  }
  return [...map.values()]
    .sort((a, b) => a.close.localeCompare(b.close))
    .map((s) => {
      const change = c.changes[s.close];
      return {
        ...s,
        corrected: change?.corrected,
        amount: change?.corrected ?? s.original,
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
  if (!d.card) return d.bills;
  return [
    ...d.bills,
    ...statements(d.card)
      .filter((s) => s.amount > 0)
      .map((s): Bill => ({
        id: "tc:" + s.close,
        kind: "Única",
        name: "Tarjeta de crédito",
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
  ];
}
export function amend(c: Card, close: string, patch: Adjustment): Card {
  const changes = { ...c.changes };
  const next = { ...changes[close], ...patch };
  if (next.corrected === undefined) delete next.corrected;
  if (!next.reserved) delete next.reserved;
  if (!next.payment) delete next.payment;
  if (Object.keys(next).length) changes[close] = next;
  else delete changes[close];
  return { ...c, changes };
}
export function settle(c: Card, close: string, place: string, date: string) {
  const s = statements(c).find((r) => r.close === close);
  if (!s || s.payment || !s.amount)
    throw Error("Esta factura no tiene saldo pendiente.");
  if (s.lines.some((l) => l.purchase.date > date))
    throw Error("El pago es anterior a una compra de la factura.");
  return amend(c, close, {
    payment: { place, date, amount: s.amount, created: Date.now() },
  });
}
export function replacePurchase(c: Card, id: string, p?: Purchase): Card {
  const purchases = c.purchases.filter((r) => r.id !== id);
  if (p) purchases.push(p);
  const next = { ...c, purchases };
  const after = new Map(statements(next).map((s) => [s.close, s]));
  for (const s of statements(c)) {
    const changed =
      s.lines.some((x) => x.purchase.id === id) ||
      after.get(s.close)?.lines.some((x) => x.purchase.id === id);
    if (!changed) continue;
    if (s.payment)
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
  kind: Entry["kind"] | "Compra" | "Pago";
  label?: string;
  url?: string;
};
export function historyRows(d: Data) {
  const result: HistoryItem[] = [...d.entries];
  if (d.card) {
    for (const p of d.card.purchases)
      result.push({
        ...p,
        place: "",
        kind: "Compra",
        label: p.name,
        url: "/tarjeta/compra/" + p.id,
      });
    for (const [key, a] of Object.entries(d.card.changes))
      if (a.payment)
        result.push({
          ...a.payment,
          kind: "Pago",
          id: "tc:" + key,
          label: "Pago de tarjeta",
          url: "/tarjeta/factura/" + key,
        });
  }
  return result;
}
export function validateCredit(
  d: Data,
  unique: (id: string) => void,
  categories: string[],
) {
  const c = d.card;
  if (c === null || c === undefined) return;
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
    Object.keys(c).length === 5 &&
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
        ].includes(key),
      ) &&
        validExtras(p) &&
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
          ["reserved", "corrected", "payment"].includes(k),
        ),
    );
    check(
      (a.corrected === undefined || int(a.corrected)) &&
        (a.reserved === undefined || int(a.reserved)) &&
        s!.reserved <= s!.amount,
    );
    const pay = a.payment;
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
