import { mkdirSync } from "node:fs";
mkdirSync(".qa", { recursive: true });
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    locale: "es-CL",
  });
  p.setDefaultTimeout(5000);
  p.on("pageerror", console.error);
  p.on("dialog", async (d) => {
    console.log(d.message());
    await d.accept();
  });
  await p.goto("http://127.0.0.1:4175/app-financiera/");
  const click = (s) => p.getByText(s, { exact: true }).first().click();
  await click("Entrar sin configurar");
  await p.getByText("Hola", { exact: true }).waitFor();
  await p.screenshot({ path: ".qa/home.png" });
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await p.context().setOffline(true);
  await p.reload();
  await click("Agregar");
  await click("Ingreso");
  await p.getByLabel("Monto", { exact: true }).fill("200000");
  await click("Guardar");
  await click("Traspasar");
  await p.getByLabel("Monto", { exact: true }).fill("50000");
  await click("Guardar");
  await p.getByText("$150.000", { exact: true }).waitFor();
  await p.screenshot({ path: ".qa/full.png" });
  await p.getByLabel("Ajustes").click();
  const download = p.waitForEvent("download");
  await click("Exportar JSON sin cifrar");
  const file = await (await download).path();
  await click("Historial");
  await p.locator(".entry").first().click();
  await click("Borrar movimiento");
  await p.locator(".entry").nth(1).waitFor({ state: "detached" });
  await click("Inicio");
  await p.getByLabel("Ajustes").click();
  await p.locator("[type=file]").setInputFiles(file);
  await p.waitForTimeout(500);
  await click("Inicio");
  await p.getByText("$150.000", { exact: true }).waitFor();
  await click("Historial");
  await p.locator(".entry").first().click();
  await p.getByLabel("Monto", { exact: true }).fill("30000");
  await click("Guardar");
  await click("Inicio");
  await p.getByText("$170.000", { exact: true }).waitFor();
  await click("Ajustar saldo");
  await click("Restar");
  await p.getByLabel("Monto", { exact: true }).fill("10000");
  await click("Guardar");
  await p.getByText("$160.000", { exact: true }).waitFor();
  await p.getByLabel("Ajustes").click();
  await p.getByLabel("Nuevo lugar").fill("Prueba");
  await p.getByLabel("Guardar lugar").click();
  await click("Prueba");
  await p.locator("[type=file]").setInputFiles({
    name: "error.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await p.waitForTimeout(300);
  await click("Inicio");
  await p.getByText("$160.000", { exact: true }).waitFor();
  console.log("OK");
} finally {
  await browser.close();
}
