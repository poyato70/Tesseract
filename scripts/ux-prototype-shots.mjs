// Valida o protótipo docs/ux-ui/prototypes/workbench.html e gera evidências.
// Uso: node scripts/ux-prototype-shots.mjs  (não acessa nenhuma instância real)
import { chromium } from "playwright";
import { pathToFileURL, fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
import { writeFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const url = pathToFileURL(join(root, "docs/ux-ui/prototypes/workbench.html")).href;
const out = (n) => join(root, "docs/relatorios/evidencias/missao-25", n);
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(ok ? "PASS" : "FAIL", name, detail); };

const browser = await chromium.launch();
for (const theme of ["dark", "light"]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: theme, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.addInitScript(() => sessionStorage.setItem("splashShown", "1"));
  await page.goto(url + "#home");
  check(`${theme}: tema automático segue o SO`, (await page.getAttribute("html", "data-theme")) === theme);
  check(`${theme}: breadcrumb começa em Home`, (await page.textContent("#crumb")).trim().startsWith("Home"));
  await page.screenshot({ path: out(`01-home-${theme}.png`) });
  await page.goto(url + "#mapa");
  await page.click('.node[data-id="full"]');
  check(`${theme}: inspetor abre na seleção`, await page.isVisible("#inspector"));
  check(`${theme}: breadcrumb do mapa`, (await page.textContent("#crumb")).replace(/\s+/g, " ").includes("Home › Explorar › Mapa do ecossistema"));
  await page.screenshot({ path: out(`02-mapa-inspetor-${theme}.png`) });
  if (theme === "dark") {
    await page.click('[data-tab="tecnico"]');
    check("Técnico mascara segredo", (await page.textContent("#inspector")).includes("mascarado"));
    await page.click('[data-tab="resumo"]');
    await page.click("#inspector [data-ask]");
    const wc = await page.evaluate(() => window.__workspaceContext);
    check("WorkspaceContext v1 com seleção", wc.version === 1 && wc.selection?.id === "full");
    check("WorkspaceContext sem segredos", !/secret|token|password|bearer/i.test(JSON.stringify(wc)));
    await page.waitForTimeout(1400);
    await page.screenshot({ path: out("03-tess-contexto-dark.png") });
    await page.keyboard.press("Control+k");
    await page.fill("#palq", "azure");
    check("Ctrl+K encontra MCP", (await page.textContent("#pallist")).includes("azure-full"));
    await page.screenshot({ path: out("04-command-palette-dark.png") });
    await page.keyboard.press("Escape");
    await page.goto(url + "#trace");
    await page.click("#next"); await page.click("#next");
    check("Rastreamento avança etapas", (await page.getAttribute('[data-step="2"]', "aria-current")) === "step");
    check("Replay rotulado", (await page.textContent("main")).includes("REPLAY"));
    await page.screenshot({ path: out("05-rastreamento-dark.png") });
    await page.goto(url + "#about");
    await page.click("details summary");
    await page.screenshot({ path: out("06-about-dark.png") });
    await page.click("#egg");
    check("Easter egg 'Viemos em paz'", await page.isVisible("#egglayer"));
    await page.screenshot({ path: out("07-easter-egg-dark.png") });
    await page.keyboard.press("Escape");
    await page.click("#pin");
    await page.reload();
    check("Menu fixado persiste", await page.evaluate(() => document.getElementById("rail").classList.contains("expanded")));
    const axe = await new AxeBuilder({ page }).analyze();
    const serious = axe.violations.filter((v) => ["serious", "critical"].includes(v.impact));
    check("Axe sem violações sérias (About)", serious.length === 0, serious.map((v) => v.id).join(","));
  } else {
    await page.goto(url + "#home");
    const axe = await new AxeBuilder({ page }).analyze();
    const serious = axe.violations.filter((v) => ["serious", "critical"].includes(v.impact));
    check("Axe sem violações sérias (Home claro)", serious.length === 0, serious.map((v) => v.id).join(","));
  }
  await ctx.close();
}
// Splash: animada e com movimento reduzido (variante estática, não suprimida).
for (const rm of ["no-preference", "reduce"]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark", reducedMotion: rm });
  const page = await ctx.newPage();
  await page.goto(url + "#home");
  await page.waitForTimeout(350);
  check(`Splash visível (${rm})`, await page.isVisible("#splash"));
  await page.screenshot({ path: out(`08-splash-${rm}.png`) });
  await page.waitForTimeout(1600);
  check(`Splash some sozinha (${rm})`, !(await page.isVisible("#splash")));
  await ctx.close();
}
// Responsivo
{
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.addInitScript(() => sessionStorage.setItem("splashShown", "1"));
  await page.goto(url + "#mapa");
  await page.click('.node[data-id="adv"]');
  await page.screenshot({ path: out("09-mapa-1024-dark.png") });
  check("Inspetor sobrepõe em 1024 px", await page.isVisible("#inspector"));
  await ctx.close();
}
await browser.close();
writeFileSync(out("resultados.json"), JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} verificações aprovadas`);
process.exit(failed.length ? 1 : 0);
