import { monthNumber } from "./bills";
import { historyRows } from "./credit";
import type { Data, Entry } from "./model";

export type Goal = {
  id: string;
  name: string;
  target: number;
  deadline: string;
  moves: { amount: number; date: string }[];
  expense?: string;
};
export const saved = (g: Goal) => g.moves.reduce((sum, m) => sum + m.amount, 0);
export const savings = (d: Data) =>
  (d.goals ?? []).reduce((total, g) => total + (g.expense ? 0 : saved(g)), 0);
export function status(g: Goal, day: string) {
  const amount = saved(g);
  const left = g.target - amount;
  const months = g.deadline
    ? Math.max(1, monthNumber(g.deadline) - monthNumber(day) + 1)
    : null;
  return {
    amount,
    left,
    percent:
      left === 0 ? 100 : Math.min(99, Math.floor((100 * amount) / g.target)),
    suggestion: months ? Math.ceil(left / months) : null,
  };
}
export function move(g: Goal, amount: number, date: string): Goal {
  const total = saved(g) + amount;
  if (
    g.expense ||
    !Number.isSafeInteger(amount) ||
    amount === 0 ||
    total < 0 ||
    total > g.target
  )
    throw Error("Revisa el monto del abono o retiro.");
  return { ...g, moves: [...g.moves, { amount, date }] };
}
export function finish(g: Goal, place: string, category: string, date: string) {
  if (g.expense || saved(g) !== g.target)
    throw Error(
      "Solo se puede completar una meta activa con todo el dinero reunido.",
    );
  const entry: Entry = {
    id: crypto.randomUUID(),
    kind: "Gasto",
    place,
    category,
    date,
    amount: g.target,
    created: Date.now(),
  };
  return { entry, goal: { ...g, expense: entry.id } };
}
export function validateGoals(d: Data, unique: (id: string) => void) {
  const check = (v: unknown) => {
    if (!v) throw Error("Revisa las metas, sus montos y los gastos asociados.");
  };
  const date = (s: string) =>
    typeof s === "string" &&
    /^[1-9]\d{3}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s);
  const used = new Set(
    d.bills.flatMap((b) => Object.values(b.periods).map((p) => p.payment)),
  );
  if (d.goals === undefined) return;
  check(Array.isArray(d.goals));
  for (const g of d.goals) {
    unique(g.id);
    check(
      Object.keys(g).every((k) =>
        ["id", "name", "target", "deadline", "moves", "expense"].includes(k),
      ) &&
        typeof g.name === "string" &&
        g.name.trim() &&
        g.name.length <= 50 &&
        Number.isSafeInteger(g.target) &&
        g.target > 0 &&
        (g.deadline === "" || date(g.deadline)) &&
        Array.isArray(g.moves),
    );
    let total = 0;
    for (const m of g.moves) {
      check(
        Object.keys(m).length === 2 &&
          date(m.date) &&
          Number.isSafeInteger(m.amount) &&
          m.amount !== 0,
      );
      total += m.amount;
      // The goal may have been reduced after a withdrawal.
      check(Number.isSafeInteger(total) && total >= 0);
    }
    check(total <= g.target);
    if (g.expense !== undefined) {
      const e = d.entries.find((m) => m.id === g.expense);
      check(
        total === g.target &&
          !used.has(g.expense) &&
          e?.kind === "Gasto" &&
          e.amount === g.target,
      );
      used.add(g.expense);
    }
  }
  check(Number.isSafeInteger(savings(d)));
}
export function monthly(d: Data, month: string) {
  const rows = historyRows(d).filter((m) => m.date.slice(0, 7) === month);
  const spending = rows
    .filter((m) => m.kind === "Gasto" || m.kind === "Compra")
    .sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
  const sum = (list: typeof rows) => list.reduce((s, m) => s + m.amount, 0);
  const income = sum(rows.filter((m) => m.kind === "Ingreso"));
  const expenses = sum(spending);
  const groups = [...new Set(spending.map((m) => m.category!))]
    .map((category) => {
      const items = spending.filter((m) => m.category === category);
      return { category, items, amount: sum(items) };
    })
    .sort((a, b) => b.amount - a.amount);
  return { income, expenses, net: income - expenses, groups };
}
