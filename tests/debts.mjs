import { chromium } from "playwright";
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync(".qa", { recursive: true });
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    locale: "es-CL",
  });
  const base = process.env.APP_URL || "http://127.0.0.1:4175/app-financiera/";
  page.setDefaultTimeout(7000);
  const el = (s) => page.getByText(s, { exact: true }).first();
  const click = (s) => el(s).click();
  const wait = (s) => el(s).waitFor();
  const fill = (s, v) => page.getByLabel(s, { exact: true }).fill(v);
  const shot = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({ path: ".qa/" + name + ".png" });
  };
  page.on("pageerror", console.error);
  page.on("dialog", async (d) => {
    console.log(d.message());
    await d.accept();
  });
  const migrate = existsSync(".qa/v6/index.html") && !process.env.APP_URL;
  if (migrate)
    await page.route(base + "**", (route) =>
      route.fulfill({
        path:
          ".qa/v6/" +
          (route.request().url().slice(base.length) || "index.html"),
      }),
    );
  await page.clock.setFixedTime(new Date(2027, 0, 15, 12));
  await page.goto(base);
  if (!migrate)
    await page.getByText("Entrar sin configurar", { exact: true }).click();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await click("Agregar");
  await click("Ingreso");
  await fill("Monto", "200000");
  await click("Guardar");

  if (migrate) await page.locator(".creditHome").click();
  else {
    await page.getByLabel("Menú", { exact: true }).click();
    await click("Tarjetas de crédito");
  }
  await fill("Cupo total", "300000");
  await fill("Día de facturación", "20");
  await fill("Día de pago", "25");
  await click("Guardar tarjeta");
  await click("Registrar compra");
  await fill("Nombre de la compra", "Prueba");
  await fill("Monto total de la compra", "90000");
  await fill("Cuotas", "3");
  await click("Guardar compra");
  await wait("$210.000");
  if (migrate) {
    await page.evaluate(async () => {
      for (const sw of await navigator.serviceWorker.getRegistrations())
        await sw.unregister();
    });
    await page.unrouteAll();
    await page.goto("about:blank");
    await page.goto(base);
    await wait("$170.000");
    await page.locator(".creditHome").click();
  }
  await wait("Otra tarjeta");
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.context().setOffline(true);
  await page.reload();
  await page
    .getByText(/Cierre 20-01-2027/)
    .first()
    .click();
  await click("Registrar pago");
  await fill("Monto a pagar", "10000");
  await click("Confirmar pago");
  await wait("$220.000");
  await wait("$80.000");
  await shot("abono");
  await click("Inicio");
  await wait("$190.000");
  await wait("$170.000");
  await page.locator(".creditHome").click();
  await click("Otra tarjeta");
  await fill("Alias de tarjeta", "Segunda");
  await fill("Cupo total", "400000");
  await fill("Día de facturación", "20");
  await fill("Día de pago", "25");
  await click("Guardar tarjeta");
  await wait("$400.000");
  await click("Simular cuotas");
  await fill("Precio al contado", "90000");
  await fill("Intereses y comisiones totales", "3000");
  await fill("Cuotas", "3");
  await wait("$93.000");
  await wait("$31.000");
  await shot("simulador");
  await click("Inicio");
  await page.getByLabel("Menú", { exact: true }).click();
  await click("Préstamos");
  await click("Nuevo préstamo");
  await fill("Nombre o referencia", "Ejemplo");
  await fill("Saldo pendiente", "60000");
  await fill("Cuotas", "2");
  await click("Guardar préstamo");
  await click("Registrar abono");
  await fill("Monto del abono", "5000");
  await click("Confirmar abono");
  await wait("$55.000");
  await shot("prestamo");
  await click("Inicio");
  await wait("$185.000");
  await wait("$140.000");
  await page.locator(".creditHome").click();
  await page.getByLabel("Tarjeta activa").selectOption({ label: "Segunda" });
  await wait("$400.000");
  await click("Registrar compra");
  await page
    .getByLabel("Tipo de cargo")
    .selectOption({ label: "Saldo inicial" });
  await fill("Nombre del cargo", "Saldo anterior");
  await fill("Monto del cargo", "8000");
  await click("Guardar cargo");
  await wait("$392.000");
  await click("Inicio");
  await wait("$88.000");
  await wait("$132.000");
  await click("Préstamos");
  await click("Me deben");
  await click("Nuevo préstamo");
  await fill("Nombre o referencia", "Cobro de prueba");
  await fill("Saldo pendiente", "13000");
  await click("Guardar préstamo");
  await click("Registrar cobro");
  await fill("Monto del cobro", "3000");
  await click("Confirmar cobro");
  await wait("$10.000");
  await click("Inicio");
  await wait("$135.000");
  await page.getByLabel("Ajustes", { exact: true }).click();
  const download = page.waitForEvent("download");
  await click("Exportar JSON sin cifrar");
  const file = await (await download).path();
  const b = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(b.version, 8);
  assert.equal(b.debts.cards[0].purchases.length, 1);
  assert.equal(b.debts.loans[0].payments.length, 1);
  assert.equal(b.card.changes["2027-01-20"].partials[0].amount, 10000);
  const restored = page.waitForEvent("dialog", (d) =>
    d.message().includes("Respaldo importado"),
  );
  await page.locator("[type=file]").setInputFiles(file);
  await restored;
  await page.reload();
  await click("Inicio");
  await wait("$135.000");
  console.log("Etapa 7 OK", { migrate, base });
} finally {
  await browser.close();
}
