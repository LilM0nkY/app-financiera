import { describe, it, expect } from "vitest";
import { monthly, status, move, savings, finish, type Goal } from "./savings";
import { balances, available, validate, decode, type Data } from "./model";
import { settle, type Card } from "./credit";
import { eventText } from "./calendar";
const day = "2026-12-30";
const goal: Goal = {
  id: "g",
  name: "Ejemplo",
  target: 100000,
  deadline: "2027-02-28",
  moves: [],
};
const half = move(goal, 50000, day);
const full = move(half, 50000, day);
const data: Data = {
  places: [
    { id: "a", name: "Prueba", active: true },
    { id: "b", name: "Otro", active: true },
  ],
  entries: [
    {
      id: "in",
      kind: "Ingreso",
      place: "a",
      category: "Otros",
      date: day,
      amount: 200000,
      created: 1,
    },
  ],
  bills: [],
  goals: [half],
};
const { entry, goal: done } = finish(full, "a", "Gustos", day);
const completed = { ...data, goals: [done], entries: [...data.entries, entry] };
describe("Metas", () => {
  it("sugiere el faltante redondeado hacia arriba entre años", () =>
    expect(status(half, day)).toEqual({
      amount: 50000,
      left: 50000,
      percent: 50,
      suggestion: 16667,
    }));
  it("sin fecha no sugiere cuotas", () =>
    expect(status({ ...half, deadline: "" }, day).suggestion).toBeNull());
  it("para una fecha pasada sugiere todo lo pendiente", () =>
    expect(status(half, "2027-04-01").suggestion).toBe(50000));
  it("el 100% requiere completar el monto", () =>
    expect(status(move(goal, 99999, day), day).percent).toBe(99));
  it("permite reducir el objetivo después de retirar sin perder el historial", () => {
    const reduced = { ...move(full, -60000, day), target: 50000 };
    expect(savings(validate({ ...data, goals: [reduced] }))).toBe(40000);
    expect(() =>
      validate({ ...data, goals: [{ ...reduced, target: 39999 }] }),
    ).toThrow();
  });
  it("reservar y retirar no cambia el saldo ni genera gastos", () => {
    const d = { ...data, goals: [move(half, -10000, day)] };
    expect(balances(d).total).toBe(200000);
    expect(
      available(200000, savings(d), [
        { pending: 30000, reserved: 10000, due: true },
      ]),
    ).toBe(130000);
    expect(monthly(d, "2026-12").expenses).toBe(0);
  });
  it("no acepta abonos o retiros fuera de rango", () => {
    for (const a of [0, 0.1, -50001, 50001])
      expect(() => move(half, a, day)).toThrow();
    expect(() => move(done, -1, day)).toThrow();
  });
  it("marca como cumplida una sola vez y conserva el disponible", () => {
    expect(() => finish(half, "a", "Otros", day)).toThrow();
    expect(() => finish(done, "a", "Otros", day)).toThrow();
    expect(savings(completed)).toBe(0);
    expect(balances(validate(completed)).total).toBe(
      available(200000, savings({ ...data, goals: [full] })),
    );
    expect(monthly(completed, "2026-12").expenses).toBe(100000);
  });
  it("rechaza gastos ausentes, repetidos o vinculados a cuentas", () => {
    expect(() => validate({ ...completed, entries: [] })).toThrow();
    expect(() =>
      validate({ ...completed, goals: [done, { ...done, id: "otro" }] }),
    ).toThrow();
    expect(() =>
      validate({
        ...completed,
        entries: [...data.entries, { ...entry, category: "Cuentas" }],
        bills: [
          {
            name: "Prueba",
            amount: entry.amount,
            kind: "Única",
            id: "cuenta",
            first: day,
            count: 1,
            periods: {
              0: { amount: entry.amount, reserved: 0, payment: entry.id },
            },
          },
        ],
      }),
    ).toThrow();
  });
  it("valida los movimientos y el respaldo completo", () => {
    const input = { app: "mi-saldo", version: 4, card: null, ...completed };
    expect(decode(JSON.stringify(input))).toEqual({ ...completed, card: null });
    for (const goals of [
      null,
      [{ ...goal, deadline: "2027-02-29" }],
      [{ ...half, moves: [{ date: day, amount: -1 }] }],
    ])
      expect(() => decode(JSON.stringify({ ...input, goals }))).toThrow();
  });
});
describe("Resumen", () => {
  it("suma compras completas al comprar y no al pagar la factura", () => {
    const card: Card = {
      limit: 200000,
      cut: 31,
      payDay: 5,
      purchases: [
        {
          id: "p",
          date: day,
          created: 5,
          amount: 60000,
          category: "Gustos",
          name: "Prueba",
          count: 3,
        },
      ],
      changes: {},
    };
    const d: Data = {
      ...completed,
      card: settle(card, "2026-12-31", "a", "2027-01-04"),
      entries: [
        ...completed.entries,
        {
          id: "x",
          date: day,
          created: 2,
          kind: "Traspaso",
          place: "a",
          to: "b",
          amount: 20000,
        },
        {
          id: "y",
          date: day,
          created: 3,
          kind: "Ajuste",
          place: "a",
          amount: -2000,
        },
        {
          id: "z",
          date: day,
          created: 4,
          kind: "Gasto",
          place: "a",
          amount: 5000,
          category: "Cuentas",
        },
      ],
    };
    const report = monthly(validate(d), "2026-12");
    expect([report.income, report.expenses, report.net]).toEqual([
      200000, 165000, 35000,
    ]);
    expect(report.groups.map((g) => [g.category, g.amount])).toEqual([
      ["Gustos", 160000],
      ["Cuentas", 5000],
    ]);
    expect(monthly(d, "2027-01").expenses).toBe(0);
  });
});
describe("Calendario", () => {
  const r = { date: "2028-02-29", name: "Luz, agua; café", id: "luz-2" };
  const raw = eventText(r, new Date("2028-01-31T10:15:22Z"));
  it("mantiene la fecha local, aviso con un día de anticipación e identificador estable", () => {
    expect(raw).toContain("DTSTART:20280229T090000\r\n");
    expect(raw).toContain("DTSTAMP:20280131T101522Z");
    expect(raw).toContain("UID:luz-2-20280229@mi-saldo.local");
    expect(raw).toContain("TRIGGER:-P1D\r\nACTION:DISPLAY");
    expect(raw.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("escapa caracteres y limita las líneas a 75 bytes", () => {
    expect(raw).toContain("Luz\\, agua\\; café");
    const text = eventText({ ...r, name: "Ñ🚲".repeat(35) + "\r\nEND:VEVENT" });
    expect(
      text.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75),
    ).toBe(true);
    expect(text.split("\r\nEND:VEVENT")).toHaveLength(2);
  });
});
