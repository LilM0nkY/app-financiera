import type { Data } from "./model";
import { monthly } from "./savings";
import { categoryFor } from "./personal";
import { calendar, historyRows } from "./credit";
import { duePath, linked, summary } from "./bills";
import { loanStatus } from "./debts";
import { monthEnd, scheduled, addDays, plannedBetween } from "./planning";

export type Closing = {
  month: string;
  date: string;
  income: number;
  expenses: number;
  groups: { category: string; name: string; amount: number }[];
};
export function snapshot(d: Data, month: string, date: string): Closing {
  const { income, expenses, groups } = monthly(d, month);
  return {
    month,
    date,
    income,
    expenses,
    groups: groups.map(({ category, amount }) => ({
      category,
      name: categoryFor(d, category)!.name,
      amount,
    })),
  };
}
export function sameTotals(a: Closing, b: Closing) {
  const other = new Map(b.groups.map((g) => [g.category, g]));
  return (
    a.income === b.income &&
    a.expenses === b.expenses &&
    a.groups.length === b.groups.length &&
    a.groups.every(
      (g) =>
        other.get(g.category)?.amount === g.amount &&
        other.get(g.category)?.name === g.name,
    )
  );
}
export function validateClosings(list: Closing[]) {
  const seen = new Set<string>();
  const money = (n: number) => Number.isSafeInteger(n) && n >= 0;
  function check(ok: unknown) {
    if (!ok) throw Error("Revisa los cierres mensuales del respaldo.");
  }
  check(Array.isArray(list));
  for (const c of list) {
    check(
      c &&
        Object.keys(c).length === 5 &&
        typeof c.month === "string" &&
        /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(c.month) &&
        !seen.has(c.month) &&
        typeof c.date === "string" &&
        /^[1-9]\d{3}-\d\d-\d\d$/.test(c.date) &&
        Number.isFinite(Date.parse(c.date)) &&
        new Date(c.date).toISOString().startsWith(c.date) &&
        c.date.slice(0, 7) >= c.month &&
        money(c.income) &&
        money(c.expenses) &&
        Array.isArray(c.groups),
    );
    seen.add(c.month);
    const categories = new Set<string>();
    let sum = 0;
    for (const g of c.groups) {
      check(
        g &&
          Object.keys(g).length === 3 &&
          typeof g.category === "string" &&
          /^[-\w]{1,80}$/.test(g.category) &&
          !categories.has(g.category) &&
          typeof g.name === "string" &&
          g.name.trim() &&
          g.name.length <= 30 &&
          money(g.amount) &&
          g.amount > 0,
      );
      categories.add(g.category);
      sum += g.amount;
    }
    check(sum === c.expenses);
  }
}
export function variation(now: number, prior: number) {
  const delta = now - prior;
  return {
    delta,
    percent:
      prior === 0 ? null : Math.round((delta / Math.abs(prior)) * 1000) / 10,
  };
}
export type DayEvent = {
  to?: string;
  date: string;
  name: string;
  detail: string;
  amount: number;
  type: "Entrada" | "Gasto" | "Movimiento" | "Pendiente" | "Previsto";
};
export function agenda(d: Data, month: string, day: string) {
  const events: DayEvent[] = [];
  const end = monthEnd(month + "-01");
  for (const m of historyRows(d)) {
    if (!m.date.startsWith(month)) continue;
    const type =
      m.kind === "Ingreso"
        ? "Entrada"
        : m.kind === "Compra" || m.kind === "Gasto"
          ? "Gasto"
          : "Movimiento";
    events.push({
      date: m.date,
      name:
        m.description ||
        m.label ||
        linked(d, m.id)?.bill.name ||
        d.goals?.find((g) => g.expense === m.id)?.name ||
        categoryFor(d, m.category)?.name ||
        m.kind,
      detail: m.kind + (m.cardLabel ? " · " + m.cardLabel : ""),
      amount: m.kind === "Pago" ? -m.amount : m.amount,
      type,
    });
  }
  for (const r of summary(calendar(d), day, end).pending) {
    if (r.date.startsWith(month))
      events.push({
        date: r.date,
        name: r.bill.name,
        to: duePath(r),
        detail: r.date < day ? "Pago atrasado" : "Por pagar",
        amount: r.amount,
        type: "Pendiente",
      });
  }
  for (const e of plannedBetween(d, day, end))
    if (e.date.startsWith(month))
      events.push({
        date: e.date,
        name: e.name,
        amount: -e.amount,
        detail: "Gasto previsto",
        type: "Previsto",
        to: "/plan",
      });
  const start = addDays(month + "-01", -1);
  for (const r of d.plan?.incomes ?? []) {
    for (const date of scheduled(r, start > day ? start : day, end))
      events.push({
        date,
        name: r.name,
        detail: "Ingreso previsto",
        amount: r.amount,
        type: "Previsto",
      });
  }
  for (const l of d.debts?.loans ?? [])
    if (l.direction === "Me deben") {
      for (const r of loanStatus(l).rows)
        if (r.left && r.date.startsWith(month))
          events.push({
            date: r.date,
            name: l.name,
            detail: r.date < day ? "Cobro atrasado" : "Por cobrar",
            amount: r.left,
            type: "Previsto",
          });
    }
  return events.sort((a, b) => a.date.localeCompare(b.date));
}
