import { it, expect } from "vitest";
import {
  type Card,
  calendar,
  amend,
  creditTotals,
  replacePurchase,
  settle,
  undoPayment,
  simulate,
} from "./credit";
import { loanStatus, type Loan } from "./debts";
import { monthly } from "./savings";
import { type Data, balances, validate, decode } from "./model";
import { projection, emptyPlan } from "./planning";
import { initialPreferences } from "./personal";
const date = "2028-01-15",
  close = "2028-01-20";
const purchase = {
  id: "p1",
  date,
  name: "Ejemplo",
  category: "Otros",
  created: 1,
  count: 3,
  amount: 90000,
};
const card: Card = {
  purchases: [purchase],
  changes: {},
  cut: 20,
  payDay: 25,
  limit: 300000,
};
const payment = { place: "a", date, created: 2, amount: 12000 };
const loan: Loan = {
  id: "l",
  name: "Prueba",
  direction: "Debo",
  place: "a",
  first: "2028-01-31",
  date,
  created: 1,
  amount: 30001,
  count: 3,
  payments: [payment],
};
const data: Data = {
  places: [{ id: "a", name: "Ejemplo", active: true }],
  entries: [],
  bills: [],
  card,
  plan: emptyPlan(),
  preferences: initialPreferences(date),
  goals: [],
};
it("mantiene cierres independientes y excluye deuda anterior del gasto", () => {
  const extra: Card = {
    ...card,
    id: "c2",
    name: "Segunda",
    purchases: [{ ...purchase, id: "p2", charge: "Saldo inicial" }],
  };
  const d = validate({
    ...data,
    debts: { cards: [settle(extra, close, "a", date, 5000)], loans: [] },
  });
  expect(new Set(calendar(d).map((b) => b.id)).size).toBe(6);
  expect(balances(d).total).toBe(-5000);
  expect(projection(d, date, "2028-01-31").total).toBe(-60000);
  expect(monthly(d, "2028-01").expenses).toBe(90000);
  expect(creditTotals(card).debt).toBe(90000);
});
it("libera el apartado por partes y revierte en orden", () => {
  const start = amend(card, close, { reserved: 17000 });
  const partial = settle(start, close, "a", date, 12000);
  expect(creditTotals(partial).pending[0]).toMatchObject({
    reserved: 5000,
    amount: 18000,
  });
  expect(() => settle(partial, close, "a", date, 18001)).toThrow();
  const full = settle(partial, close, "a", date);
  expect(balances(validate({ ...data, card: full })).total).toBe(-30000);
  expect(undoPayment(full, close)).toEqual(partial);
  expect(undoPayment(partial, close)).toEqual(start);
});
it.each([10000, 30000])(
  "acepta compras posteriores a un pago de %i sin perderlo",
  (amount) => {
    const prepaid = settle(card, close, "a", date, amount);
    const updated = replacePurchase(prepaid, "p2", {
      ...purchase,
      id: "p2",
      date: "2028-01-19",
    });
    expect(balances(validate({ ...data, card: updated })).total).toBe(-amount);
    expect(creditTotals(updated).pending[0].amount).toBe(60000 - amount);
  },
);
it("prorratea el costo y respeta el cierre sin cambiar el cupo real", () => {
  const s = simulate(card, "2028-01-21", 90000, 1000, 3);
  expect(s.free).toBe(119000);
  expect(s.schedule.map((x) => x.installment)).toEqual([30334, 30333, 30333]);
  expect(s.schedule[0]).toMatchObject({ due: "2028-02-25", after: 60334 });
  expect(creditTotals(card).free).toBe(210000);
  expect(() => simulate(card, date, 1, 0, 2)).toThrow();
});
it("aplica abonos a la cuota más antigua y vuelve al día original tras febrero", () => {
  expect(loanStatus(loan).rows.map((r) => [r.date, r.left])).toEqual([
    ["2028-01-31", 0],
    ["2028-02-29", 8001],
    ["2028-03-31", 10000],
  ]);
});
it.each(["Debo", "Me deben"] as const)(
  "proyecta capital y cobros de %s fuera del resumen",
  (direction) => {
    const d = validate({
      ...data,
      card: null,
      debts: { cards: [], loans: [{ ...loan, direction }] },
    });
    expect(balances(d).total).toBe(direction === "Debo" ? 18001 : -18001);
    expect(monthly(d, "2028-01")).toMatchObject({ expenses: 0, income: 0 });
    expect(projection(d, date, "2028-03-31").total).toBe(0);
  },
);
it("acepta v6 y v7 y rechaza un cobro superior a la deuda", () => {
  const read = (d: Data, version: number) =>
    decode(JSON.stringify({ app: "mi-saldo", version, ...d }));
  expect(read(data, 6)).toEqual(data);
  const d = { ...data, debts: { cards: [], loans: [{ ...loan, place: "" }] } };
  expect(read(d, 7)).toEqual(d);
  expect(balances(d).total).toBe(-12000);
  expect(() =>
    read(
      {
        ...data,
        debts: {
          cards: [],
          loans: [{ ...loan, payments: [{ ...payment, amount: 30002 }] }],
        },
      },
      7,
    ),
  ).toThrow();
});
