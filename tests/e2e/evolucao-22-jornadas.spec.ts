/**
 * Jornadas da evolução 2.2: navegação por intenção, command palette, Explorer,
 * Alocação, Homologação, catálogo de capacidades, migração de tema e acessibilidade.
 * Executa contra uma instância já em execução (TESSERACT_E2E_URL) e a fixture de
 * governança por HTTP (TESSERACT_E2E_GOV_MCP). Dados sintéticos; nada externo.
 */
import { test, expect } from "./fixtures.js";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { readZip } from "../../src/capabilities/zip.js";
import { validatePackage } from "../../src/capabilities/package.js";

const base = process.env.TESSERACT_E2E_URL || "http://127.0.0.1:4317";
const govMcp = process.env.TESSERACT_E2E_GOV_MCP || "http://127.0.0.1:4530/mcp";

test.describe.configure({ mode: "serial" });

test("1 · navegação por intenção: aliases antigos, áreas Visual First e sem overflow horizontal", async ({ page }) => {
  await page.goto(base + "/finops/custos");
  await expect(page).toHaveURL(/\/investigacao\/custos$/);
  await page.goto(base + "/integracoes/catalogo");
  await expect(page).toHaveURL(/\/engenharia\/catalogo$/);
  for (const area of ["Mapa", "Discovery Board", "Conexões & Inspector", "FinOps Explorer", "Experimentos", "Capabilities", "Governança", "Conhecimento", "Configurações"])
    await expect(page.getByRole("button", { name: area, exact: true }).first()).toBeVisible();
  for (const path of ["/", "/discovery", "/workspace/centro-operacional", "/workspace/capacidades", "/investigacao/explorer", "/investigacao/alocacao", "/engenharia/homologacao", "/configuracoes/design-system"]) {
    await page.goto(base + path);
    await page.waitForTimeout(400);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(1);
  }
});

test("2 · command palette por teclado abre páginas e nunca executa tool", async ({ page }) => {
  await page.goto(base + "/");
  await expect(page.getByRole("region", { name: "Próximas ações" })).toBeVisible();
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("combobox", { name: /Buscar ou executar comando/ })).toBeFocused();
  await page.keyboard.type("simular aloca");
  await expect(page.getByRole("option", { name: /Simular alocação de custos/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/investigacao\/alocacao$/);
  await page.keyboard.press("Control+k");
  await page.keyboard.type("orçamentos");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/investigacao\/orcamentos$/);
});

test("3 · Explorer sintético: árvore, ausência ≠ zero, orçamentos não somados, investigação com evidência", async ({ page }) => {
  await page.goto(base + "/investigacao/explorer");
  await page.getByRole("tab", { name: "Demonstração sintética" }).click();
  await expect(page.getByText("Modo demonstração")).toBeVisible();
  await page.getByRole("button", { name: "Expandir sub-demo-aplicacoes (sintética)" }).click();
  await page.getByRole("button", { name: "Expandir rg-portal-demo" }).click();
  await page.getByRole("tree").getByRole("button", { name: "rg-portal-demo", exact: true }).click();
  await expect(page.getByText("Orçamentos de escopos diferentes não são somados.")).toBeVisible();
  await expect(page.getByText(/não são somados: cada um vale/)).toBeVisible();
  await page.getByRole("tree").getByRole("button", { name: /st-portal-logs/ }).click();
  await expect(page.getByText(/ausência não é zero/).first()).toBeVisible();
  await expect(page.getByText("Faltam tags")).toBeVisible();
  await page.getByRole("tree").getByRole("button", { name: "rg-portal-demo", exact: true }).click();
  await page.getByRole("tab", { name: "Investigação" }).click();
  const fresh = page.getByRole("button", { name: "Nova investigação" });
  if (await fresh.isVisible().catch(() => false)) await fresh.click();
  await page.getByLabel("Título").fill("Pico de custo no portal (E2E)");
  await page.getByRole("button", { name: /Abrir investigação/ }).click();
  await page.getByLabel("Tipo").selectOption("hypothesis");
  await page.getByLabel("Descrição").fill("Mudança de SKU causou o aumento");
  await page.getByRole("button", { name: "Registrar" }).click();
  await expect(page.getByRole("button", { name: "Confirmar com as evidências" })).toBeDisabled();
  await page.getByLabel("Tipo").selectOption("evidence");
  await page.getByLabel("Descrição").fill("Activity log mostra alteração de SKU");
  await page.getByRole("button", { name: "Registrar" }).click();
  await page.getByRole("button", { name: "Confirmar com as evidências" }).click();
  await expect(page.getByText("Hipótese confirmada")).toBeVisible();
});

test("4 · Alocação: exemplo sintético, conservação, comparação, decisão local e exportação", async ({ page }) => {
  await page.goto(base + "/investigacao/alocacao");
  await page.getByRole("button", { name: "Usar exemplo sintético" }).click();
  await expect(page.getByText("7 linhas carregadas")).toBeVisible();
  await page.getByRole("button", { name: /Calcular alocação/ }).click();
  await expect(page.getByText("Conservado").first()).toBeVisible();
  await expect(page.getByText(/não tem entrada para application="app-desconhecida"/).first()).toBeVisible();
  await page.getByRole("button", { name: /Comparar atual × proposto/ }).click();
  await expect(page.getByRole("cell", { name: "-20.00" })).toBeVisible();
  await page.getByLabel("Responsável").fill("analista e2e");
  await page.getByLabel("Justificativa").fill("Driver de tráfego é mais justo (sintético).");
  await page.getByRole("button", { name: "Aceitar recomendação (local)" }).click();
  await expect(page.getByText(/Decisão local registrada/)).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /Exportar artefato/ }).click();
  const file = await (await download).path();
  const artifact = JSON.parse(readFileSync(file!, "utf8"));
  expect(artifact.kind).toBe("tesseract.allocation-simulation");
  expect(artifact.decision.kind).toBe("accept");
  expect(artifact.result.current.totals.every((t: any) => t.conserved)).toBe(true);
});

test("5 · Homologação: descobrir 3, selecionar 2, testar, aceitar e exportar pacote válido", async ({ page }) => {
  await page.goto(base + "/");
  const created = await page.evaluate(async (endpoint) => {
    const b = await (await fetch("/api/bootstrap")).json();
    const r = await fetch("/api/mcp-connections", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": b.csrf },
      body: JSON.stringify({ name: "Fixture governança (E2E)", preset: "custom", transport: "http", endpoint, authMode: "none", allowPrivateNetwork: true, resourceContext: {}, approvedTools: [] }),
    });
    return r.json();
  }, govMcp);
  await page.goto(`${base}/engenharia/integracoes/${created.id}/testar`);
  await page.getByRole("button", { name: /Conectar e listar tools/ }).click();
  for (const n of ["fixture_list_costs", "fixture_get_budget"]) await page.locator(`.tt-tools label:has-text("${n}") input[type=checkbox]`).first().check();
  await page.getByRole("button", { name: "Salvar aprovações" }).click();
  await page.waitForTimeout(800);
  await page.goto(base + "/engenharia/homologacao");
  await page.getByRole("button", { name: /Novo candidato/ }).last().click();
  await expect(page.getByLabel("Selecionar fixture_delete_tag")).toBeDisabled();
  await page.getByLabel("Selecionar fixture_list_costs").check();
  await page.getByLabel("Selecionar fixture_get_budget").check();
  await page.getByRole("button", { name: "Criar candidato" }).click();
  await expect(page.getByText("Em avaliação").first()).toBeVisible();
  const boxes = page.getByLabel(/Argumentos \(JSON\)/);
  await boxes.nth(0).fill('{"period":"2026-11"}');
  await boxes.nth(1).fill('{"budgetId":"b1"}');
  // ordem das tools no candidato segue a seleção
  const buttons = page.getByRole("button", { name: /Executar teste de leitura/ });
  const labels = await page.locator(".cap-item h4 span").allTextContents();
  const args = labels.map((l) => (l.includes("budget") ? '{"budgetId":"b1"}' : '{"period":"2026-11"}'));
  for (let i = 0; i < 2; i++) {
    await boxes.nth(i).fill(args[i]);
    await buttons.nth(i).click();
    await expect(page.getByText("Último teste aprovado").nth(i)).toBeVisible();
  }
  await page.getByLabel("Responsável").fill("analista e2e");
  await page.getByLabel("Justificativa").fill("Leituras de custo e orçamento atendem o caso (fixture).");
  await page.getByRole("button", { name: "Aceitar localmente" }).click();
  await expect(page.getByText("Candidata local").first()).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /Exportar pacote/ }).click();
  const zip = readZip(readFileSync((await (await download).path())!));
  const report = validatePackage(zip);
  expect(report.ok, JSON.stringify(report.findings)).toBe(true);
  const manifest = JSON.parse(zip.get("manifest.json")!);
  expect(manifest.tools.map((t: any) => t.sourceName).sort()).toEqual(["fixture_get_budget", "fixture_list_costs"]);
  expect([...zip.values()].join("")).not.toContain("GOV_FIXTURE_SYNTHETIC");
  await expect(page.getByText("Exportada").first()).toBeVisible();
});

test("6 · Catálogo de capacidades: origem visível e escala sintética paginada", async ({ page }) => {
  await page.goto(base + "/workspace/capacidades");
  await expect(page.getByRole("heading", { name: "Simular alocação de custos" })).toBeVisible();
  await expect(page.getByText(/Origem: Integração · Fixture governança/).first()).toBeVisible();
  await page.getByRole("button", { name: "Testar com escala sintética" }).click();
  await expect(page.getByText(/de 509 capacidades · mostrando 50/)).toBeVisible();
  await page.getByLabel("Buscar", { exact: true }).fill("forecast");
  await expect(page.getByText(/de 509 capacidades/)).toBeVisible();
});

test("7 · migração de tema: preferência Índigo/Grafite antiga é removida", async ({ page }) => {
  await page.goto(base + "/");
  await page.evaluate(() => localStorage.setItem("tesseract-palette", "indigo"));
  await page.reload();
  await expect(page.getByRole("region", { name: "Próximas ações" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("tesseract-palette"))).toBeNull();
  await expect(page.locator("html")).not.toHaveAttribute("data-palette", /.+/);
  await expect(page.locator(".tb-palette")).toHaveCount(0);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe("rgb(243, 240, 234)"); // marfim (ADR-007)
});

test("8 · acessibilidade (axe, WCAG 2.2 AA): sem violações críticas ou sérias nas páginas novas", async ({ page }) => {
  const results: Record<string, string[]> = {};
  for (const path of ["/", "/discovery", "/workspace/centro-operacional", "/workspace/capacidades", "/investigacao/explorer", "/investigacao/alocacao", "/engenharia/homologacao", "/configuracoes/ia", "/configuracoes/design-system"]) {
    await page.goto(base + path);
    await page.waitForTimeout(2200); // abertura já foi vista nesta sessão; aguarda dados
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    results[path] = r.violations.filter((v) => v.impact === "critical" || v.impact === "serious").map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`);
  }
  expect(results).toEqual(Object.fromEntries(Object.keys(results).map((k) => [k, []])));
});
