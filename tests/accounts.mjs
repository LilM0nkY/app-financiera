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
  page.setDefaultTimeout(6000);
  const click = (s) => page.getByText(s, { exact: true }).first().click();
  const wait = (s) => page.getByText(s, { exact: true }).first().waitFor();
  const fill = (s, v) => page.getByLabel(s, { exact: true }).fill(v);
  const shot = async (name) => {
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({ path: ".qa/" + name + ".png", fullPage: true });
  };
  page.on("pageerror", console.error);
  page.on("dialog", async (d) => {
    console.log(d.message());
    await d.accept();
  });
  if (existsSync(".qa/v1/index.html") && !process.env.APP_URL) {
    await page.route(base + "**", (route) => {
      const rel = route.request().url().slice(base.length) || "index.html";
      return route.fulfill({ path: ".qa/v1/" + rel });
    });
    await page.goto(base);
    await page.waitForFunction(
      () => navigator.serviceWorker.controller !== null,
    );
    assert.equal(await page.getByText("Ver cuentas").count(), 0);
    await click("Agregar");
    await click("Ingreso");
    await fill("Monto", "200000");
    await click("Guardar");
    await wait("$200.000");
    await page.evaluate(async () => {
      for (const sw of await navigator.serviceWorker.getRegistrations())
        await sw.unregister();
    });
    await page.unrouteAll();
    await page.goto("about:blank");
    await page.goto(base);
    await wait("Ver cuentas");
    await wait("$200.000");
    console.log("Migración v1 a v2 OK");
  } else {
    await page.goto(base);
    await click("Entrar sin configurar");
    await click("Agregar");
    await click("Ingreso");
    await fill("Monto", "200000");
    await click("Guardar");
  }
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.context().setOffline(true);
  await page.reload();
  await click("Ver cuentas");
  await click("Agregar cuenta o cuotas");
  await click("Cuotas");
  await fill("Nombre", "Bicicleta");
  await fill("Valor de cada cuota", "30000");
  await click("Guardar cuenta");
  await wait("Cuota 1 de 3");
  await click("Siguiente");
  await click("Apartar");
  await fill("Total a dejar apartado", "10000");
  await click("Guardar apartado");
  await wait("Modificar");
  await shot("cuota");
  await click("Anterior");
  await click("Editar monto");
  await fill("Monto de este vencimiento", "35000");
  await click("Guardar monto");
  await wait("Pagar $35.000");
  await click("Inicio");
  await wait("$155.000");
  await shot("home2");
  await click("Ver cuentas");
  await shot("accounts");
  await page.locator(".due").first().click();
  await click("Pagar $35.000");
  await click("Confirmar pago");
  await wait("1 de 3 pagadas · Faltan $60.000");
  await click("Inicio");
  await wait("$165.000");
  await wait("$155.000");
  await page.getByLabel("Ajustes").click();
  const download = page.waitForEvent("download");
  await click("Exportar JSON sin cifrar");
  const file = await (await download).path();
  await click("Historial");
  await click("Bicicleta");
  await click("Deshacer pago");
  await wait("Agregar cuenta o cuotas");
  await click("Inicio");
  await wait("$200.000");
  await page.getByLabel("Ajustes").click();
  await page.locator("[type=file]").setInputFiles(file);
  await page.waitForTimeout(400);
  await click("Inicio");
  await wait("$165.000");
  await wait("$155.000");
  await click("Ver cuentas");
  await click("Apartados");
  await click("Bicicleta");
  await click("Pagar $30.000");
  await click("Confirmar pago");
  await wait("2 de 3 pagadas · Faltan $30.000");
  await click("Inicio");
  await wait("$135.000");
  assert.equal(
    await page.locator(".hero .available b").innerText(),
    "$135.000",
  );
  console.log(
    "Pago anticipado, apartado, edición, reversión, respaldo y uso sin red OK",
  );
  await click("Ver cuentas");
  await click("Agregar cuenta o cuotas");
  await click("Mensual");
  await fill("Nombre", "Internet");
  await fill("Monto", "12000");
  await click("Guardar cuenta");
  await click("Siguiente");
  await click("Editar monto");
  await fill("Monto de este vencimiento", "14000");
  await click("Guardar monto");
  await wait("Pagar $14.000");
  await click("Anterior");
  await wait("Pagar $12.000");
  await click("Inicio");
  await wait("$123.000");
  await click("Ver cuentas");
  await click("Agregar cuenta o cuotas");
  await fill("Nombre", "Ejemplo único");
  await fill("Monto", "15000");
  await page.locator("input[type=date]").fill("2020-01-15");
  await click("Guardar cuenta");
  await wait("Atrasada");
  await click("Inicio");
  await wait("$108.000");
  await click("Ejemplo único");
  await click("Pagar $15.000");
  await page.locator("select").selectOption("l1");
  await click("Confirmar pago");
  await wait("Agregar cuenta o cuotas");
  await click("Inicio");
  await wait("−$15.000");
  await wait("$108.000");
  console.log("Cuenta mensual, vencimiento atrasado y elección de lugar OK");
} finally {
  await browser.close();
}
