import { it, expect, describe } from "vitest";
import {
  amend,
  cycle,
  statements,
  creditTotals,
  replacePurchase,
  settle,
  historyRows,
  calendar,
  type Card,
  type Purchase,
} from "./credit";
import { balances, available, decode, validate, type Data } from "./model";
import { summary } from "./bills";
const p: Purchase = {
  id: "a",
  name: "Ejemplo",
  date: "2024-01-20",
  amount: 100001,
  count: 3,
  created: 1,
  category: "Otros",
};
const c: Card = {
  limit: 300000,
  cut: 20,
  payDay: 5,
  purchases: [p],
  changes: {},
};
const data = (card: Card): Data => ({
  card,
  entries: [
    {
      kind: "Ingreso",
      id: "i",
      category: "Otros",
      date: "2024-01-01",
      amount: 200000,
      created: 0,
      place: "a1",
    },
  ],
  places: [{ id: "a1", name: "Prueba", active: true }],
  bills: [],
});
const close = "2024-01-20";
const liquid = (card: Card, day = "2024-02-01") =>
  available(
    balances(data(card)).total,
    0,
    summary(calendar(data(card)), day).commitments,
  );
describe("Corte y cuotas", () => {
  it.each([
    ["2024-01-19", "2024-01-20", "2024-02-05"],
    ["2024-01-20", "2024-01-20", "2024-02-05"],
    ["2024-01-21", "2024-02-20", "2024-03-05"],
    ["2024-12-21", "2025-01-20", "2025-02-05"],
  ])("asigna %s al cierre y pago correctos", (date, key, due) =>
    expect(cycle(date, c)).toEqual({ close: key, due }),
  );
  it("admite pago en el mismo mes si es posterior", () =>
    expect(cycle(p.date, { cut: 20, payDay: 25 }).due).toBe("2024-01-25"));
  it("si coinciden los días, vence al mes siguiente", () =>
    expect(cycle(p.date, { cut: 20, payDay: 20 }).due).toBe("2024-02-20"));
  it("febrero no desplaza los cierres siguientes", () => {
    const cfg = { cut: 31, payDay: 10 };
    expect(cycle(p.date, cfg, 1).close).toBe("2024-02-29");
    expect(cycle(p.date, cfg, 2).close).toBe("2024-03-31");
    expect(cycle("2025-02-01", cfg).close).toBe("2025-02-28");
  });
  it("distribuye el total exacto sin perder pesos", () =>
    expect(statements(c).map((s) => s.amount)).toEqual([33334, 33334, 33333]));
  it("agrupa cuotas de compras distintas", () => {
    const next = replacePurchase(c, "b", {
      ...p,
      id: "b",
      date: "2024-01-21",
      count: 1,
      amount: 100,
    });
    expect(statements(next)[1].amount).toBe(33434);
    expect(statements(next)[1].lines).toHaveLength(2);
  });
});
describe("Deuda y disponible", () => {
  it("impide pagar antes de la última compra", () =>
    expect(() => settle(c, close, "a1", "2024-01-19")).toThrow());
  it("la compra solo usa cupo y se registra una vez", () => {
    expect(balances(data(c)).total).toBe(200000);
    expect(creditTotals(c).free).toBe(199999);
    expect(
      historyRows(data(c)).filter((x) => x.kind === "Compra"),
    ).toHaveLength(1);
    expect(liquid(c, "2024-01-31")).toBe(200000);
    expect(liquid(c)).toBe(166666);
    expect(liquid(c, "2024-03-01")).toBe(133332);
  });
  it("reserva, corrige, paga y revierte sin duplicar", () => {
    const adjusted = amend(c, close, { corrected: 35000, reserved: 10000 });
    expect(liquid(adjusted, "2024-01-31")).toBe(190000);
    expect(liquid(adjusted)).toBe(165000);
    const paid = settle(adjusted, close, "a1", "2024-02-01");
    expect(creditTotals(paid).debt).toBe(66667);
    expect(balances(validate(data(paid))).total).toBe(165000);
    expect(liquid(paid)).toBe(165000);
    expect(summary(calendar(data(paid)), "2024-02-01").reserved).toBe(0);
    expect(historyRows(data(paid)).map((m) => m.kind)).toEqual([
      "Ingreso",
      "Compra",
      "Pago",
    ]);
    expect(() => settle(paid, close, "a1", "2024-02-01")).toThrow();
    expect(() => replacePurchase(paid, p.id)).toThrow();
    expect(amend(paid, close, { payment: undefined })).toEqual(adjusted);
  });
  it("corrige a cero y permite volver al cálculo original", () => {
    const zero = amend(c, close, { corrected: 0 });
    expect(liquid(zero)).toBe(200000);
    expect(amend(zero, close, { corrected: undefined })).toEqual(c);
  });
  it("editar y borrar recalcula la deuda", () => {
    const edited = replacePurchase(c, p.id, { ...p, amount: 60000 });
    expect(creditTotals(edited).debt).toBe(60000);
    expect(creditTotals(replacePurchase(edited, p.id)).debt).toBe(0);
  });
  it("resta pagos de cuenta y tarjeta juntos", () => {
    const d = data(c);
    d.bills = [
      {
        id: "b",
        name: "Servicio",
        kind: "Única",
        first: "2024-01-01",
        count: 1,
        amount: 1000,
        periods: {},
      },
    ];
    expect(summary(calendar(d), "2024-02-02").overdue).toBe(1000);
    expect(
      available(200000, 0, summary(calendar(d), "2024-02-02").commitments),
    ).toBe(165666);
  });
});
describe("Respaldo de tarjeta", () => {
  const round = (card: Card) =>
    decode(JSON.stringify({ app: "mi-saldo", version: 3, ...data(card) }));
  it("recupera la versión 3 completa", () => {
    const paid = settle(c, close, "a1", "2024-02-05");
    expect(round(paid)).toEqual(data(paid));
  });
  it("rechaza datos inválidos", () => {
    for (const card of [
      { ...c, cut: 32 },
      { ...c, purchases: [p, p] },
      amend(c, "2020-01-01", { corrected: 10 }),
      amend(c, close, { reserved: 99999 }),
      settle(c, close, "x", "2024-02-01"),
      { ...c, purchases: [{ ...p, count: 0 }] },
    ])
      expect(() => round(card)).toThrow();
  });
});
