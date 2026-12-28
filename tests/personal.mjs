import { chromium } from "playwright";
import { mkdirSync, existsSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync(".qa", { recursive: true });
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    locale: "es-CL",
  });
  const base = process.env.APP_URL || "http://127.0.0.1:4175/app-financiera/";
  p.setDefaultTimeout(6500);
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
  const migrate = existsSync(".qa/v4/index.html") && !process.env.APP_URL;
  if (migrate)
    await p.route(base + "**", (route) =>
      route.fulfill({
        path:
          ".qa/v4/" +
          (route.request().url().slice(base.length) || "index.html"),
      }),
    );
  await p.goto(base);
  if (!migrate)
    await p.getByText("Entrar sin configurar", { exact: true }).click();
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await click("Agregar");
  await click("Ingreso");
  await fill("Monto", "200000");
  await click("Guardar");
  await click("Metas de ahorro");
  await click("Nueva meta");
  await fill("Nombre de la meta", "Viaje");
  await fill("Monto objetivo", "60000");
  await click("Guardar meta");
  await click("Abonar");
  await fill("Monto a abonar", "10000");
  await click("Confirmar abono");
  await wait("16%");
  await click("Inicio");
  await wait("$190.000");
  if (migrate) await p.locator(".creditHome").click();
  else {
    await p.getByLabel("Menú", { exact: true }).click();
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
  if (migrate) {
    await label("Ajustes").click();
    assert.equal(await el("Categorías").count(), 0);
    await p.evaluate(async () => {
      for (const sw of await navigator.serviceWorker.getRegistrations())
        await sw.unregister();
    });
    await p.unrouteAll();
    await p.goto("about:blank");
    await p.goto(base);
    await wait("$190.000");
    await wait("$30.000");
    console.log("Etapa 4 actualizada sin perder saldo, meta ni tarjeta");
  }
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await p.context().setOffline(true);
  await p.reload();
  await label("Ajustes").click();
  await click("Categorías");
  await click("Nueva categoría");
  await fill("Nombre de la categoría", "Mascotas");
  await label("Lila").click();
  await label("Icono Mascotas").click();
  await shot("categoria");
  await click("Guardar categoría");
  await wait("Categorías");
  await click("Agregar");
  await fill("Monto", "12500");
  await p.getByRole("button", { name: "Mascotas", exact: true }).click();
  await fill("Descripción", "Veterinaria del jardín");
  await click("Favorito");
  await shot("entrada");
  await click("Guardar");
  await wait("$187.500");
  await click("Agregar");
  await p.locator(".quickAdd a").click();
  await wait("Duplicar movimiento");
  assert.equal(
    await label("Descripción").inputValue(),
    "Veterinaria del jardín",
  );
  assert.equal(await label("Monto").inputValue(), "$12.500");
  await click("Inicio");
  await wait("$187.500");
  await click("Historial");
  await click("Veterinaria del jardín");
  await click("Duplicar");
  await wait("Duplicar movimiento");
  await fill("Monto", "5000");
  await fill("Descripción", "Alimento");
  await click("Guardar");
  await wait("$182.500");
  await click("Historial");
  await fill("Buscar movimientos", "veterinaria jardin");
  await wait("1 movimiento");
  await fill("Buscar movimientos", "$12.500");
  await wait("Veterinaria del jardín");
  await click("Limpiar todo");
  await click("Filtros");
  await p
    .getByRole("combobox", { name: "Categoría" })
    .selectOption({ label: "Mascotas" });
  await fill("Monto mínimo", "5000");
  await fill("Monto máximo", "12500");
  await p.getByRole("combobox", { name: "Lugar" }).selectOption("l0");
  await wait("Ver resultados (2)");
  await shot("filtros");
  await click("Ver resultados (2)");
  await click("Favoritos");
  await wait("1 movimiento");
  await click("Limpiar todo");
  await shot("historial");
  await click("Inicio");
  await label("Ajustes").click();
  await click("Categorías");
  await click("Mascotas");
  await fill("Nombre de la categoría", "Animales");
  await click("Guardar categoría");
  await wait("Animales");
  await click("Inicio");
  await click("Resumen mensual");
  await wait("Animales");
  await wait("$17.500");
  await click("Inicio");
  await p.locator(".creditHome").click();
  await click("Compras");
  await p
    .getByText(/^Ejemplo crédito/)
    .first()
    .click();
  await p
    .getByRole("combobox", { name: "Categoría" })
    .selectOption({ label: "Animales" });
  await click("Favorito");
  await click("Guardar compra");
  await wait("$270.000");
  await click("Agregar");
  await p.locator(".quickAdd a").filter({ hasText: "Ejemplo crédito" }).click();
  await wait("Duplicar compra");
  await click("Inicio");
  await click("Resumen mensual");
  await wait("$47.500");
  await click("Inicio");
  await label("Ajustes").click();
  const download = p.waitForEvent("download");
  await click("Exportar JSON sin cifrar");
  const file = await (await download).path();
  const b = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(b.version, 8);
  assert(b.preferences.lastExport);
  assert.equal(b.entries.filter((e) => e.favorite).length, 1);
  await p.getByText(/Última exportación/).waitFor();
  const old = {
    ...b,
    preferences: { ...b.preferences, lastExport: "2020-01-01" },
  };
  const restored = p.waitForEvent("dialog", (d) =>
    d.message().includes("Respaldo importado"),
  );
  await p.locator("[type=file]").setInputFiles({
    name: "prueba.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(old)),
  });
  await restored;
  await click("Inicio");
  await wait("$182.500");
  await p.locator(".backupNotice").waitFor();
  await label("Ajustes").click();
  await p.getByRole("checkbox").click();
  await p.locator("input[type=checkbox]:not(:checked)").waitFor();
  await click("Inicio");
  await p.locator(".backupNotice").waitFor({ state: "detached" });
  await click("Historial");
  await click("Favoritos");
  await wait("2 movimientos");
  console.log(
    "Personalización, duplicados, filtros, favoritos y respaldo sin conexión OK",
  );
} finally {
  await browser.close();
}
