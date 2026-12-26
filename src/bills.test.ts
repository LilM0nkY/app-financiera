import { describe, it, expect } from "vitest";
import {
  type Bill,
  occurrence,
  setPeriod,
  summary,
  dueDate,
  progress,
  suggestion,
  paymentFor,
} from "./bills";
import { balances, available, validate, decode, type Data } from "./model";
const plan: Bill = {
  id: "plan",
  kind: "Cuotas",
  amount: 30000,
  first: "2024-01-31",
  count: 3,
  name: "Ejemplo",
  periods: {},
};
const monthly: Bill = { ...plan, kind: "Mensual", count: null };
const data: Data = {
  places: [{ id: "a", name: "Prueba", active: true }],
  entries: [],
  bills: [plan],
};
describe("Vencimientos", () => {
  it("muestra el próximo vencimiento aunque ya estén pagados los primeros meses", () => {
    const b = {
      ...monthly,
      periods: {
        0: { amount: 30000, reserved: 0, payment: "uno" },
        1: { amount: 30000, reserved: 0, payment: "dos" },
      },
    };
    expect(summary([b], "2024-01-01").pending[0].date).toBe("2024-03-31");
  });
  it("limita el día al final de febrero sin desplazar marzo", () => {
    expect(dueDate(plan.first, 1)).toBe("2024-02-29");
    expect(dueDate(plan.first, 2)).toBe("2024-03-31");
    expect(dueDate("2024-12-31", 2)).toBe("2025-02-28");
  });
  it("genera una sola cuenta única", () =>
    expect(
      summary([{ ...plan, kind: "Única", count: 1 }], "2025-01-01").rows,
    ).toHaveLength(1));
  it("conserva atrasos, sin contar hoy como atraso", () => {
    const s = summary([monthly], "2024-03-31");
    expect(s.overdue).toBe(60000);
    expect(s.monthTotal).toBe(30000);
    expect(available(100000, 0, s.commitments)).toBe(10000);
  });
  it("no duplica el atraso del mismo mes", () => {
    const s = summary([{ ...plan, first: "2024-01-01" }], "2024-01-02");
    expect(s.overdue).toBe(30000);
    expect(s.monthTotal).toBe(30000);
    expect(available(100000, 0, s.commitments)).toBe(70000);
  });
  it("modifica solo un vencimiento mensual", () => {
    const b = setPeriod(occurrence(monthly, 1), { amount: 40000, reserved: 0 });
    expect(summary([b], "2024-03-01").rows.map((r) => r.amount)).toEqual([
      30000, 40000, 30000, 30000,
    ]);
  });
  it("reparte el faltante desde el mes actual con redondeo hacia arriba", () => {
    const r = { ...occurrence(plan, 2), reserved: 10000 };
    expect(suggestion(r, "2024-01-01")).toBe(6667);
    expect(suggestion(r, "2024-04-01")).toBe(20000);
  });
  it("incluye reservas futuras aunque no se abra ese mes", () => {
    const b = setPeriod(occurrence(monthly, 30), {
      amount: 30000,
      reserved: 5000,
    });
    const s = summary([b], "2024-01-02");
    expect(available(100000, 0, s.commitments)).toBe(65000);
    expect(summary([b], "2024-01-02", "2027-01-01").reserved).toBe(5000);
  });
});
describe("Pagos y respaldo", () => {
  const row = { ...occurrence(plan, 0), reserved: 10000 };
  const { entry, bill } = paymentFor(row, "a", "2024-01-01");
  const paid = { ...data, bills: [bill], entries: [entry] };
  it("libera el apartado y registra un solo gasto", () => {
    const s = summary([bill], "2024-01-01");
    expect(s.reserved).toBe(0);
    expect(progress(bill)).toEqual({ paid: 1, remaining: 60000 });
    expect(available(balances(validate(paid)).total, 0, s.commitments)).toBe(
      -30000,
    );
    expect(() => paymentFor(occurrence(bill, 0), "a", "2024-01-01")).toThrow();
  });
  it("incluye cambios de monto en lo que falta", () => {
    const b = setPeriod(occurrence(bill, 2), { amount: 12000, reserved: 0 });
    expect(progress(b).remaining).toBe(42000);
  });
  it("lee respaldos anteriores", () => {
    const { places, entries } = data;
    expect(
      decode(JSON.stringify({ app: "mi-saldo", version: 1, places, entries })),
    ).toEqual({ places, entries, bills: [] });
  });
  it("conserva la relación pago y cuenta", () => {
    expect(
      decode(JSON.stringify({ app: "mi-saldo", version: 2, ...paid })),
    ).toEqual(paid);
  });
  it("rechaza vínculos duplicados, incompletos o montos alterados", () => {
    expect(() => validate({ ...paid, entries: [] })).toThrow();
    expect(() =>
      validate({ ...paid, entries: [{ ...entry, amount: 100 }] }),
    ).toThrow();
    expect(() =>
      validate({ ...paid, bills: [bill, { ...bill, id: "otra" }] }),
    ).toThrow();
  });
  it("rechaza apartados superiores al vencimiento", () => {
    expect(() =>
      validate({
        ...data,
        bills: [setPeriod(row, { amount: 100, reserved: 101 })],
      }),
    ).toThrow();
  });
});
