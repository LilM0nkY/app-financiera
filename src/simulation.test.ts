import { describe, it, expect } from "vitest";
import { simulateExpense } from "./simulation";
import { daily, emptyPlan, planningActive, projection } from "./planning";
import { balances, validate, type Data } from "./model";
import { agenda } from "./statistics";
const day = "2027-01-10";
const item = { id: "s", name: "Prueba", date: "2027-01-11", amount: 22000 };
const card = { limit: 80000, purchases: [], changes: {}, cut: 15, payDay: 20 };
const d: Data = {
  places: [
    { id: "a", active: true, name: "Caja" },
    { id: "b", active: true, name: "Banco" },
  ],
  entries: [
    {
      id: "m",
      place: "a",
      date: day,
      kind: "Ingreso",
      amount: 110000,
      created: 1,
    },
  ],
  bills: [],
  plan: { ...emptyPlan(), expenses: [item] },
  card,
};
describe("Planificación opcional", () => {
  it("no activa los planes antiguos y respeta la pausa y el fin del plan", () => {
    expect(planningActive({ ...d, plan: emptyPlan() }, day)).toBe(false);
    expect(planningActive(d, day)).toBe(true);
    expect(planningActive(d, "2027-01-12")).toBe(false);
    expect(
      planningActive({ ...d, plan: { ...emptyPlan(), enabled: true } }, day),
    ).toBe(true);
    const paused = { ...d, plan: { ...d.plan!, enabled: false } };
    expect(daily(paused, day).pool).toBe(110000);
    expect(projection(paused, day, item.date).rows).toHaveLength(0);
    expect(
      agenda(paused, "2027-01", day).some((e) => e.detail === "Gasto previsto"),
    ).toBe(false);
  });
  it("afecta la estimación, el calendario y la proyección en su fecha, sin mover dinero", () => {
    expect(balances(validate(d)).total).toBe(110000);
    expect(daily(d, day)).toMatchObject({
      amount: 4000,
      pool: 88000,
      current: 110000,
    });
    expect(agenda(d, "2027-01", day)).toContainEqual(
      expect.objectContaining({ date: item.date, amount: -22000 }),
    );
    expect(projection(d, day, day).total).toBe(110000);
    expect(projection(d, day, item.date).total).toBe(88000);
  });
  it("valida el respaldo con fechas, montos, claves y estado", () => {
    for (const patch of [
      { date: "2027-02-29" },
      { amount: -1 },
      { amount: 1.5 },
      { name: " " },
      { id: "m" },
    ])
      expect(() =>
        validate({
          ...d,
          plan: { ...emptyPlan(), expenses: [{ ...item, ...patch }] },
        }),
      ).toThrow();
    expect(() =>
      validate({
        ...d,
        plan: { ...emptyPlan(), enabled: 1 as unknown as boolean },
      }),
    ).toThrow();
  });
});
describe("Compra simulada", () => {
  it("combina lugares y dos tarjetas sin descontar la previsión ni duplicar la factura", () => {
    const data = {
      ...d,
      debts: { loans: [], cards: [{ ...card, id: "z", cut: 5 }] },
    };
    const before = JSON.stringify(data);
    const r = simulateExpense(
      data,
      day,
      22000,
      [
        { key: "place:a", amount: 5000 },
        { key: "place:b", amount: 2000 },
        { key: "main", amount: 10000 },
        { key: "card:z", amount: 5000 },
      ],
      item.id,
    );
    expect(r).toMatchObject({
      cash: 7000,
      credit: 15000,
      total: 103000,
      available: 93000,
      pool: 93000,
    });
    expect(r.rows.map((x) => x.left)).toEqual([105000, -2000, 70000, 75000]);
    expect(r.rows.map((x) => x.due)).toEqual([
      undefined,
      undefined,
      "2027-01-20",
      "2027-02-20",
    ]);
    expect(JSON.stringify(data)).toBe(before);
  });
  it("muestra el exceso de cupo y distingue el día de corte", () => {
    const parts = [{ key: "main", amount: 90000 }];
    expect(simulateExpense(d, "2027-01-15", 90000, parts).available).toBe(
      20000,
    );
    const r = simulateExpense(d, "2027-01-16", 90000, parts);
    expect(r.available).toBe(110000);
    expect(r.rows[0].left).toBe(-10000);
  });
  it("rechaza montos incompletos o métodos duplicados e inexistentes", () => {
    for (const parts of [
      [{ key: "main", amount: 1 }],
      [
        { key: "main", amount: 1 },
        { key: "main", amount: 1 },
      ],
      [{ key: "place:x", amount: 2 }],
    ])
      expect(() => simulateExpense(d, day, 2, parts)).toThrow();
  });
});
