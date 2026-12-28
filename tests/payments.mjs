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
    if (!/reemplazará|Respaldo importado|Borrar el gasto/.test(d.message()))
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

  await click("Agregar");
  await fill("Monto", "50001");
  await click("Combinar métodos");
  assert(
    await p.getByRole("button", { name: "Guardar", exact: true }).isDisabled(),
  );
  await fill("Monto con Efectivo", "20000");
  await fill("Cuotas · Tarjeta de crédito", "3");
  await wait("Resto automático");
  await fill("Descripción", "Compra dividida");
  await shot("reparto");
  await click("Guardar");
  await wait("$90.000");
  await wait("$79.999");
  await p.reload();
  await wait("$90.000");
  await click("Historial");
  await wait("Compra dividida");
  assert.equal(await p.locator(".movement").count(), 2);
  await shot("historialMixto");
  await click("Compra dividida");
  assert.equal(await label("Cuotas · Tarjeta de crédito").inputValue(), "3");
  await fill("Cuotas · Tarjeta de crédito", "2");
  await click("Guardar");
  await wait("Compra dividida");
  await click("Inicio");
  await wait("$74.999");
  await label("Ajustes").click();
  const pending = p.waitForEvent("download");
  await click("Exportar JSON sin cifrar");
  const path = await (await pending).path();
  const b = JSON.parse(readFileSync(path, "utf8"));
  assert.equal(b.entries.length, 2);
  assert.equal(b.card.purchases.length, 1);
  assert.equal(b.card.purchases[0].count, 2);
  assert.equal(b.card.purchases[0].amount, 30001);
  const restored = p.waitForEvent("dialog", (d) =>
    d.message().includes("Respaldo importado"),
  );
  await p.locator("[type=file]").setInputFiles(path);
  await restored;
  await click("Inicio");
  await p.locator(".creditHome").click();
  await click("Compras");
  await p.locator(".entry").filter({ hasText: "Compra dividida" }).click();
  await wait("Editar movimiento");
  await click("Borrar movimiento");
  await click("Inicio");
  await wait("$110.000");
  await p.locator(".creditHome").click();
  await click("Compras");
  assert.equal(
    await p.locator(".entry").filter({ hasText: "Compra dividida" }).count(),
    0,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Pagos combinados, cuotas, edición, respaldo y borrado sin conexión OK",
    base,
  );
} finally {
  await browser.close();
}
