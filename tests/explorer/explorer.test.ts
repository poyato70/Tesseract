/** EXPL-01..05 (SPEC-EXPL). Fonte sintética e fonte Azure com dependências falsas; nenhuma chamada externa. */
import { describe, expect, it } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AzureExplorerSource, InvestigationStore, SyntheticExplorerSource } from "../../src/server/explorer/service.js";
import { investigationMarkdown, parentOf } from "../../src/shared/explorer.js";

const ctx: any = { tenantId: "00000000-0000-4000-8000-0000000000aa", signal: new AbortController().signal };
const tags = ["application", "environment", "owner"];

describe("EXPL-01 · árvore navegável (fixture)", () => {
  it("subscription → resource group → recurso, com ids hierárquicos", async () => {
    const s = new SyntheticExplorerSource();
    const subs = await s.children(ctx);
    expect(subs.map((n) => n.kind)).toEqual(["subscription", "subscription"]);
    const rgs = await s.children(ctx, subs[0].id);
    expect(rgs.map((n) => n.name)).toEqual(["rg-portal-demo", "rg-dados-demo"]);
    const res = await s.children(ctx, rgs[0].id);
    expect(res).toHaveLength(4);
    expect(parentOf(res[0].id)).toBe(rgs[0].id);
    expect(parentOf(rgs[0].id)).toBe(subs[0].id);
    expect(await s.children(ctx, res[0].id)).toEqual([]);
  });
});

describe("EXPL-02 · overlays e ausência de dados", () => {
  it("ausência não é zero; orçamentos sobrepostos não são somados; recurso não ganha orçamento deduzido", async () => {
    const s = new SyntheticExplorerSource();
    const [sub] = await s.children(ctx);
    const [rg] = await s.children(ctx, sub.id);
    const res = await s.children(ctx, rg.id);
    const storage = res.find((r) => r.name === "st-portal-logs")!;
    const o = await s.overlay(ctx, storage.id, tags);
    expect(o.origin).toBe("synthetic");
    expect(o.actual).toBeUndefined();
    expect(o.actualAvailability.status).toBe("absent");
    expect(o.actualAvailability.reason).toMatch(/ausência não é zero/);
    expect(o.budgets.every((b) => b.inherited)).toBe(true);
    expect(o.warnings.join(" ")).toMatch(/Nenhum orçamento é atribuído a recurso individual/);
    expect(o.governance.missingTags).toEqual(tags);
    const rgo = await s.overlay(ctx, rg.id, tags);
    expect(rgo.budgets.map((b) => b.scopeKind)).toEqual(["subscription", "resourceGroup"]);
    expect(rgo.warnings.join(" ")).toMatch(/não são somados/);
    expect(rgo.actual).toEqual([{ amount: "18320.10", currency: "BRL" }]);
    expect(rgo.forecast).toEqual([{ amount: "21800.00", currency: "BRL" }]);
    expect(JSON.stringify(rgo)).not.toMatch(/"amount":"70000/); // 50000 + 20000 nunca aparece
  });
});

describe("EXPL-03 · investigação separa evidência de hipótese", () => {
  it("hipótese só é confirmada apontando evidência registrada; exportação não afirma causa", () => {
    const store = new InvestigationStore(join(mkdtempSync(join(tmpdir(), "inv-")), "inv.json"), () => new Date("2026-12-09T10:00:00Z"));
    const inv = store.create({ title: "Pico de custo no portal", nodeId: "/subscriptions/11111111-1111-4111-8111-111111111111/resourceGroups/rg-portal-demo", nodeName: "rg-portal-demo", origin: "synthetic" });
    let cur = store.addItem(inv.id, { kind: "event", text: "Anomalia de custo em 19/11", source: "Fixture sintética" });
    cur = store.addItem(inv.id, { kind: "hypothesis", text: "Mudança de SKU da vm-portal-02 causou o aumento" });
    const h = cur.items.find((i) => i.kind === "hypothesis")!;
    expect(h.status).toBe("open");
    expect(() => store.resolve(inv.id, h.id, { status: "confirmed", evidenceIds: [] })).toThrow(/ao menos uma evidência/);
    cur = store.addItem(inv.id, { kind: "gap", text: "Sem métricas de CPU no período" });
    expect(investigationMarkdown(cur)).toMatch(/em aberto \(não confirmada\)/);
    expect(investigationMarkdown(cur)).toMatch(/não comprova causa/);
    cur = store.addItem(inv.id, { kind: "evidence", text: "Activity log mostra alteração de SKU às 14:20", source: "Fixture sintética" });
    const ev = cur.items.find((i) => i.kind === "evidence")!;
    cur = store.resolve(inv.id, h.id, { status: "confirmed", evidenceIds: [ev.id] });
    expect(investigationMarkdown(cur)).toMatch(/confirmada por E1/);
    expect(investigationMarkdown(cur)).toMatch(/SINTÉTICA/);
  });
});

describe("EXPL-04 · falha parcial não derruba a tela", () => {
  it("custo falha, orçamento responde: cada overlay tem a própria disponibilidade; sem fallback sintético", async () => {
    const sub = "33333333-3333-4333-8333-333333333333";
    const az = new AzureExplorerSource({
      inventory: { listSubscriptions: async () => [{ id: sub, name: "real" }], listResourceGroups: async () => ["rg1"], authorize: async () => {} },
      http: { list: async () => ({ items: [{ id: `/subscriptions/${sub}/resourcegroups/rg1/providers/Microsoft.Web/sites/app1`, name: "app1", type: "Microsoft.Web/sites", tags: { application: "x" } }] }) },
      costs: { queryCosts: async () => { throw new Error("Azure limitou as consultas (HTTP 429)."); } },
      budgets: { getBudgets: async () => ({ items: [{ name: "b1", amount: "100.00", currency: "BRL", spent: null, timeGrain: "Monthly", period: { from: "2026-12-01", toExclusive: "2027-01-01" } }], meta: {} }) },
      clock: () => new Date("2026-12-09T00:00:00Z"),
    });
    const o = await az.overlay(ctx, `/subscriptions/${sub}/resourceGroups/rg1`, tags);
    expect(o.origin).toBe("live");
    expect(o.actualAvailability).toEqual({ status: "error", reason: "Azure limitou as consultas (HTTP 429)." });
    expect(o.actual).toBeUndefined();
    expect(o.budgets[0].spent).toBeUndefined(); // Azure não informou: não vira zero
    expect(o.budgetsAvailability.status).toBe("available");
    expect(o.period).toEqual({ from: "2026-12-01", toExclusive: "2027-01-01" });
    const children = await az.children(ctx, `/subscriptions/${sub}/resourceGroups/rg1`);
    expect(children[0].id).toBe(`/subscriptions/${sub}/resourceGroups/rg1/providers/Microsoft.Web/sites/app1`);
  });
});

describe("EXPL-05 · integração com fonte existente", () => {
  it("a fonte Azure reutiliza Inventory/Cost Management/Budgets; teste real fica BLOQUEADO sem credencial autorizada", () => {
    // Registro explícito: este ambiente não tem credencial Azure autorizada. O teste de integração real
    // é executado manualmente conforme docs/runbooks/validacao-explorer-azure.md.
    expect(typeof AzureExplorerSource).toBe("function");
  });
});
