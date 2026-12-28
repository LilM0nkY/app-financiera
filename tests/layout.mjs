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
    await page.waitForTimeout(670);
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
  const migrate = existsSync(".qa/v9/index.html") && !process.env.APP_URL;
  if (migrate)
    await page.route(base + "**", (route) =>
      route.fulfill({
        path:
          ".qa/v9/" +
          (route.request().url().slice(base.length) || "index.html"),
      }),
    );
  await page.clock.install({ time: new Date(2027, 0, 15, 12) });
  await page.goto(base);
  if (!migrate)
    await page.getByText("Entrar sin configurar", { exact: true }).click();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await click("Agregar");
  await click("Ingreso");
  await fill("Monto", "200000");
  await click("Guardar");
  await wait("$200.000");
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
  await wait("$200.000");
  const label = (s) => page.getByLabel(s, { exact: true });
  await wait("Traspasar");
  const art = await page.locator(".scenery").evaluate(async (el) => {
    const url = getComputedStyle(el, "::before").backgroundImage.slice(5, -2);
    const image = new Image();
    image.src = url;
    await image.decode();
    return image.naturalWidth;
  });
  assert(art > 0);
  await shot("inicio10");
  await label("Menú").click();
  await shot("menu10");
  await fill("Buscar sección", "proyeccion");
  await click("Proyección");
  await wait("Planificación");
  await click("Inicio");
  await label("Menú").click();
  await page.locator('a[href="#/personalizar"]').click();
  await wait("Cordillera");
  await shot("personalizar10");
  await click("Atardecer");
  await label("Acceso 1").selectOption("calendar");
  assert.equal(await label("Acceso 4").inputValue(), "transfer");
  await label("Acceso 2").selectOption("goals");
  await label("Subir Por lugar").click();
  await label("Ocultar Préstamos").click();
  await click("Vista compacta");
  await click("Guardar diseño");
  await page.locator(".dashboard.dense").waitFor();
  await page.reload();
  await page.locator(".dense [data-scenery=Atardecer]").waitFor();
  assert.equal(
    await page.locator("[data-block]").first().getAttribute("data-block"),
    "places",
  );
  assert.equal(await page.locator(".loanHome").count(), 0);
  await shot("compacto10");
  await click("Calendario");
  await page.locator(".monthGrid").waitFor();
  await click("Inicio");
  await label("Menú").click();
  await click("Préstamos");
  await wait("Nuevo préstamo");
  await click("Inicio");
  await page.locator('a[href="#/personalizar"]').click();
  await click("Restablecer diseño original");
  await click("Guardar diseño");
  await wait("Traspasar");
  assert.equal(await page.locator(".loanHome").count(), 0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await label("Menú").click();
  await click("Gastos previstos y simulador");
  await click("Activar");
  await wait("Gasto diario disponible");
  await click("Agregar");
  await fill("Monto", "25000");
  await shot("agregar10");
  await click("Guardar");
  await wait("$175.000");
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  await click("Historial");
  await shot("historial10");
  await click("Agregar");
  await click("Ingreso");
  await fill("Monto", "123456789012345");
  await click("Guardar");
  await page.locator(".largeBalances").waitFor();
  for (const width of [320, 375, 390, 430]) {
    await page.setViewportSize({ width, height: 740 });
    assert(
      await page.locator(".dailyHome b").evaluate((el) => el.offsetHeight < 27),
    );
    await shot("ancho" + width);
    await label("Menú").click();
    await page.locator('a[href="#/personalizar"]').click();
    await wait("Cordillera");
    await shot("editor" + width);
    await click("Inicio");
  }
  console.log("Diseño, personalización, accesos, navegación y uso sin red OK", {
    base,
    migrate,
  });
} finally {
  await browser.close();
}
