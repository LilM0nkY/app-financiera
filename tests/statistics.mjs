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
  const migrate = existsSync(".qa/v7/index.html") && !process.env.APP_URL;
  if (migrate)
    await page.route(base + "**", (route) =>
      route.fulfill({
        path:
          ".qa/v7/" +
          (route.request().url().slice(base.length) || "index.html"),
      }),
    );
  await page.clock.setFixedTime(new Date(2027, 0, 15, 12));
  await page.goto(base);
  if (!migrate)
    await page.getByText("Entrar sin configurar", { exact: true }).click();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const movement = async (amount, day) => {
    await click("Agregar");
    if (amount > 0) await click("Ingreso");
    await fill("Monto", String(Math.abs(amount)));
    await page.locator("input[type=date]").fill(day);
    await click("Guardar");
    await page.locator(".hero").waitFor();
  };
  for (let i = 0; i < 5; i++) {
    const month = "2026-" + String(i + 8).padStart(2, "0");
    await movement([170000, 125000, 190000, 145000, 180000][i], month + "-02");
    await movement(-[80000, 100000, 60000, 105000, 75000][i], month + "-08");
  }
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
  }
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.context().setOffline(true);
  await page.reload();
  await click("Inicio");
  await click("Resumen mensual");
  await wait("$110.000");
  await click("Comparar");
  await wait("+$15.000");
  await shot("comparar");
  await page.getByLabel("Comparar con").selectOption("12");
  await wait("Base en cero");
  await click("Calendario");
  await wait("Prueba");
  await page.getByRole("button", { name: /25-01-2027/ }).click();
  await wait("Por pagar");
  await wait("$30.000");
  await shot("calendario");
  await click("Cierre");
  await click("Guardar cierre");
  await wait("Eliminar cierre");
  await click("Inicio");
  await movement(-15000, "2027-01-14");
  await click("Resumen mensual");
  await click("Cierre");
  await wait("Actualizar cierre");
  await shot("cierre");
  await click("Actualizar cierre");
  await wait("$95.000");
  await click("Inicio");
  await page.getByLabel("Ajustes", { exact: true }).click();
  const download = page.waitForEvent("download");
  await click("Exportar JSON sin cifrar");
  const file = await (await download).path();
  const b = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(b.version, 8);
  assert.equal(b.closings.length, 1);
  assert.equal(b.closings[0].expenses, 105000);
  await click("Inicio");
  await click("Resumen mensual");
  await click("Cierre");
  await click("Eliminar cierre");
  await wait("Guardar cierre");
  await click("Inicio");
  await page.getByLabel("Ajustes", { exact: true }).click();
  const restored = page.waitForEvent("dialog", (d) =>
    d.message().includes("Respaldo importado"),
  );
  await page.locator("[type=file]").setInputFiles(file);
  await restored;
  await page.reload();
  await click("Inicio");
  await click("Resumen mensual");
  await click("Cierre");
  await wait("Eliminar cierre");
  await wait("$95.000");
  console.log("Etapa 8 OK", { base, migrate });
} finally {
  await browser.close();
}
