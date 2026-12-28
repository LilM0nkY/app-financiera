import { chromium } from "playwright";
import { mkdirSync, existsSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync(".qa", { recursive: true });
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    locale: "es-CL",
  });
  const base = process.env.APP_URL || "http://127.0.0.1:4175/app-financiera/";
  page.setDefaultTimeout(6500);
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
  const download = async (label) => {
    const event = page.waitForEvent("download");
    await click(label);
    return (await event).path();
  };
  const ics = async (str) => {
    const file = await download("Agregar al calendario");
    const raw = readFileSync(file, "utf8");
    assert(raw.includes("TRIGGER:-P1D\r\n"));
    assert(raw.includes("SUMMARY:Pagar " + str));
    assert(!raw.includes("$"));
  };
  page.on("pageerror", console.error);
  page.on("dialog", async (d) => {
    console.log(d.message());
    await d.accept();
  });
  const migrate = existsSync(".qa/v3/index.html") && !process.env.APP_URL;
  if (migrate)
    await page.route(base + "**", (route) =>
      route.fulfill({
        path:
          ".qa/v3/" +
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
  await click("Cuotas");
  await fill("Nombre", "Ejemplo");
  await fill("Valor de cada cuota", "5000");
  await click("Guardar cuenta");
  await click("Apartar");
  await fill("Total a dejar apartado", "2000");
  await click("Guardar apartado");
  await wait("Modificar");
  await click("Inicio");
  await wait("$195.000");
  if (migrate) await page.locator(".creditHome").click();
  else {
    await page.getByLabel("Menú", { exact: true }).click();
    await click("Tarjetas de crédito");
  }
  await fill("Cupo total", "300000");
  await fill("Día de facturación", "31");
  await fill("Día de pago", "5");
  await click("Guardar tarjeta");
  await click("Registrar compra");
  await fill("Nombre de la compra", "Ejemplo crédito");
  await fill("Monto total de la compra", "30000");
  await click("Guardar compra");
  await wait("$270.000");
  await click("Inicio");
  await wait("$195.000");
  if (migrate) {
    assert.equal(await el("Metas de ahorro").count(), 0);
    await page.evaluate(async () => {
      for (const sw of await navigator.serviceWorker.getRegistrations())
        await sw.unregister();
    });
    await page.unrouteAll();
    await page.goto("about:blank");
    await page.goto(base);
    await wait("$195.000");
    await wait("$2.000");
    await wait("$30.000");
    console.log("Migración desde etapa 3 OK");
  }
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.context().setOffline(true);
  await page.reload();
  await click("Metas de ahorro");
  await click("Nueva meta");
  await fill("Nombre de la meta", "Viaje");
  await fill("Monto objetivo", "60000");
  const future = new Date();
  future.setDate(1);
  future.setMonth(future.getMonth() + 2);
  await fill(
    "Fecha objetivo",
    future.getFullYear() +
      "-" +
      String(future.getMonth() + 1).padStart(2, "0") +
      "-01",
  );
  await click("Guardar meta");
  await click("Abonar");
  await fill("Monto a abonar", "35000");
  await click("Confirmar abono");
  await wait("58%");
  await click("Retirar");
  await fill("Monto a retirar", "5000");
  await click("Confirmar retiro");
  await wait("50%");
  await shot("meta");
  await click("Inicio");
  await wait("$165.000");
  await wait("$200.000");
  await click("Resumen mensual");
  await wait("$170.000");
  await click("Inicio");
  await click("Metas de ahorro");
  await click("Viaje");
  await click("Abonar");
  await fill("Monto a abonar", "30000");
  await click("Confirmar abono");
  await click("Marcar como cumplida");
  await page.getByLabel("Categoría").selectOption("Gustos");
  await click("Confirmar gasto");
  await wait("Cumplida");
  await click("Inicio");
  await wait("$140.000");
  await wait("$135.000");
  await click("Resumen mensual");
  await wait("$110.000");
  await wait("$90.000");
  await click("Gustos");
  await page
    .locator(".breakdown[open]")
    .getByText(/^Viaje/)
    .first()
    .waitFor();
  await shot("resumen");
  await page.getByLabel("Mes anterior").click();
  await wait("No hay gastos registrados este mes.");
  await click("Inicio");
  await page.getByLabel("Ajustes").click();
  const file = await download("Exportar JSON sin cifrar");
  const backup = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(backup.version, 8);
  assert.equal(backup.goals.length, 1);
  await click("Historial");
  await click("Viaje");
  await click("Deshacer cumplimiento");
  await wait("Marcar como cumplida");
  await click("Inicio");
  await wait("$200.000");
  await wait("$135.000");
  await page.getByLabel("Ajustes").click();
  const restored = page.waitForEvent("dialog", (d) =>
    d.message().includes("Respaldo importado"),
  );
  await page.locator("[type=file]").setInputFiles(file);
  await restored;
  await click("Inicio");
  await wait("$140.000");
  await wait("$135.000");
  await click("Ver cuentas");
  await page.locator(".due").first().click();
  await click("Siguiente");
  await ics("Ejemplo · Cuota 2 de 3");
  await click("Inicio");
  await page.locator(".creditHome").click();
  await page.locator(".creditHome").click();
  await ics("tarjeta de crédito");
  console.log(
    "Metas, disponible, gasto, resumen, reversión, respaldo y archivos de calendario OK",
  );
} finally {
  await browser.close();
}
