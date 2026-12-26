import { it, expect, describe } from "vitest";
import { balances, decode, validate, type Data } from "./model";
import {
  backupDue,
  categoryFor,
  draft,
  emptyFilters,
  filterRows,
  initialPreferences,
  type Filters,
} from "./personal";
import { monthly } from "./savings";
const day = "2026-12-28";
const prefs = initialPreferences(day);
const custom = {
  name: "Café",
  id: "cat",
  active: true,
  icon: 12,
  color: "#86efac",
};
const data: Data = {
  places: [
    { id: "a", name: "Bolsillo", active: true },
    { id: "b", name: "Banco", active: true },
  ],
  entries: [
    {
      id: "one",
      kind: "Gasto",
      place: "a",
      amount: 12000,
      date: day,
      created: 1,
      category: "cat",
      description: "Panadería del barrio",
      favorite: true,
    },
    {
      id: "two",
      kind: "Traspaso",
      place: "b",
      to: "a",
      amount: 50000,
      date: "2026-12-27",
      created: 2,
      description: "Retiro",
    },
    {
      id: "three",
      kind: "Ajuste",
      place: "b",
      amount: -3000,
      date: "2026-12-26",
      created: 3,
    },
  ],
  card: {
    limit: 200000,
    cut: 1,
    payDay: 10,
    changes: {},
    purchases: [
      {
        id: "four",
        name: "Compra con crédito",
        category: "cat",
        date: day,
        created: 4,
        count: 1,
        amount: 9000,
        favorite: true,
        description: "Reunión",
      },
    ],
  },
  goals: [],
  bills: [],
  preferences: { ...prefs, labels: [...prefs.labels, custom] },
};
const ids = (filters: Partial<Filters>) =>
  filterRows(data, { ...emptyFilters, ...filters }).map((r) => r.id);
describe("Búsqueda y filtros", () => {
  it("ignora tildes y combina términos de campos distintos", () =>
    expect(ids({ query: "CAFE    panaderia" })).toEqual(["one"]));
  it("encuentra montos con y sin formato", () => {
    expect(ids({ query: "$12.000" })).toEqual(["one"]);
    expect(ids({ query: "12000" })).toEqual(["one"]);
  });
  it("busca por día en formato chileno", () =>
    expect(ids({ query: "28-12-2026" })).toEqual(["four", "one"]));
  it("incluye ambos extremos del traspaso", () => {
    expect(ids({ place: "a" })).toContain("two");
    expect(ids({ place: "b" })).toContain("two");
  });
  it("incluye crédito en categorías y favoritos", () => {
    expect(ids({ category: "cat", favorites: true })).toEqual(["four", "one"]);
    expect(ids({ place: ":credit" })).toEqual(["four"]);
  });
  it("combina rango de fecha, lugar, monto y tipo", () =>
    expect(
      ids({
        from: day,
        until: day,
        place: "a",
        min: "12000",
        max: "12000",
        kind: "Gasto",
      }),
    ).toEqual(["one"]));
  it("considera el valor absoluto de un ajuste", () =>
    expect(ids({ max: "3000" })).toEqual(["three"]));
});
describe("Personalización y duplicados", () => {
  it("conserva los registros al renombrar y archivar", () => {
    const d = validate({
      ...data,
      preferences: {
        ...prefs,
        labels: [
          ...prefs.labels,
          { ...custom, name: "Colaciones", active: false },
        ],
      },
    });
    expect(categoryFor(d, "cat")?.name).toBe("Colaciones");
    expect(monthly(d, "2026-12").expenses).toBe(21000);
    expect(balances(d)).toEqual(balances(data));
  });
  it("crea una copia sin guardarla ni marcarla como favorita", () => {
    const copy = draft(data, "one", "2027-01-01");
    expect(copy).toMatchObject({
      id: "",
      date: "2027-01-01",
      amount: 12000,
      favorite: false,
      description: "Panadería del barrio",
    });
    expect(data.entries[0].favorite).toBe(true);
    expect(data.entries).toHaveLength(3);
  });
  it("mantiene destino y signo", () => {
    expect(draft(data, "two", day)?.to).toBe("a");
    expect(draft(data, "three", day)?.amount).toBe(-3000);
  });
  it("protege pagos y gastos vinculados a metas", () => {
    expect(
      draft(
        {
          ...data,
          goals: [
            {
              name: "Viaje",
              id: "g",
              deadline: "",
              moves: [],
              target: 12000,
              expense: "one",
            },
          ],
        },
        "one",
        day,
      ),
    ).toBeUndefined();
    expect(
      draft(
        {
          ...data,
          bills: [
            {
              id: "bb",
              kind: "Única",
              name: "Pago",
              count: 1,
              first: day,
              amount: 12000,
              periods: { 0: { amount: 12000, reserved: 0, payment: "one" } },
            },
          ],
        },
        "one",
        day,
      ),
    ).toBeUndefined();
  });
});
describe("Respaldo", () => {
  const importFile=(payload:object)=>decode(JSON.stringify({...payload,version:5,app:"mi-saldo"}))
  it("lee todas las preferencias y favoritos de la versión 5", () =>
    expect(
      decode(JSON.stringify({ ...data, version: 5, app: "mi-saldo" })),
    ).toEqual(data));
  it.each([
    { name: " COMÍDA " },
    { icon: 88 },
    { active: 0 },
    { color: "red" },
    { id: "Comida" },
  ])("rechaza una categoría inválida %o", (patch) =>
    expect(() =>
      importFile({
        ...data,
        preferences: {
          ...prefs,
          labels: [...prefs.labels, { ...custom, ...patch }],
        },
      }),
    ).toThrow(),
  );
  it("rechaza descripciones y favoritos inválidos", () => {
    for (const patch of [{ description: "x".repeat(121) }, { favorite: "sí" }])
      expect(() =>
        importFile({ ...data, entries: [{ ...data.entries[0], ...patch }] }),
      ).toThrow();
  });
  it("avisa al séptimo día y reinicia tras exportar", () => {
    expect(backupDue(prefs, "2027-01-03")).toBe(false);
    expect(backupDue(prefs, "2027-01-04")).toBe(true);
    expect(
      backupDue({ ...prefs, lastExport: "2027-01-02" }, "2027-01-04"),
    ).toBe(false);
    expect(backupDue({ ...prefs, weekly: false }, "2027-03-01")).toBe(false);
  });
});
