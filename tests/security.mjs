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
  let cancel = false;
  page.on("dialog", async (d) => {
    console.log(d.message());
    if (cancel) await d.dismiss();
    else await d.accept();
  });
  const migrate = existsSync(".qa/v8/index.html") && !process.env.APP_URL;
  if (migrate)
    await page.route(base + "**", (route) =>
      route.fulfill({
        path:
          ".qa/v8/" +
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
  const settings = () => page.getByLabel("Ajustes", { exact: true }).click();
  const download = async (title) => {
    const event = page.waitForEvent("download");
    await click(title);
    return (await event).path();
  };
  const unlock = async (pin = "026497") => {
    await fill("PIN de acceso", pin);
    await click("Desbloquear");
    await page.locator("nav").waitFor();
  };
  const password = "clave de prueba 123";
  await settings();
  await wait("Crear respaldo cifrado");
  await shot("seguridad");
  await click("Ocultar montos al abrir Inicio");
  await page.locator("[role=switch][aria-checked=true]").waitFor();
  await click("Activar PIN");
  await fill("Nuevo PIN de 6 dígitos", "026497");
  await fill("Repetir PIN", "026497");
  await click("Guardar PIN");
  await wait("Desbloquear");
  await shot("pin");
  await page.reload();
  await wait("Desbloquear");
  assert.equal(await page.locator("nav").count(), 0);
  await fill("PIN de acceso", "123456");
  await click("Desbloquear");
  await wait("PIN incorrecto. Inténtalo de nuevo.");
  await unlock();
  await click("Inicio");
  await page.getByLabel("Mostrar saldos").waitFor();
  assert(!(await page.locator("main").innerText()).includes("$200.000"));
  await page.getByLabel("Mostrar saldos").click();
  await wait("$200.000");
  await page.getByLabel("Bloquear ahora").click();
  await unlock();
  await page.getByLabel("Mostrar saldos").waitFor();
  await settings();
  await page
    .getByText("Respaldo", { exact: true })
    .evaluate((e) => e.scrollIntoView());
  await page.screenshot({ path: ".qa/archivos.png" });
  await click("Crear respaldo cifrado");
  await fill("Contraseña del respaldo", password);
  await fill("Repetir contraseña", password);
  await click("Preparar archivo");
  const file = await download("Guardar archivo cifrado");
  const box = JSON.parse(readFileSync(file, "utf8"));
  assert.deepEqual(Object.keys(box).sort(), [
    "cipher",
    "format",
    "iv",
    "salt",
    "version",
  ]);
  const plain = JSON.parse(
    readFileSync(await download("Exportar JSON sin cifrar"), "utf8"),
  );
  assert(!("privacy" in plain));
  assert(!JSON.stringify(plain).includes("026497"));
  assert(
    readFileSync(await download("Exportar CSV"), "utf8").includes("Ingreso"),
  );
  await click("Resumen mensual");
  assert(
    readFileSync(await download("Exportar CSV"), "utf8").includes(
      "200000;0;200000",
    ),
  );
  await click("Agregar");
  await fill("Monto", "30000");
  await click("Guardar");
  await page.getByLabel("Mostrar saldos").click();
  await wait("$170.000");
  await settings();
  const importFile = async () => {
    await page.locator("[type=file]").setInputFiles(file);
    await wait("Descifrar respaldo");
  };
  await importFile();
  await fill("Contraseña del respaldo", "incorrecta");
  await click("Descifrar respaldo");
  await page
    .getByRole("alert")
    .filter({ hasText: "Contraseña incorrecta" })
    .waitFor();
  cancel = true;
  await fill("Contraseña del respaldo", password);
  await click("Descifrar respaldo");
  await wait("Crear respaldo cifrado");
  cancel = false;
  await click("Inicio");
  await page.getByLabel("Mostrar saldos").click();
  await wait("$170.000");
  await settings();
  await importFile();
  await fill("Contraseña del respaldo", password);
  const restored = page.waitForEvent("dialog", (d) =>
    d.message().includes("Respaldo importado"),
  );
  await click("Descifrar respaldo");
  await restored;
  await page.reload();
  await unlock();
  await click("Inicio");
  await page.getByLabel("Mostrar saldos").click();
  await wait("$200.000");
  await settings();
  await click("Cambiar PIN");
  await fill("PIN actual", "026497");
  await fill("Nuevo PIN de 6 dígitos", "815932");
  await fill("Repetir PIN", "815932");
  await click("Guardar PIN");
  await unlock("815932");
  await wait("Bloquear ahora");
  await page.clock.fastForward(301000);
  await unlock("815932");
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await unlock("815932");
  await click("Desactivar PIN");
  await fill("PIN actual", "815932");
  await click("Confirmar desactivación");
  await wait("Activar PIN");
  await page.reload();
  await wait("Activar PIN");
  console.log(
    "Privacidad, cifrado, cancelación, restauración y CSV sin red OK",
    { base, migrate },
  );
} finally {
  await browser.close();
}
