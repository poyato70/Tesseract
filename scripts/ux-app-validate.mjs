// Validação F1/F2/F5/F6 contra o servidor de teste isolado (nunca a instância real).
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { writeFileSync } from "node:fs";
const base = `http://127.0.0.1:${process.env.PORT || 4399}`;
const out = "docs/relatorios/evidencias/missao-25/app/";
const res = [];
const ck = (n, ok, d = "") => { res.push({ n, ok, d }); console.log(ok ? "PASS" : "FAIL", n, d); };
const b = await chromium.launch();
for (const scheme of ["light", "dark"]) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: scheme, reducedMotion: "reduce" });
  const p = await c.newPage();
  await p.addInitScript(() => sessionStorage.setItem("tesseract-opening", "1"));
  await p.goto(base + "/", { waitUntil: "networkidle" });
  ck(`${scheme}: Automático segue o SO`, (await p.getAttribute("html", "data-appearance")) === scheme);
  ck(`${scheme}: breadcrumb começa em Home`, (await p.locator(".tb-crumbs").innerText()).trim().startsWith("Home"));
  await p.goto(base + "/configuracoes/sobre", { waitUntil: "networkidle" });
  await p.locator(".about-page details").first().locator("summary").click();
  const node = (await p.locator(".about-page").innerText()).match(/v\d+\.\d+\.\d+/)?.[0];
  ck(`${scheme}: About mostra Node efetivo`, !!node, node);
  await p.screenshot({ path: `${out}depois/sobre-${scheme}.png`, fullPage: true });
  const axe = await new AxeBuilder({ page: p }).include(".about-page").analyze();
  const bad = axe.violations.filter((v) => ["serious", "critical"].includes(v.impact));
  ck(`${scheme}: About sem violações axe sérias`, bad.length === 0, bad.map((v) => v.id).join(","));
  await p.getByRole("button", { name: "Viemos em paz" }).first().click();
  ck(`${scheme}: easter egg pelo About`, await p.locator(".opening-overlay, .opening-loading").first().isVisible({ timeout: 5000 }).catch(() => false));
  await p.keyboard.press("Escape");
  await p.goto(base + "/engenharia/integracoes", { waitUntil: "networkidle" });
  await p.locator(".lx-footer").getByRole("button", { name: "Viemos em paz" }).click();
  ck(`${scheme}: easter egg no rodapé`, await p.locator(".opening-overlay, .opening-loading").first().isVisible({ timeout: 5000 }).catch(() => false));
  await c.close();
}
// Persistência da escolha manual
{
  const c = await b.newContext({ colorScheme: "light" });
  const p = await c.newPage();
  await p.addInitScript(() => sessionStorage.setItem("tesseract-opening", "1"));
  await p.goto(base + "/", { waitUntil: "networkidle" });
  await p.selectOption(".tb-theme", "dark");
  await p.reload({ waitUntil: "networkidle" });
  ck("Escolha Noturno persiste após recarregar", (await p.getAttribute("html", "data-appearance")) === "dark");
  await c.close();
}
// Splash: animada e estática
for (const rm of ["no-preference", "reduce"]) {
  const c = await b.newContext({ colorScheme: "dark", reducedMotion: rm, viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  await p.goto(base + "/");
  const vis = await p.locator('[data-testid="opening"]').waitFor({ state: "visible", timeout: 10000 }).then(() => true, () => false);
  ck(`Splash aparece (${rm})`, vis);
  if (vis) await p.screenshot({ path: `${out}depois/splash-${rm}.png` });
  await p.waitForTimeout(2200);
  ck(`Splash some sozinha (${rm})`, !(await p.locator('[data-testid="opening"]').isVisible()));
  await c.close();
}
await b.close();
writeFileSync(out + "depois/resultados.json", JSON.stringify(res, null, 2));
const f = res.filter((r) => !r.ok).length;
console.log(`${res.length - f}/${res.length} aprovadas`);
process.exit(f ? 1 : 0);
