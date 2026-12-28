import { cardKey, type Part } from "./payments";
import { balances, type Data } from "./model";
import { cardName, cards, split } from "./debts";
import { creditTotals, cycle } from "./credit";
import { daily, monthEnd } from "./planning";

export function paymentMethods(d: Data) {
  const { byPlace } = balances(d);
  return [
    ...d.places
      .filter((p) => p.active)
      .map((p) => ({
        key: "place:" + p.id,
        name: p.name,
        balance: byPlace.get(p.id)!,
        card: undefined,
      })),
    ...cards(d).map((card) => ({
      key: cardKey(card),
      name: cardName(card),
      balance: creditTotals(card).free,
      card,
    })),
  ];
}

export function simulateExpense(
  d: Data,
  day: string,
  total: number,
  parts: Part[],
  plannedId?: string,
) {
  if (!Number.isSafeInteger(total) || total <= 0 || !parts.length)
    throw Error("Indica el monto y elige cómo pagar.");
  const methods = paymentMethods(d);
  const seen = new Set<string>();
  const plan = d.plan;
  // When testing a listed expense, replace the estimate only in this calculation.
  const info = daily(
    plannedId && plan
      ? {
          ...d,
          plan: {
            ...plan,
            expenses: plan.expenses?.filter((e) => e.id !== plannedId),
          },
        }
      : d,
    day,
  );
  let cash = 0,
    credit = 0,
    thisMonth = 0,
    untilIncome = 0;
  const rows = parts.map(({ key, amount, count = 1 }) => {
    const method = methods.find((m) => m.key === key);
    if (
      !method ||
      seen.has(key) ||
      !Number.isInteger(count) ||
      count < 1 ||
      count > Math.min(1200, amount) ||
      (!method?.card && count !== 1) ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    )
      throw Error("Elige métodos distintos con montos mayores a cero.");
    seen.add(key);
    const due = method.card ? cycle(day, method.card).due : undefined;
    if (due) {
      credit += amount;
      for (let i = 0; i < count; i++) {
        const date = cycle(day, method.card!, i).due;
        const cuota = split(amount, count, i);
        if (date <= monthEnd(day)) thisMonth += cuota;
        else if (date <= info.end) untilIncome += cuota;
      }
    } else cash += amount;
    return {
      key,
      name: method.name,
      amount,
      due,
      first: split(amount, count, 0),
      count,
      left: method.balance - amount,
    };
  });
  if (cash + credit !== total)
    throw Error("Los montos deben sumar el total de la compra.");
  return {
    rows,
    cash,
    credit,
    total: balances(d).total - cash,
    available: info.current - cash - thisMonth,
    pool: info.pool - cash - thisMonth - untilIncome,
    end: info.end,
  };
}
