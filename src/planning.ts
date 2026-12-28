import { dueDate, monthNumber, summary } from "./bills";
import { calendar } from "./credit";
import { available, balances, type Entry, type Data } from "./model";
import { monthly, savings } from "./savings";
import { labels } from "./personal";
import { loanStatus } from "./debts";

export type Budget = { month: string; category: string; limit: number };
export const frequencies = ["Mensual", "Cada 14 días", "Semanal"] as const;
export type Income = {
  id: string;
  name: string;
  amount: number;
  category?: string; // Legacy income schedules
  place: string;
  first: string;
  frequency: (typeof frequencies)[number];
  through: string;
  active: boolean;
};
export type PlannedExpense = {
  id: string;
  name: string;
  amount: number;
  date: string;
};
export type Plan = {
  budgets: Budget[];
  incomes: Income[];
  enabled?: boolean;
  expenses?: PlannedExpense[];
};
export function planningActive(d: Data, day: string) {
  return d.plan?.enabled ?? !!d.plan?.expenses?.some((e) => e.date >= day);
}
export function plannedBetween(d: Data, day: string, end: string) {
  return planningActive(d, day)
    ? (d.plan?.expenses ?? []).filter((e) => e.date >= day && e.date <= end)
    : [];
}
export const emptyPlan = (): Plan => ({ budgets: [], incomes: [] });
export const addDays = (day: string, n: number) =>
  new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
export const diff = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / 86400000;
export const monthEnd = (day: string) =>
  addDays(dueDate(day.slice(0, 7) + "-01", 1), -1);

// Keep the original day as anchor, including after a short month.
export function nextIncome(r: Income, after: string) {
  if (after < r.first) return r.first;
  if (r.frequency === "Mensual") {
    const i = monthNumber(after) - monthNumber(r.first);
    const next = dueDate(r.first, i);
    return next > after ? next : dueDate(r.first, i + 1);
  }
  const step = r.frequency === "Semanal" ? 7 : 14;
  return addDays(r.first, (Math.floor(diff(r.first, after) / step) + 1) * step);
}
export function scheduled(r: Income, after: string, end: string) {
  const dates: string[] = [];
  if (!r.active) return dates;
  let date = nextIncome(r, after > r.through ? after : r.through);
  while (date <= end) {
    dates.push(date);
    const following = nextIncome(r, date);
    if (following <= date) throw Error("Fecha de ingreso fuera de rango.");
    date = following;
  }
  return dates;
}
export function catchUp(plan: Plan, day: string) {
  const entries: Entry[] = [];
  const incomes = plan.incomes.map((r) => {
    const dates = scheduled(r, r.through, day);
    for (const date of dates)
      entries.push({
        id: crypto.randomUUID(),
        kind: "Ingreso",
        date,
        place: r.place,
        description: r.name,
        amount: r.amount,
        created: Date.now(),
      });
    return dates.length ? { ...r, through: dates[dates.length - 1] } : r;
  });
  return { entries, plan: { ...plan, incomes } };
}
export function budgetRows(d: Data, month: string) {
  const spent = new Map(
    monthly(d, month).groups.map((x) => [x.category, x.amount]),
  );
  return (d.plan?.budgets ?? [])
    .filter((b) => b.month === month)
    .map((b) => {
      const used = spent.get(b.category) ?? 0;
      const ratio = used / b.limit;
      return {
        ...b,
        used,
        left: b.limit - used,
        percent: Math.floor(ratio * 100),
        level: ratio >= 0.9 ? "red" : ratio >= 0.7 ? "yellow" : "green",
      };
    })
    .sort((a, b) => b.percent - a.percent);
}
export function copyPrevious(d: Data, month: string) {
  const plan = d.plan ?? emptyPlan();
  const prev = dueDate(month + "-01", -1).slice(0, 7);
  const existing = new Set(
    plan.budgets.filter((b) => b.month === month).map((b) => b.category),
  );
  const copies = plan.budgets
    .filter(
      (b) =>
        b.month === prev &&
        !existing.has(b.category) &&
        labels(d).some((c) => c.active && c.id === b.category),
    )
    .map((b) => ({ ...b, month }));
  return { ...plan, budgets: [...plan.budgets, ...copies] };
}
export function daily(d: Data, day: string) {
  const upcoming = (d.plan?.incomes ?? [])
    .filter((r) => r.active)
    .map((r) => ({
      name: r.name,
      date: nextIncome(r, r.through > day ? r.through : day),
      amount: r.amount,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const next = upcoming[0];
  const end = next ? addDays(next.date, -1) : monthEnd(day);
  const days = diff(day, end) + 1;
  const bills = summary(calendar(d), day, end);
  const current = available(balances(d).total, savings(d), bills.commitments);
  const last = monthEnd(day);
  const extra = bills.pending
    .filter((r) => r.date > last && r.date <= end)
    .reduce((s, r) => s + r.amount - r.reserved, 0);
  const planned = plannedBetween(d, day, end).reduce(
    (sum, e) => sum + e.amount,
    0,
  );
  const pool = current - extra - planned;
  return {
    current,
    planned,
    extra,
    pool,
    days,
    end,
    next,
    amount: Math.max(0, Math.floor(pool / days)),
  };
}
export function projection(d: Data, day: string, end: string) {
  const start = balances(d).total;
  const events: {
    name: string;
    date: string;
    amount: number;
    late: boolean;
  }[] = [];
  for (const e of plannedBetween(d, day, end))
    events.push({
      date: e.date,
      name: "Previsto · " + e.name,
      amount: -e.amount,
      late: false,
    });
  for (const r of d.plan?.incomes ?? []) {
    for (const date of scheduled(r, day, end))
      events.push({ date, name: r.name, amount: r.amount, late: false });
  }
  for (const r of summary(calendar(d), day, end).pending) {
    if (r.date > end) continue;
    events.push({
      name:
        r.bill.name +
        (r.bill.kind === "Cuotas"
          ? " · " + (r.index + 1) + "/" + r.bill.count
          : ""),
      date: r.date,
      late: r.date < day,
      amount: -r.amount,
    });
  }
  for (const loan of d.debts?.loans ?? [])
    if (loan.direction === "Me deben") {
      for (const r of loanStatus(loan).rows)
        if (r.left && r.date >= day && r.date <= end)
          events.push({
            date: r.date,
            name: "Cobro · " + loan.name,
            amount: r.left,
            late: false,
          });
    }
  events.sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);
  let total = start,
    income = 0,
    expenses = 0;
  const rows = events.map((e) => {
    total += e.amount;
    if (e.amount > 0) income += e.amount;
    else expenses -= e.amount;
    return { ...e, balance: total };
  });
  const negative = start < 0 ? day : rows.find((r) => r.balance < 0)?.date;
  return {
    start,
    rows,
    total,
    income,
    expenses,
    negative: negative && negative < day ? day : negative,
  };
}
export function validatePlan(d: Data, unique: (id: string) => void) {
  if (d.plan === undefined) return;
  function check(ok: unknown) {
    if (!ok) throw Error("Revisa los datos de planificación.");
  }
  const validDate = (s: string) =>
    typeof s === "string" &&
    /^[1-9]\d{3}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s);
  const plan = d.plan;
  check(
    plan &&
      Object.keys(plan).every((k) =>
        ["budgets", "incomes", "expenses", "enabled"].includes(k),
      ) &&
      (plan.enabled === undefined || typeof plan.enabled === "boolean") &&
      (plan.expenses === undefined || Array.isArray(plan.expenses)) &&
      Array.isArray(plan.incomes) &&
      Array.isArray(plan.budgets),
  );
  let total = 0;
  for (const e of plan.expenses ?? []) {
    unique(e.id);
    check(
      Object.keys(e).length === 4 &&
        typeof e.name === "string" &&
        e.name.trim() &&
        e.name.length <= 50 &&
        validDate(e.date) &&
        e.date >= "1900-01-01" &&
        e.date <= "9998-12-31" &&
        Number.isSafeInteger(e.amount) &&
        e.amount > 0,
    );
    total += e.amount;
    check(Number.isSafeInteger(total));
  }
  const cats = new Set(labels(d).map((c) => c.id));
  const seen = new Set<string>();
  for (const b of plan.budgets) {
    const key = b.month + "-" + b.category;
    check(
      Object.keys(b).length === 3 &&
        typeof b.month === "string" &&
        validDate(b.month + "-01") &&
        cats.has(b.category) &&
        Number.isSafeInteger(b.limit) &&
        b.limit > 0 &&
        !seen.has(key),
    );
    seen.add(key);
  }
  for (const r of plan.incomes) {
    unique(r.id);
    const p = d.places.find((x) => x.id === r.place);
    check(
      Object.keys(r).length === (Object.hasOwn(r, "category") ? 9 : 8) &&
        typeof r.name === "string" &&
        r.name.trim() &&
        r.name.length <= 50 &&
        Number.isSafeInteger(r.amount) &&
        r.amount > 0 &&
        (r.category === undefined || cats.has(r.category)) &&
        frequencies.includes(r.frequency) &&
        validDate(r.first) &&
        r.first >= "1900-01-01" &&
        r.first <= "9998-12-31" &&
        (r.through === "" || validDate(r.through)) &&
        typeof r.active === "boolean" &&
        p,
    );
    if (r.active && !p?.active)
      throw Error(
        "Cambia el lugar del ingreso recurrente o páusalo antes de archivar este lugar.",
      );
  }
}
