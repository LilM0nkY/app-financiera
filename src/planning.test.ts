import { it, describe, expect } from "vitest";
import {
  budgetRows,
  catchUp,
  copyPrevious,
  daily,
  projection,
  scheduled,
  nextIncome,
  emptyPlan,
  type Income,
} from "./planning";
import { balances, decode, validate, type Data } from "./model";
import { initialPreferences } from "./personal";
import { type Bill } from "./bills";
import { settle, type Card } from "./credit";
const day = "2027-01-25";
const salary: Income = {
  id: "salary",
  name: "Prueba",
  amount: 250000,
  first: "2027-02-04",
  place: "a",
  category: "Otros",
  frequency: "Mensual",
  active: true,
  through: "",
};
const bill: Bill = {
  id: "bill",
  name: "Prueba",
  first: "2027-02-02",
  kind: "Única",
  count: 1,
  amount: 20000,
  periods: { 0: { reserved: 5000, amount: 20000 } },
};
const d: Data = {
  places: [{ id: "a", name: "Prueba", active: true }],
  entries: [
    {
      id: "income",
      kind: "Ingreso",
      place: "a",
      amount: 200000,
      category: "Otros",
      date: day,
      created: 1,
    },
    {
      id: "food",
      kind: "Gasto",
      place: "a",
      amount: 40000,
      category: "Comida",
      date: day,
      created: 2,
    },
  ],
  bills: [bill],
  card: null,
  goals: [],
  preferences: initialPreferences(day),
  plan: {
    budgets: [{ category: "Comida", month: "2027-01", limit: 50000 }],
    incomes: [salary],
  },
};
const card: Card = {
  limit: 300000,
  cut: 31,
  payDay: 3,
  changes: {},
  purchases: [
    {
      id: "purchase",
      name: "Prueba",
      amount: 30000,
      category: "Comida",
      count: 3,
      date: day,
      created: 3,
    },
  ],
};
describe("Ingresos recurrentes", () => {
  it("recupera el día 31 después de febrero", () =>
    expect(
      scheduled({ ...salary, first: "2028-01-31" }, "", "2028-03-31"),
    ).toEqual(["2028-01-31", "2028-02-29", "2028-03-31"]));
  it("incluye el límite y cruza años cada 14 días", () =>
    expect(
      scheduled(
        { ...salary, first: "2026-12-24", frequency: "Cada 14 días" },
        "",
        "2027-01-21",
      ),
    ).toEqual(["2026-12-24", "2027-01-07", "2027-01-21"]));
  it("calcula por fechas sin depender del cambio de hora", () =>
    expect(
      nextIncome(
        { ...salary, first: "2027-04-01", frequency: "Semanal" },
        "2027-04-05",
      ),
    ).toBe("2027-04-08"));
  it("solo anota vencidos y no repite al reabrir", () => {
    const first = catchUp(d.plan!, "2027-04-04");
    expect(first.entries.map((m) => m.date)).toEqual([
      "2027-02-04",
      "2027-03-04",
      "2027-04-04",
    ]);
    expect(catchUp(first.plan, "2027-04-04").entries).toHaveLength(0);
    expect(catchUp(first.plan, "2027-05-04").entries).toHaveLength(1);
    expect(
      balances({ ...d, entries: [...d.entries, ...first.entries] }).total,
    ).toBe(910000);
  });
  it("no adelanta el sueldo ni carga pausas", () => {
    expect(catchUp(d.plan!, day).entries).toEqual([]);
    expect(scheduled({ ...salary, active: false }, "", "2028-01-01")).toEqual(
      [],
    );
    expect(
      scheduled({ ...salary, through: "2027-04-03" }, "", "2027-04-04"),
    ).toEqual(["2027-04-04"]);
  });
});
describe("Presupuestos", () => {
  it("agrega la compra completa, sin volver a sumar el pago", () => {
    const paid = settle(card, "2027-01-31", "a", "2027-01-31");
    expect(budgetRows({ ...d, card: paid }, "2027-01")[0]).toMatchObject({
      used: 70000,
      left: -20000,
      level: "red",
      percent: 140,
    });
  });
  it.each([
    [690, "green"],
    [700, "yellow"],
    [899, "yellow"],
    [900, "red"],
  ] as const)("umbral %i", (amount, level) => {
    const other = {
      ...d,
      entries: [{ ...d.entries[1], amount }],
      plan: {
        budgets: [{ category: "Comida", limit: 1000, month: "2027-01" }],
        incomes: [],
      },
    };
    expect(budgetRows(other, "2027-01")[0].level).toBe(level);
  });
  it("copia límites solo una vez sin cambiar el mes original", () => {
    const plan = copyPrevious(d, "2027-02");
    expect(plan.budgets).toHaveLength(2);
    expect(copyPrevious({ ...d, plan }, "2027-02")).toEqual(plan);
    expect(budgetRows({ ...d, plan }, "2027-02")[0].used).toBe(0);
    expect(d.plan!.budgets).toHaveLength(1);
  });
});
describe("Disponible por día", () => {
  it("resta solo el faltante del próximo mes, sin descontar presupuestos", () =>
    expect(daily(d, day)).toMatchObject({
      current: 155000,
      extra: 15000,
      pool: 140000,
      days: 10,
      amount: 14000,
      end: "2027-02-03",
    }));
  it("incluye la próxima factura y las metas sin duplicar el apartado", () => {
    const goals = [
      {
        id: "g",
        name: "Viaje",
        target: 50000,
        deadline: "",
        moves: [{ amount: 10000, date: day }],
      },
    ];
    expect(daily({ ...d, card, goals }, day).amount).toBe(12000);
  });
  it("sin ingresos reparte hasta fin de mes y redondea hacia abajo", () => {
    expect(daily({ ...d, plan: emptyPlan() }, day)).toMatchObject({
      amount: 22142,
      days: 7,
    });
    expect(daily({ ...d, plan: emptyPlan() }, "2027-01-31").days).toBe(1);
  });
  it("no incluye el próximo sueldo ni el día del depósito", () => {
    const plan = {
      budgets: [],
      incomes: [salary, { ...salary, id: "another", first: "2027-01-26" }],
    };
    expect(daily({ ...d, plan }, day)).toMatchObject({
      amount: 155000,
      days: 1,
    });
  });
  it("ante un déficit deja el gasto diario en cero", () =>
    expect(daily({ ...d, entries: [] }, day)).toMatchObject({
      pool: -20000,
      amount: 0,
    }));
});
describe("Proyección", () => {
  it("incluye cuotas de tarjeta, atrasos y futuros pagos por su total", () => {
    const late = { ...bill, id: "late", first: "2026-12-25" };
    const f = projection(
      { ...d, card, bills: [bill, late] },
      day,
      "2027-02-04",
    );
    expect(f.rows.map((r) => r.balance)).toEqual([
      140000, 120000, 110000, 360000,
    ]);
    expect(f.total).toBe(360000);
    expect(f.income).toBe(250000);
  });
  it("alerta si el saldo queda negativo antes de recuperarse", () => {
    const f = projection({ ...d, entries: [] }, day, "2027-02-04");
    expect(f.negative).toBe("2027-02-02");
    expect(f.total).toBe(230000);
  });
  it("omite cuentas pagadas y fechas posteriores al horizonte", () => {
    const paid = {
      ...bill,
      periods: { 0: { amount: 20000, reserved: 5000, payment: "p" } },
    };
    expect(projection({ ...d, bills: [paid] }, day, "2027-02-03").rows).toEqual(
      [],
    );
  });
});
describe("Respaldo y referencias", () => {
  const restore = (plan: unknown) =>
    decode(JSON.stringify({ ...d, app: "mi-saldo", version: 6, plan }));
  it("conserva el cursor, presupuestos y personalización", () =>
    expect(restore(d.plan)).toEqual(d));
  it("lee datos de la etapa 5", () => {
    const { plan, ...previous } = d;
    expect(
      decode(JSON.stringify({ ...previous, app: "mi-saldo", version: 5 })),
    ).toEqual(previous);
  });
  it("rechaza presupuestos repetidos, días inexistentes y lugares inválidos", () => {
    expect(() =>
      restore({ ...d.plan, budgets: [...d.plan!.budgets, ...d.plan!.budgets] }),
    ).toThrow();
    for (const patch of [
      { first: "2027-02-29" },
      { place: "unknown" },
      { frequency: "Diaria" },
      { amount: -1 },
      { active: 0 },
      { through: "bad" },
    ])
      expect(() =>
        restore({ budgets: [], incomes: [{ ...salary, ...patch }] }),
      ).toThrow();
  });
  it("evita archivar un destino activo", () =>
    expect(() =>
      validate({
        ...d,
        entries: [],
        places: [
          { id: "a", name: "a", active: false },
          { id: "b", name: "b", active: true },
        ],
      }),
    ).toThrow());
});

it("admite ingresos sin categoría y omite la categoría de los programas anteriores", () => {
  const { category, ...income } = salary;
  const plan = { budgets: [], incomes: [income] };
  const result = catchUp(plan, salary.first);
  expect(result.entries).toHaveLength(1);
  expect(result.entries[0]).not.toHaveProperty("category");
  expect(catchUp(d.plan!, salary.first).entries[0]).not.toHaveProperty(
    "category",
  );
  expect(
    balances(validate({ ...d, plan, entries: result.entries })).total,
  ).toBe(salary.amount);
  expect(() =>
    validate({
      ...d,
      plan,
      entries: [{ ...result.entries[0], kind: "Gasto" }],
    }),
  ).toThrow();
});
