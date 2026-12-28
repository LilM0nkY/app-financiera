import { chromium } from "playwright";
import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
mkdirSync(".qa", { recursive: true });
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    locale: "es-CL",
    hasTouch: true,
  });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", async (d) => {
    errors.push(d.message());
    await d.dismiss();
  });
  const base = process.env.APP_URL || "http://127.0.0.1:4175/app-financiera/";
  const migrate = !process.env.APP_URL && existsSync(".qa/v11/index.html");
  const el = (s) => p.getByText(s, { exact: true }).first(),
    click = (s) => el(s).click(),
    wait = (s) => el(s).waitFor(),
    label = (s) => p.getByLabel(s, { exact: true }),
    btn = (name) => p.getByRole("button", { name, exact: true });
  const shot = async (name) => {
    await p.waitForTimeout(300);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.screenshot({ path: ".qa/" + name + "12.png" });
  };
  if (migrate)
    await p.route(base + "**", (r) =>
      r.fulfill({
        path:
          ".qa/v11/" + (r.request().url().slice(base.length) || "index.html"),
      }),
    );
  await p.goto(base);
  await click("Entrar sin configurar");
  await click("Agregar");
  await click("Ingreso");
  await label("Monto").fill("100000");
  await click("Guardar");
  await wait("$100.000");
  if (migrate) {
    await p.evaluate(async () => {
      for (const sw of await navigator.serviceWorker.getRegistrations())
        await sw.unregister();
    });
    await p.unrouteAll();
    await p.goto("about:blank");
    await p.goto(base);
  }
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await p.context().setOffline(true);
  await p.reload();
  await wait("$100.000");
  assert.equal(await p.locator(".creditHome,.loanHome").count(), 0);
  await p.locator(".movement").getByText("Ingreso", { exact: true }).click();
  await wait("Editar movimiento");
  assert.equal(
    await p
      .locator(".choices legend")
      .allTextContents()
      .then((x) => x.includes("Categoría")),
    false,
  );
  await btn("Volver").click();
  await wait("$100.000");
  await shot("inicio");
  await p.locator("nav .add").tap();
  await label("Monto").waitFor();
  assert(
    await label("Monto").evaluate(
      (e) => e === document.activeElement && e.inputMode === "numeric",
    ),
  );
  await label("Monto").fill("12500");
  await btn("Transporte").click();
  await btn("Ingreso").click();
  assert.equal(await btn("Transporte").count(), 0);
  await btn("Gasto").click();
  assert.equal(await btn("Transporte").getAttribute("aria-pressed"), "true");
  await btn("Cuenta").click();
  await shot("agregar");
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 600 });
    await p.evaluate(() => window.scrollTo(0, 0));
    assert(
      await btn("Guardar").evaluate(
        (e) =>
          e.getBoundingClientRect().bottom <= innerHeight &&
          document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await label("Descripción").fill("Prueba diaria");
  await p.locator(".moneyForm").evaluate((f) => {
    f.requestSubmit();
    f.requestSubmit();
  });
  await wait("Guardado correctamente");
  await wait("$87.500");
  await p.reload();
  await wait("$87.500");
  await click("Agregar");
  assert.equal(await btn("Cuenta").getAttribute("aria-pressed"), "true");
  await btn("Volver").click();
  await wait("$87.500");
  await click("Historial");
  await label("Buscar movimientos").fill("diaria");
  await wait("1 movimiento");
  await shot("historial");
  await click("Prueba diaria");
  await wait("Editar movimiento");
  await btn("Volver").click();
  await wait("1 movimiento");
  assert.equal(await label("Buscar movimientos").inputValue(), "diaria");
  await click("Inicio");
  await click("Ver cuentas");
  await click("Agregar cuenta o cuotas");
  await label("Nombre").fill("Cuenta ejemplo");
  await label("Monto").fill("5000");
  const date = await p.evaluate(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth() + 1, 12, 12)
      .toISOString()
      .slice(0, 10);
  });
  await p.locator("input[type=date]").fill(date);
  await click("Guardar cuenta");
  await wait("Pagar $5.000");
  await click("Inicio");
  await label("Menú").click();
  await click("Calendario financiero");
  await label("Mes siguiente").click();
  await p.locator(".monthGrid button").filter({ hasText: /^12$/ }).click();
  await p.locator("a.metric").filter({ hasText: "Cuenta ejemplo" }).click();
  await wait("Pagar $5.000");
  await shot("pago");
  assert(
    await btn("Pagar $5.000").evaluate(
      (e) =>
        e.getBoundingClientRect().bottom <
        document.querySelector("nav").getBoundingClientRect().top,
    ),
  );
  await btn("Volver").click();
  await wait("Cuenta ejemplo");
  await p.locator("a.metric").filter({ hasText: "Cuenta ejemplo" }).click();
  await p.locator(".choices button").filter({ hasText: "Efectivo" }).click();
  await click("Pagar $5.000");
  await p.locator(".monthGrid").waitFor();
  await wait(date.split("-").reverse().join("-"));
  await click("Inicio");
  await wait("$82.500");
  assert.deepEqual(errors, []);
  console.log("Etapa 12 OK", { base, migrate });
} finally {
  await browser.close();
}
