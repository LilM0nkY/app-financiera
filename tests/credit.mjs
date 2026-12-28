import { chromium } from "playwright";
import { mkdirSync, existsSync } from "node:fs";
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
  const migrate = existsSync(".qa/v2/index.html") && !process.env.APP_URL;
  if (migrate)
    await page.route(base + "**", (route) =>
      route.fulfill({
        path:
          ".qa/v2/" +
          (route.request().url().slice(base.length) || "index.html"),
      }),
    );
  await page.goto(base);
  if (!migrate)
    await page.getByText("Entrar sin configurar", { exact: true }).click();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await click("Agregar");
  await click("Ingreso");
  await fill("Monto", "200000");
  await click("Guardar");
  await click("Ver cuentas");
  await click("Agregar cuenta o cuotas");
  await fill("Nombre", "Ejemplo");
  await fill("Monto", "5000");
  await click("Guardar cuenta");
  await click("Apartar");
  await fill("Total a dejar apartado", "2000");
  await click("Guardar apartado");
  await wait("Modificar");
  await click("Inicio");
  await wait("$195.000");
  if (migrate) {
    assert.equal(await page.locator(".creditHome").count(), 0);
    await page.evaluate(async () => {
      for (const sw of await navigator.serviceWorker.getRegistrations())
        await sw.unregister();
    });
    await page.unrouteAll();
    await page.goto("about:blank");
    await page.goto(base);
    await wait("$195.000");
    await wait("$2.000");
    console.log("Migración desde etapa 2 OK");
  }
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.context().setOffline(true);
  await page.reload();
  {
    await page.getByLabel("Menú", { exact: true }).click();
    await click("Tarjetas de crédito");
  }
  await fill("Cupo total", "300000");
  await fill("Día de facturación", "20");
  await fill("Día de pago", "5");
  await click("Guardar tarjeta");
  await click("Registrar compra");
  await fill("Nombre de la compra", "Audífonos");
  await fill("Monto total de la compra", "90000");
  await fill("Cuotas", "3");
  await fill("Fecha de compra", "2024-01-20");
  await click("Guardar compra");
  await wait("$210.000");
  await shot("tarjeta");
  await page
    .getByText(/Cierre 20-01-2024/)
    .first()
    .click();
  await click("Corregir monto facturado");
  await fill("Monto facturado", "31000");
  await click("Guardar corrección");
  await wait("$31.000");
  await click("Apartar");
  await fill("Total a dejar apartado", "10000");
  await click("Guardar apartado");
  await wait("Modificar");
  await shot("factura");
  await click("Inicio");
  await wait("$104.000");
  await wait("$200.000");
  await wait("$12.000");
  await click("Ver cuentas");
  await click("Apartados");
  await click("Tarjeta de crédito");
  await click("Registrar pago");
  await click("Confirmar pago");
  await wait("$240.000");
  await click("Inicio");
  await wait("$169.000");
  await wait("$104.000");
  await wait("$2.000");
  await page.getByLabel("Ajustes").click();
  const download = page.waitForEvent("download");
  await click("Exportar JSON sin cifrar");
  const file = await (await download).path();
  await click("Historial");
  await wait("Audífonos");
  await click("Pago de tarjeta");
  await click("Deshacer pago");
  await wait("$209.000");
  await click("Inicio");
  await wait("$200.000");
  await page.getByLabel("Ajustes").click();
  const restored = page.waitForEvent("dialog", (d) =>
    d.message().includes("Respaldo importado"),
  );
  await page.locator("[type=file]").setInputFiles(file);
  await restored;
  await click("Inicio");
  await wait("$169.000");
  await wait("$104.000");
  await click("Agregar");
  await click("Compra con tarjeta de crédito");
  await fill("Nombre de la compra", "Prueba");
  await fill("Monto total de la compra", "1000");
  await click("Guardar compra");
  await wait("$239.000");
  await click("Compras");
  await page
    .getByText(/^Prueba/)
    .first()
    .click();
  await fill("Monto total de la compra", "2000");
  await click("Guardar compra");
  await wait("$238.000");
  await click("Compras");
  await page
    .getByText(/^Prueba/)
    .first()
    .click();
  await click("Eliminar compra");
  await wait("$240.000");
  console.log(
    "Tarjeta sin conexión, cupo, cuotas, corrección, apartado, pago, reversión y respaldo OK",
  );
} finally {
  await browser.close();
}
