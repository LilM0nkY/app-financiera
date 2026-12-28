import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import jsQR from "jsqr";
mkdirSync(".qa", { recursive: true });
const browser = await chromium.launch({ channel: "msedge" });
const base = process.env.APP_URL || "http://127.0.0.1:4175/app-financiera/";
const publicLink = "https://lilm0nky.github.io/app-financiera/";
const open = async () => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    locale: "es-CL",
  });
  page.setDefaultTimeout(7600);
  page.on("pageerror", console.error);
  page.on("dialog", async (d) => await d.accept());
  return page;
};
let p = await open();
const el = (s) => p.getByText(s, { exact: true }).first();
const click = (s) => el(s).click();
const wait = (s) => el(s).waitFor();
const label = (s) => p.getByLabel(s, { exact: true });
const fill = (s, v) => label(s).fill(v);
async function offline() {
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await p.context().setOffline(true);
  await p.reload();
}
async function shot(name) {
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(320);
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.screenshot({ path: ".qa/" + name + ".png" });
}
try {
  await p.goto(base);
  await wait("Empezar");
  await offline();
  await wait("Empezar");
  await shot("bienvenida11");
  await click("Instalar en iPhone");
  await p.getByText(/En Safari, abre Compartir/).waitFor();
  await click("Instalar en iPhone");
  await click("Empezar");
  await fill("Nombre o apodo (opcional)", "Sol");
  await fill("Saldo inicial 1", "20000");
  await fill("Lugar 2", "Efectivo");
  await click("Revisar saldos");
  await wait("Elige nombres distintos para los lugares.");
  await fill("Lugar 2", "Débito");
  await fill("Saldo inicial 2", "80000");
  await label("Quitar lugar 3").click();
  await click("Agregar lugar");
  await fill("Lugar 3", "Reserva");
  await shot("saldos11");
  await click("Revisar saldos");
  await wait("$100.000");
  await click("Guardar y ver tutorial");
  await wait("Registra un gasto");
  await click("Ajuste");
  await wait(
    "Los ajustes se usan para corregir saldos. Una compra es un gasto.",
  );
  await click("Gasto");
  await shot("tutorial11");
  for (const choice of ["Traspaso", "$13.000", "Un respaldo"]) {
    await click("Siguiente");
    await click(choice);
  }
  await click("Terminar tutorial");
  await wait("Hola, Sol");
  await wait("$100.000");
  await p.reload();
  await wait("Hola, Sol");
  await click("Resumen mensual");
  await wait("No hay gastos registrados este mes.");
  await p.locator(".balanceMonth > strong").waitFor();
  assert.equal(await p.locator(".balanceMonth > strong").innerText(), "$0");
  await click("Inicio");
  await label("Ajustes").click();
  await click("Nombre, tutorial y privacidad");
  await fill("Nombre o apodo (opcional)", "Luna");
  await click("Guardar nombre");
  await wait("Hola, Luna");
  // Capture the payload without opening the system share sheet or sending anything.
  await p.evaluate(() => {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async (data) => {
        window.sharePreview = data;
      },
    });
  });
  await label("Menú").click();
  await click("Compartir la app");
  await wait("Copiar enlace");
  await shot("compartir11");
  await click("Compartir enlace");
  assert.deepEqual(await p.evaluate(() => window.sharePreview), {
    title: "Mi saldo",
    url: publicLink,
  });
  await p.evaluate(() => {
    delete navigator.share;
  });
  const qr = await p.locator("canvas").evaluate((c) => ({
    width: c.width,
    src: c.toDataURL(),
    bytes: Array.from(
      c.getContext("2d").getImageData(0, 0, c.width, c.height).data,
    ),
  }));
  assert.equal(
    jsQR(new Uint8ClampedArray(qr.bytes), qr.width, qr.width).data,
    publicLink,
  );
  writeFileSync(
    ".qa/mi-saldo-qr.png",
    Buffer.from(qr.src.split(",")[1], "base64"),
  );
  assert.equal(
    await p.locator(".shareCard a").getAttribute("href"),
    publicLink,
  );
  await click("Inicio");
  await label("Ajustes").click();
  const download = p.waitForEvent("download");
  await click("Exportar JSON sin cifrar");
  const file = await (await download).path();
  const data = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(data.entries.length, 2);
  assert(!JSON.stringify(data).includes("Luna"));
  assert(data.entries.every((x) => x.kind === "Ajuste"));
  const first = p;
  p = await open();
  await p.goto(base);
  await click("Entrar sin configurar");
  await wait("Hola");
  await wait("$0");
  assert(!(await p.locator("main").innerText()).includes("Luna"));
  await p.close();
  p = await open();
  await p.goto(base);
  await click("Ya tengo un respaldo");
  await wait("Importar respaldo");
  const restored = p.waitForEvent("dialog", (d) =>
    d.message().includes("Respaldo importado"),
  );
  await p.locator("input[type=file]").setInputFiles(file);
  await restored;
  await click("Inicio");
  await wait("Hola");
  await wait("$100.000");
  await p.close();
  await first.close();
  console.log(
    "Bienvenida, saldos, tutorial, QR, separación y respaldo OK",
    base,
  );
  if (existsSync(".qa/v10/index.html") && !process.env.APP_URL) {
    p = await open();
    await p.route(base + "**", (route) =>
      route.fulfill({
        path:
          ".qa/v10/" +
          (route.request().url().slice(base.length) || "index.html"),
      }),
    );
    await p.goto(base);
    await wait("Hola, Benji");
    await click("Agregar");
    await click("Ingreso");
    await fill("Monto", "45000");
    await click("Guardar");
    await wait("$45.000");
    await click("Personalizar Inicio");
    await click("Atardecer");
    await click("Guardar diseño");
    await p.locator(".hero[data-scenery=Atardecer]").waitFor();
    await label("Ajustes").click();
    await click("Activar PIN");
    await fill("Nuevo PIN de 6 dígitos", "126759");
    await fill("Repetir PIN", "126759");
    await click("Guardar PIN");
    await wait("Desbloquear");
    await p.evaluate(async () => {
      for (const sw of await navigator.serviceWorker.getRegistrations())
        await sw.unregister();
    });
    await p.unrouteAll();
    await p.goto("about:blank");
    await p.goto(base);
    await fill("PIN de acceso", "126759");
    await click("Desbloquear");
    await wait("Hola, Benji");
    await wait("$45.000");
    await p.locator(".hero[data-scenery=Atardecer]").waitFor();
    await click("Novedades de Mi saldo");
    await wait("Personalizar mi nombre");
    await click("Inicio");
    await wait("Hola, Benji");
    await el("Novedades de Mi saldo").waitFor({ state: "detached" });
    console.log("Migración desde v10 con PIN, diseño, novedades y saldo OK");
  }
} finally {
  await browser.close();
}
