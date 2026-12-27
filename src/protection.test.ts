import { it, expect } from "vitest";
import {
  seal,
  unseal,
  isEncrypted,
  initialPrivacy,
  verifier,
  retry,
} from "./protection";
import { spreadsheet } from "./spreadsheet";
import { type Data } from "./model";
import { monthly } from "./savings";
const secret = "Clave de prueba ñ 123";
const raw = JSON.stringify({ texto: "café y ahorro 🌱".repeat(5000) });
it("cifra y recupera texto grande UTF-8 con sal y vector nuevos", async () => {
  const first = await seal(raw, secret),
    second = await seal(raw, secret);
  expect(isEncrypted(first)).toBe(true);
  expect(isEncrypted(raw)).toBe(false);
  expect(first).not.toContain("ahorro");
  expect(JSON.parse(first).salt).not.toBe(JSON.parse(second).salt);
  expect(JSON.parse(first).iv).not.toBe(JSON.parse(second).iv);
  expect(await unseal(first, secret)).toEqual(raw);
});
it("rechaza claves cortas, contraseña errónea y archivos alterados", async () => {
  await expect(seal(raw, "corta")).rejects.toThrow();
  const encoded = await seal(raw, secret);
  await expect(unseal(encoded, "clave incorrecta")).rejects.toThrow();
  const data = JSON.parse(encoded);
  data.cipher = (data.cipher[0] === "A" ? "B" : "A") + data.cipher.slice(1);
  await expect(unseal(JSON.stringify(data), secret)).rejects.toThrow();
  await expect(
    unseal(JSON.stringify({ ...data, version: 2 }), secret),
  ).rejects.toThrow();
});
it("acepta ceros iniciales y usa sal distinta para cada PIN", async () => {
  const pin = await verifier("001234");
  expect(await verifier("001234", pin.salt)).toEqual(pin);
  expect(await verifier("001234")).not.toEqual(pin);
  expect(await verifier("001235", pin.salt)).not.toEqual(pin);
  await expect(verifier("12345")).rejects.toThrow();
});
it("aplica demora progresiva y la reinicia tras un acierto", () => {
  let p = initialPrivacy;
  for (let i = 0; i < 4; i++) p = retry(p, false, 100);
  expect(p.until).toBe(0);
  p = retry(p, false, 100);
  expect(p.until).toBe(30100);
  expect(retry(p, false, 30100).until).toBe(90100);
  expect(retry(p, true, 30100)).toEqual(initialPrivacy);
});
const d: Data = {
  places: [{ id: "p", name: "Lugar", active: true }],
  bills: [],
  entries: [
    {
      id: "a",
      kind: "Ingreso",
      amount: 3000,
      date: "2027-02-03",
      category: "Otros",
      place: "p",
      created: 1,
      description: '  =1+2;"ejemplo"',
    },
    {
      id: "b",
      kind: "Ajuste",
      amount: -300,
      date: "2027-01-31",
      place: "p",
      created: 2,
    },
  ],
  card: {
    limit: 90000,
    cut: 20,
    payDay: 25,
    purchases: [
      {
        id: "c",
        name: "Café",
        date: "2027-02-05",
        category: "Comida",
        amount: 5000,
        count: 2,
        created: 3,
      },
    ],
    changes: {},
  },
};
it("exporta CSV con BOM y protege textos contra interpretación como fórmulas", () => {
  const text = spreadsheet(d, "movimientos", "2027-02");
  expect(text.charCodeAt(0)).toBe(0xfeff);
  expect(text).toContain("03-02-2027");
  expect(text).toContain("'  =1+2;" + '""ejemplo""');
  expect(text).toContain("Café");
  expect(text).not.toContain("Ajuste");
  expect(() => spreadsheet(d, "movimientos", "2026-11")).toThrow();
});
it("el resumen CSV coincide con la app incluso con saldo negativo y ajustes", () => {
  const { net, income, expenses } = monthly(d, "2027-02");
  const csv = spreadsheet(d, "resumen");
  expect(csv).toContain('"02-2027";' + [income, expenses, net].join(";"));
  expect(csv).toContain('"01-2027";0;0;0');
});
