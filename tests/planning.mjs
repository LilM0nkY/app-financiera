import { chromium } from "playwright";
import { mkdirSync, existsSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync(".qa", { recursive: true });
const browser = await chromium.launch({ channel: "msedge" });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale: "es-CL",
  });
  const p = await context.newPage();
  const base = process.env.APP_URL || "http://127.0.0.1:4175/app-financiera/";
  p.setDefaultTimeout(7500);
  const el = (s) => p.getByText(s, { exact: true }).first();
  const click = (s) => el(s).click();
  const wait = (s) => el(s).waitFor();
  const label = (s) => p.getByLabel(s, { exact: true });
  const fill = (s, v) => label(s).fill(v);
  const shot = async (name) => {
    await p.evaluate(() => window.scrollTo(0, 0));
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.screenshot({ path: ".qa/" + name + ".png" });
  };
  p.on("pageerror", console.error);
  p.on("dialog", async (d) => {
    console.log(d.message());
    await d.accept();
  });
  const migrate = existsSync(".qa/v5/index.html") && !process.env.APP_URL;
  if (migrate)
    await p.route(base + "**", (route) =>
      route.fulfill({
        path:
          ".qa/v5/" +
          (route.request().url().slice(base.length) || "index.html"),
      }),
    );
  await p.clock.setFixedTime(new Date(2027, 0, 25, 12));
  await p.goto(base);
  if (!migrate)
    await p.getByText("Entrar sin configurar", { exact: true }).click();
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await click("Agregar");
  await click("Ingreso");
  await fill("Monto", "200000");
  await click("Guardar");
  await click("Agregar");
  await fill("Monto", "40000");
  await fill("Descripción", "Almuerzo");
  await click("Favorito");
  await click("Guardar");
  await click("Ver cuentas");
  await click("Agregar cuenta o cuotas");
  await fill("Nombre", "Internet");
  await fill("Monto", "20000");
  await p.locator("input[type=date]").fill("2027-02-02");
  await click("Guardar cuenta");
  await click("Apartar");
  await fill("Total a dejar apartado", "5000");
  await click("Guardar apartado");
  await wait("Modificar");
  await click("Inicio");
  await wait("$155.000");
  if (migrate) {
    assert.equal(await el("Planificación").count(), 0);
    await p.evaluate(async () => {
      for (const sw of await navigator.serviceWorker.getRegistrations())
        await sw.unregister();
    });
    await p.unrouteAll();
    await p.goto("about:blank");
    await p.goto(base);
    await wait("$155.000");
    await wait("Almuerzo");
    assert.equal(await p.locator(".dailyHome").count(), 0);
    console.log("Etapa 5 actualizada sin perder saldo, favorito ni apartado");
  }
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await p.context().setOffline(true);
  await p.reload();
  await label("Menú").click();
  await click("Gastos previstos y simulador");
  await click("Activar");
  await wait("Gasto diario disponible");
  await click("Presupuestos");
  await click("Agregar presupuesto");
  await fill("Límite mensual", "50000");
  await click("Guardar presupuesto");
  await wait("80%");
  await click("Ingresos");
  await click("Programar ingreso");
  await p.getByLabel("Nombre del ingreso").waitFor();
  assert.equal(await p.getByLabel("Categoría", { exact: true }).count(), 0);
  await fill("Nombre del ingreso", "Sueldo");
  await fill("Monto del ingreso", "250000");
  await fill("Primera fecha", "2027-02-04");
  await click("Guardar ingreso");
  await wait("Sueldo");
  await wait("$14.000");
  await shot("ingresos");
  await click("Presupuestos");
  await wait("80%");
  await shot("presupuestos");
  await label("Mes siguiente").click();
  await click("Copiar límites faltantes del mes anterior");
  await wait("0%");
  await click("Proyección");
  await wait("$390.000");
  await shot("proyeccion");
  await click("Inicio");
  await wait("$160.000");
  await p.clock.setFixedTime(new Date(2027, 1, 4, 12));
  const other = await context.newPage();
  await Promise.all([p.reload(), other.goto(base)]);
  await wait("$410.000");
  await wait("$390.000");
  await other
    .getByText("$410.000", { exact: true })
    .first()
    .waitFor({ timeout: 6500 });
  await other.close();
  await p.reload();
  await wait("$410.000");
  await click("Historial");
  await wait("Sueldo");
  assert.equal(await p.getByText("Sueldo", { exact: true }).count(), 1);
  await click("Inicio");
  await label("Ajustes").click();
  const download = p.waitForEvent("download");
  await click("Exportar JSON sin cifrar");
  const file = await (await download).path();
  const b = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(b.version, 8);
  assert.equal(b.plan.budgets.length, 2);
  assert.equal(b.plan.incomes[0].through, "2027-02-04");
  const restored = p.waitForEvent("dialog", (d) =>
    d.message().includes("Respaldo importado"),
  );
  await p.locator("[type=file]").setInputFiles(file);
  await restored;
  await click("Inicio");
  await wait("$410.000");
  await click("Planificación");
  await click("Ingresos");
  await click("Pausar");
  await wait("En pausa");
  await p.clock.setFixedTime(new Date(2027, 2, 6, 12));
  await p.reload();
  await click("Reanudar");
  await wait("Próximo · 04-04-2027");
  await click("Inicio");
  await wait("$410.000");
  await p.clock.setFixedTime(new Date(2027, 4, 6, 12));
  await p.reload();
  await wait("$910.000");
  await click("Historial");
  await wait("Sueldo");
  assert.equal(await p.getByText("Sueldo", { exact: true }).count(), 3);
  console.log(
    "Presupuesto, proyección, cálculo diario, respaldo, pausa, atrasos e ingresos únicos sin conexión OK",
  );
} finally {
  await browser.close();
}
