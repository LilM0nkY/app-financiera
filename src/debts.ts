import type { Card, HistoryItem, Payment } from "./credit";
import { dueDate, type Bill } from "./bills";
import type { Data } from "./model";

export type Loan = {
  id: string;
  name: string;
  direction: "Debo" | "Me deben";
  amount: number;
  first: string;
  count: number;
  date: string;
  place: string;
  created: number;
  payments: Payment[];
};
export type Debts = { cards: Card[]; loans: Loan[] };
export const emptyDebts = (): Debts => ({ cards: [], loans: [] });
export const cards = (d: Data) => [
  ...(d.card ? [d.card] : []),
  ...(d.debts?.cards ?? []),
];
export const cardName = (c: Card) => c.name || "Tarjeta de crédito";
export const cardPath = (c: Card) =>
  c.id ? "/tarjeta/ver/" + c.id : "/tarjeta";
export const statementKey = (c: Card, close: string) =>
  c.id ? c.id + ":" + close : close;
export const split = (amount: number, count: number, i: number) =>
  Math.floor(amount / count) + (i < amount % count ? 1 : 0);
export function loanStatus(l: Loan) {
  const paid = l.payments.reduce((a, p) => a + p.amount, 0);
  let credit = paid;
  const rows = Array.from({ length: l.count }, (_, i) => {
    const value = split(l.amount, l.count, i);
    const left = Math.max(0, value - credit);
    credit = Math.max(0, credit - value);
    return { i, date: dueDate(l.first, i), value, left };
  });
  return {
    rows,
    paid,
    left: l.amount - paid,
    next: rows.find((r) => r.left > 0),
  };
}
export function loanBills(d: Data): Bill[] {
  return (d.debts?.loans ?? [])
    .filter((l) => l.direction === "Debo")
    .flatMap((l) =>
      loanStatus(l)
        .rows.filter((r) => r.left)
        .map((r): Bill => ({
          id: "loan:" + l.id + ":" + r.i,
          kind: "Única",
          count: 1,
          name: l.name + (l.count > 1 ? " · " + (r.i + 1) + "/" + l.count : ""),
          amount: r.left,
          first: r.date,
          periods: {},
        })),
    );
}
export function loanMoves(l: Loan): HistoryItem[] {
  const dir = l.direction === "Debo" ? 1 : -1;
  const make = (p: Payment, n: number): HistoryItem => ({
    ...p,
    amount: (n ? -dir : dir) * p.amount,
    id: "loan:" + l.id + ":" + n,
    kind: "Préstamo",
    label:
      (n
        ? dir === 1
          ? "Abono"
          : "Cobro"
        : dir === 1
          ? "Recibido"
          : "Prestado") +
      " · " +
      l.name,
    url: "/prestamos/" + l.id,
  });
  const initial = l.place
    ? [
        make(
          {
            date: l.date,
            place: l.place,
            amount: l.amount,
            created: l.created,
          },
          0,
        ),
      ]
    : [];
  return initial.concat(l.payments.map((p, i) => make(p, i + 1)));
}
export function validateDebts(d: Data, unique: (id: string) => void) {
  if (d.debts === undefined) return;
  const check = (ok: unknown) => {
    if (!ok)
      throw Error("Revisa los préstamos, los pagos y los alias de tarjeta.");
  };
  const debts = d.debts;
  check(
    debts &&
      Object.keys(debts).length === 2 &&
      Array.isArray(debts.cards) &&
      Array.isArray(debts.loans) &&
      (!debts.cards.length || d.card),
  );
  const aliases = new Set<string>();
  for (const c of cards(d)) {
    if (c === d.card) check(c.id === undefined);
    else {
      check(!!c.id && !!c.name);
      unique(c.id!);
    }
    const name = cardName(c).trim().toLowerCase();
    if (aliases.has(name))
      throw Error("Usa un alias distinto para cada tarjeta.");
    aliases.add(name);
  }
  const date = (s: string) =>
    typeof s === "string" &&
    /^[1-9]\d{3}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s);
  const money = (x: number) => Number.isSafeInteger(x) && x > 0;
  const place = (id: string) => d.places.some((p) => p.id === id);
  for (const l of debts.loans) {
    unique(l.id);
    check(
      Object.keys(l).length === 10 &&
        typeof l.name === "string" &&
        l.name.trim() &&
        l.name.length <= 50 &&
        ["Debo", "Me deben"].includes(l.direction) &&
        money(l.amount) &&
        money(l.count) &&
        l.count <= 1200 &&
        l.count <= l.amount &&
        date(l.first) &&
        date(l.date) &&
        date(dueDate(l.first, l.count - 1)) &&
        (!l.place ? l.place === "" : place(l.place) && l.date <= l.first) &&
        money(l.created) &&
        Array.isArray(l.payments),
    );
    let left = l.amount;
    for (const p of l.payments) {
      check(
        Object.keys(p).length === 4 &&
          place(p.place) &&
          date(p.date) &&
          (!l.place || p.date >= l.date) &&
          money(p.amount) &&
          money(p.created) &&
          p.amount <= left,
      );
      left -= p.amount;
    }
  }
}
