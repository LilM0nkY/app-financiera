import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync(".qa", { recursive: true });
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    locale: "es-CL",
  });
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", async (d) => {
    if (!/reemplazará|Respaldo importado/.test(d.message()))
      errors.push(d.message());
    await d.accept();
  });
  const base = process.env.APP_URL || "http://127.0.0.1:4175/app-financiera/";
  const el = (s) => p.getByText(s, { exact: true }).first(),
    click = (s) => el(s).click(),
    wait = (s) => el(s).waitFor(),
    label = (s) => p.getByLabel(s, { exact: true }),
    fill = (s, v) => label(s).fill(v);
  const shot = async (name) => {
    await p.waitForTimeout(250);
    await p.screenshot({ path: ".qa/" + name + ".png", fullPage: true });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  };
  await p.clock.setFixedTime(new Date(2027, 0, 10, 12));
  await p.goto(base);
  await click("Entrar sin configurar");
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await p.context().setOffline(true);
  await click("Agregar");
  await click("Ingreso");
  await fill("Monto", "110000");
  await click("Guardar");
  await wait("$110.000");
  assert.equal(await p.locator(".dailyHome").count(), 0);
  await label("Menú").click();
  await click("Tarjetas de crédito");
  await fill("Cupo total", "80000");
  await fill("Día de facturación", "15");
  await fill("Día de pago", "20");
  await click("Guardar tarjeta");
  await wait("Registrar compra");
  await click("Inicio");
  await label("Menú").click();
  await click("Gastos previstos y simulador");
  await wait("Activar");
  await shot("optin");
  await click("Prever un gasto");
  await fill("Nombre del gasto", "Salida");
  await fill("Monto previsto", "22000");
  await p.locator("input[type=date]").fill("2027-01-11");
  await click("Guardar y activar");
  await wait("$4.000");
  await p.reload();
  await wait("Salida");
  await shot("previstos");
  await click("Proyección");
  await p
    .locator(".projected")
    .filter({ hasText: "Previsto · Salida" })
    .waitFor();
  await click("Gastos");
  await wait("Salida");
  await click("Simular");
  await click("Combinar otro método");
  await label("Método 2").selectOption("main");
  await fill("Monto con Efectivo", "12000");
  await wait("$98.000");
  await wait("$88.000");
  await wait("$70.000");
  await shot("combinado");
  await p.setViewportSize({ width: 320, height: 700 });
  await shot("combinado320");
  await p.setViewportSize({ width: 390, height: 844 });
  await label("Volver").click();
  await wait("Salida");
  await click("Inicio");
  await wait("$110.000");
  await wait("$4.000");
  await label("Ajustes").click();
  const pending = p.waitForEvent("download");
  await click("Exportar JSON sin cifrar");
  const file = await (await pending).path();
  const b = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(b.plan.expenses[0].name, "Salida");
  assert.equal(b.entries.length, 1);
  assert.equal(b.card.purchases.length, 0);
  const restored = p.waitForEvent("dialog", (d) =>
    d.message().includes("Respaldo importado"),
  );
  await p.locator("[type=file]").setInputFiles(file);
  await restored;
  await click("Inicio");
  await click("Planificación");
  await click("Desactivar");
  await wait("Activar");
  await wait("Salida");
  await click("Activar");
  await wait("$4.000");
  await click("Registrar");
  await wait("Registrar gasto");
  await click("Guardar");
  await wait("Prever un gasto");
  await p.locator(".plannedItem").waitFor({ state: "detached" });
  await click("Inicio");
  await wait("$88.000");
  await wait("$4.000");
  await click("Historial");
  await wait("Salida");
  assert.equal(await p.getByText("Salida", { exact: true }).count(), 1);

  await click("Inicio");
  await click("Planificación");
  await click("Prever un gasto");
  await fill("Nombre del gasto", "Viaje de prueba");
  await fill("Monto previsto", "35001");
  await click("Guardar previsión");
  await click("Simular");
  await click("Combinar otro método");
  await label("Método 2").selectOption("main");
  await fill("Monto con Efectivo", "5000");
  await fill("Cuotas · Tarjeta de crédito", "3");
  await click("Registrar gasto");
  const review = p.getByRole("dialog", { name: "Confirmar gasto" });
  await review.waitFor();
  assert.equal(await label("Descripción").inputValue(), "Viaje de prueba");
  for (const text of ["$35.001", "$5.000", "$30.001", "3 cuotas"])
    await review.getByText(text, { exact: true }).waitFor();
  await review.getByText("Transporte", { exact: true }).click();
  await p.screenshot({ path: ".qa/confirmar-gasto.png" });
  await click("Cancelar");
  assert.equal(await label("Cuotas · Tarjeta de crédito").inputValue(), "3");
  assert.equal(await label("Monto con Efectivo").inputValue(), "$5.000");
  await click("Registrar gasto");
  await review.locator("form").evaluate((f) => {
    f.requestSubmit();
    f.requestSubmit();
  });
  await wait("Prever un gasto");
  assert.equal(await p.locator(".plannedItem").count(), 0);
  await click("Inicio");
  await wait("$83.000");
  await wait("$72.999");
  await p.reload();
  await wait("$83.000");
  await p.locator(".creditHome").click();
  await click("Simular cuotas");
  await fill("Precio al contado", "6000");
  await fill("Intereses y comisiones totales", "300");
  await fill("Cuotas", "2");
  await click("Registrar gasto");
  await review.getByText("$6.300", { exact: true }).first().waitFor();
  await fill("Descripción", "Prueba tarjeta");
  await click("Guardar gasto");
  await wait("Registrar compra");
  await click("Inicio");
  await click("Planificación");
  await click("Simular un gasto");
  await fill("Total de la compra", "1000");
  await click("Registrar gasto");
  await fill("Descripción", "Prueba simple");
  await click("Guardar gasto");
  await wait("Prueba simple");
  await click("Inicio");
  await wait("$82.000");
  await label("Ajustes").click();
  const after = p.waitForEvent("download");
  await click("Exportar JSON sin cifrar");
  const data = JSON.parse(readFileSync(await (await after).path(), "utf8"));
  assert.equal(data.plan.expenses.length, 0);
  assert.equal(data.entries.length, 5);
  const trip = data.entries.find((e) => e.description === "Viaje de prueba");
  assert.equal(trip.category, "Transporte");
  assert.equal(trip.amount, 35001);
  assert.deepEqual(trip.parts, [
    { key: "place:l0", amount: 5000 },
    { key: "main", amount: 30001, count: 3 },
  ]);
  assert.deepEqual(
    data.card.purchases.map((p) => [p.amount, p.count]),
    [
      [30001, 3],
      [6300, 2],
    ],
  );
  assert.deepEqual(errors, []);
  console.log(
    "Plan opcional, simulación combinada, respaldo y registro sin conexión OK",
    base,
  );
} finally {
  await browser.close();
}
