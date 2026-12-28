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
  await p.locator(".projected").filter({ hasText: "Previsto · Salida" }).waitFor();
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
  assert.deepEqual(errors, []);
  console.log(
    "Plan opcional, simulación combinada, respaldo y registro sin conexión OK",
    base,
  );
} finally {
  await browser.close();
}
