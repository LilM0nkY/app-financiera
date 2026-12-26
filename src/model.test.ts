import { describe, it, expect } from "vitest";
import {
  available,
  balances,
  decode,
  money,
  displayDate,
  validate,
  type Data,
  type Entry,
} from "./model";
const base: Entry = {
  id: "a",
  place: "a1",
  date: "2024-02-29",
  amount: 200000,
  created: 1,
  kind: "Ingreso",
  category: "Otros",
};
const transfer: Entry = {
  id: "b",
  place: "a1",
  date: base.date,
  amount: 30000,
  created: 2,
  kind: "Traspaso",
  to: "b1",
};
const sample: Data = {
  bills: [],
  places: ["a1", "b1"].map((id) => ({ id, name: id, active: true })),
  entries: [base, transfer],
};
describe("Dinero", () => {
  it("formatea pesos y fechas", () => {
    expect(money(200000)).toBe("$200.000");
    expect(displayDate(base.date)).toBe("29-02-2024");
  });
  it("traspasar cambia los lugares y conserva el total", () => {
    const result = balances(validate(sample));
    expect(result.total).toBe(200000);
    expect([...result.byPlace.values()]).toEqual([170000, 30000]);
  });
  it("aplica gastos y ajustes con signo", () => {
    const result = balances(
      validate({
        ...sample,
        entries: [
          ...sample.entries,
          { ...base, id: "c", kind: "Gasto", amount: 9000 },
          {
            ...base,
            id: "d",
            category: undefined,
            kind: "Ajuste",
            amount: -1000,
          },
        ],
      }),
    );
    expect(result.total).toBe(190000);
  });
  it("editar y borrar recalcula ambos lados", () => {
    expect([
      ...balances({
        ...sample,
        entries: [base, { ...transfer, amount: 1000 }],
      }).byPlace.values(),
    ]).toEqual([199000, 1000]);
    expect([
      ...balances({ ...sample, entries: [base] }).byPlace.values(),
    ]).toEqual([200000, 0]);
  });
});
describe("Disponible", () => {
  it("sin compromisos equivale al total", () =>
    expect(available(200)).toBe(200));
  it("solo descuenta la parte sin cubrir de un vencimiento ya reservado", () =>
    expect(available(200, 20, [{ pending: 80, reserved: 30, due: true }])).toBe(
      100,
    ));
  it("cuenta reservas futuras y deja visible un déficit", () =>
    expect(available(20, 0, [{ pending: 50, reserved: 30, due: false }])).toBe(
      -10,
    ));
  it("liberar la reserva al pagar conserva el disponible", () =>
    expect(available(100, 0, [{ pending: 50, reserved: 50, due: true }])).toBe(
      available(50),
    ));
});
describe("Respaldo", () => {
  const encode = (data: Data) =>
    JSON.stringify({ app: "mi-saldo", version: 2, ...data });
  it("conserva todos los registros", () =>
    expect(decode(encode(sample))).toEqual(sample));
  it.each([
    { amount: 0 },
    { amount: 1.5 },
    { amount: -1 },
    { date: "2025-02-29" },
    { category: "X" },
    { place: "z" },
    { id: "b" },
  ])("rechaza %o", (patch) =>
    expect(() =>
      decode(encode({ ...sample, entries: [{ ...base, ...patch }, transfer] })),
    ).toThrow(),
  );
  it("impide traspasos al mismo lugar", () =>
    expect(() =>
      validate({ ...sample, entries: [{ ...transfer, to: "a1" }] }),
    ).toThrow());
  it("rechaza versiones desconocidas", () =>
    expect(() => decode('{"app":"mi-saldo","version":2}')).toThrow());
});
