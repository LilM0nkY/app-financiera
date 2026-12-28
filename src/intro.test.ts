import { expect, it } from "vitest";
import { openingData, profileName, publicLink } from "./intro";
import { balances, validate } from "./model";
import { monthly } from "./savings";
const date = "2028-02-29";
const item = { name: "Billetera", amount: 50000, id: "a" };
it("el saludo puede quedar vacío y limita el nombre", () => {
  expect(profileName("   ")).toBe("");
  expect(profileName("  Sol   Azul  ")).toBe("Sol Azul");
  expect(() => profileName("a".repeat(25))).toThrow();
});
it("crea un ajuste por lugar con saldo y no genera ingresos ni gastos", () => {
  const d = validate({
    ...openingData(
      [
        item,
        { id: "b", name: "Cuenta", amount: 0 },
        { id: "c", name: "Viaje", amount: 40000 },
      ],
      date,
    ),
    bills: [],
  });
  expect(d.entries).toHaveLength(2);
  expect(d.entries.every((e) => e.kind === "Ajuste" && e.date === date)).toBe(
    true,
  );
  expect(balances(d).total).toBe(90000);
  expect(monthly(d, "2028-02")).toMatchObject({
    expenses: 0,
    income: 0,
    net: 0,
  });
});
it("rechaza lugares vacíos, repetidos y montos no enteros", () => {
  for (const items of [
    [],
    [{ ...item, name: " " }],
    [item, { ...item, id: "b", name: " billetera " }],
    [{ ...item, amount: 1.4 }],
  ]) {
    expect(() => openingData(items, date)).toThrow();
  }
});
it("solo comparte la ruta pública sin información del navegador", () => {
  expect(publicLink).toBe("https://lilm0nky.github.io/app-financiera/");
});
