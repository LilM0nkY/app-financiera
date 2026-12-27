import { it, expect } from "vitest";
import {
  snapshot,
  sameTotals,
  agenda,
  variation,
  validateClosings,
} from "./statistics";
import { decode, type Data } from "./model";
import { initialPreferences } from "./personal";
import { settle, type Card } from "./credit";
const day = "2028-02-15",
  month = "2028-02";
const card: Card = {
  cut: 20,
  payDay: 28,
  limit: 120000,
  purchases: [
    {
      id: "p",
      amount: 30000,
      count: 3,
      date: day,
      category: "Comida",
      name: "Prueba",
      created: 1,
    },
  ],
  changes: {},
};
const d: Data = {
  places: [{ id: "a", name: "Ejemplo", active: true }],
  entries: [
    {
      id: "i",
      kind: "Ingreso",
      date: day,
      place: "a",
      category: "Otros",
      amount: 75000,
      created: 1,
    },
  ],
  bills: [
    {
      id: "b",
      kind: "Mensual",
      count: null,
      amount: 8000,
      periods: {},
      first: "2027-12-31",
      name: "Cuenta",
    },
  ],
  card: settle(card, "2028-02-20", "a", day, 3000),
  preferences: initialPreferences(day),
  goals: [],
  debts: { cards: [], loans: [] },
  plan: {
    budgets: [],
    incomes: [
      {
        id: "r",
        category: "Otros",
        name: "Previsto",
        amount: 45000,
        place: "a",
        first: "2028-01-31",
        through: "2028-01-31",
        active: true,
        frequency: "Mensual",
      },
    ],
  },
};
const c = snapshot(d, month, day);
it("cuenta la compra completa y separa el pago y los ingresos previstos", () => {
  expect(c).toMatchObject({ income: 75000, expenses: 30000 });
  expect(
    agenda(d, month, day)
      .filter((x) => x.type === "Pendiente")
      .map((x) => [x.date, x.amount]),
  ).toEqual([
    ["2028-02-28", 7000],
    ["2028-02-29", 8000],
  ]);
  expect(
    agenda(d, month, day)
      .filter((x) => x.type === "Previsto")
      .map((x) => x.date),
  ).toEqual(["2028-02-29"]);
});
it("no proyecta dos veces un pago ni un ingreso ya registrado", () => {
  const paid = settle(d.card!, "2028-02-20", "a", day);
  const events = agenda({ ...d, card: paid }, month, "2028-02-29");
  expect(events.filter((x) => x.type === "Pendiente")).toHaveLength(1);
  expect(events.filter((x) => x.type === "Previsto")).toHaveLength(0);
  expect(snapshot({ ...d, card: paid }, month, day)).toEqual(c);
});
it("conserva el cierre al cambiar los datos y detecta cambios de categoría", () => {
  expect(sameTotals(c, snapshot({ ...d, entries: [] }, month, day))).toBe(
    false,
  );
  expect(
    sameTotals(c, { ...c, groups: [{ ...c.groups[0], name: "Otro" }] }),
  ).toBe(false);
  expect(c.income).toBe(75000);
  expect(sameTotals(c, { ...c, date: "2028-03-01" })).toBe(true);
});
it("compara sin dividir por cero y con balances negativos", () => {
  expect(variation(60, 0)).toEqual({ delta: 60, percent: null });
  expect(variation(-30, -60)).toEqual({ delta: 30, percent: 50 });
  expect(variation(100, 150).percent).toBe(-33.3);
});
it("importa v7 sin cierres y v8 con cierres", () => {
  const payload = { app: "mi-saldo", version: 7, ...d };
  expect(decode(JSON.stringify(payload))).toEqual(d);
  expect(
    decode(JSON.stringify({ ...payload, version: 8, closings: [c] })).closings,
  ).toEqual([c]);
});
it("rechaza duplicados, fechas imposibles y totales inconsistentes", () => {
  for (const list of [
    [c, c],
    [{ ...c, date: "2028-02-30" }],
    [{ ...c, expenses: 200 }],
    [{ ...c, month: "2028-13" }],
    [{ ...c, groups: [...c.groups, ...c.groups], expenses: 60000 }],
  ]) {
    expect(() => validateClosings(list)).toThrow();
  }
});
