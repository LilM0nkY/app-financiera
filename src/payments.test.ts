import { it, expect } from "vitest";
import { balances, validate, type Entry, type Data } from "./model";
import { settle, statements, creditTotals, historyRows } from "./credit";
import { expenseCards, allocate, validParts } from "./payments";
import { daily } from "./planning";
import { monthly } from "./savings";
import { emptyFilters, filterRows } from "./personal";
import { simulateExpense } from "./simulation";
const date = "2027-01-10";
const card = { limit: 80000, purchases: [], changes: {}, cut: 15, payDay: 20 };
const d: Data = {
  bills: [],
  places: [
    { id: "a", active: true, name: "Caja" },
    { id: "b", active: true, name: "Banco" },
  ],
  entries: [],
  card,
  debts: { loans: [], cards: [{ ...card, id: "z", name: "Otra", cut: 5 }] },
};
const parts = allocate(
  [
    { key: "place:a", amount: 10000 },
    { key: "place:b", amount: 20000 },
    { key: "main", amount: 30001, count: 3 },
    { key: "card:z", amount: 0, count: 2 },
  ],
  80001,
);
const e: Entry = {
  id: "sale",
  amount: 80001,
  place: "a",
  date,
  created: 1,
  kind: "Gasto",
  category: "Comida",
  parts,
};
function apply(data: Data, item?: Entry): Data {
  const [card, ...cards] = expenseCards(data, e.id, item);
  return validate({
    ...data,
    card,
    entries: item ? [item] : [],
    debts: { loans: [], cards },
  });
}
it("suma una vez el gasto, reparte el peso sobrante y coincide con la simulación", () => {
  const next = apply(d, e);
  expect([...balances(next).byPlace.values()]).toEqual([-10000, -20000]);
  expect(creditTotals(next.card!).debt).toBe(30001);
  expect(statements(next.card!).map((s) => s.amount)).toEqual([
    10001, 10000, 10000,
  ]);
  expect(statements(next.debts!.cards[0]).map((s) => s.due)).toEqual([
    "2027-02-20",
    "2027-03-20",
  ]);
  expect(historyRows(next)).toHaveLength(1);
  expect(monthly(next, "2027-01").expenses).toBe(80001);
  expect(daily(next, date).current).toBe(-40001);
  expect(simulateExpense(d, date, e.amount, parts).available).toBe(-40001);
  for (const place of ["a", "b", ":credit"])
    expect(filterRows(next, { ...emptyFilters, place })).toHaveLength(1);
});
it("editar y borrar actualiza todas las tarjetas sin dejar cuotas sueltas", () => {
  const next = apply(d, e);
  const edited = apply(next, {
    ...e,
    amount: 40000,
    parts: [parts[0], { key: "main", amount: 30000, count: 2 }],
  });
  expect(statements(edited.card!)).toHaveLength(2);
  expect(edited.debts!.cards[0].purchases).toHaveLength(0);
  expect(historyRows(apply(edited))).toHaveLength(0);
  expect(apply(edited).card!.purchases).toHaveLength(0);
});
it("protege facturas pagadas y pagar no duplica el gasto", () => {
  const next = apply(d, e);
  const paid = validate({
    ...next,
    card: settle(next.card!, "2027-01-15", "a", "2027-01-20"),
  });
  expect(monthly(paid, "2027-01").expenses).toBe(80001);
  expect(() => apply(paid)).toThrow(/Deshaz/);
  expect(
    apply(paid, { ...e, description: "Otro nombre" }).card!.purchases[0].name,
  ).toBe("Otro nombre");
});
it("rechaza repartos incoherentes y vínculos incompletos en el respaldo", () => {
  const next = apply(d, e);
  expect(() => validate({ ...next, entries: [] })).toThrow();
  expect(() => validate({ ...next, card })).toThrow();
  expect(() =>
    validate({ ...next, entries: [{ ...e, amount: 100 }] }),
  ).toThrow();
  expect(validParts([parts[0], parts[0]], 20000)).toBe(false);
  expect(validParts([{ key: "main", amount: 2, count: 3 }], 2)).toBe(false);
  expect(validParts([{ key: "main", amount: 3, count: 0 }], 3)).toBe(false);
});
