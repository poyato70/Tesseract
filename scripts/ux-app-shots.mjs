// Screenshots da aplicação rodando no servidor de teste isolado (scripts/playwright-server.ts).
// Uso: PORT=4399 node scripts/ux-app-shots.mjs <rotulo>   — nunca aponte para a instância real.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
const base = `http://127.0.0.1:${process.env.PORT || 4399}`;
const label = process.argv[2] || "atual";
const dir = join("docs/relatorios/evidencias/missao-25/app", label);
mkdirSync(dir, { recursive: true });
const routes = [["home", "/"], ["mapa", "/mapa"], ["integracoes", "/engenharia/integracoes"], ["explorer", "/investigacao/explorer"], ["ia", "/configuracoes/ia"], ["sobre", "/configuracoes/sobre"]];
const b = await chromium.launch();
for (const scheme of (process.env.SCHEMES || "light,dark").split(",")) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: scheme, reducedMotion: "reduce" });
  const p = await ctx.newPage();
  for (const [name, path] of routes) {
    const r = await p.goto(base + path, { waitUntil: "networkidle" }).catch((e) => null);
    await p.waitForTimeout(400);
    await p.screenshot({ path: join(dir, `${name}-${scheme}.png`) });
    console.log(label, scheme, name, r?.status());
  }
  await ctx.close();
}
await b.close();
