/** UX-03/UX-15/UX-18: catálogo de capacidades e medição em escala sintética. */
import { describe, expect, it } from "vitest";
import { performance } from "node:perf_hooks";
import { buildCatalog, filterCatalog, scaleFixture } from "../../src/shared/capability-catalog.js";

describe("catálogo de capacidades", () => {
  it("diferencia descoberta de autorizada e bloqueia escrita", () => {
    const items = buildCatalog({
      authenticated: false,
      integrations: [{ id: "i1", name: "Azure Advisor", preset: "azure", approvedTools: [{ name: "advisor_recommendation_list" }] }],
      snapshots: [{ connectionId: "i1", tools: [
        { name: "advisor_recommendation_list", operation: "read", contract: {}, contractDigest: "sha256:" + "a".repeat(64) },
        { name: "advisor_metadata_list", operation: "read", contract: {}, contractDigest: "sha256:" + "b".repeat(64) },
        { name: "advisor_recommendation_update", operation: "write", contract: {}, contractDigest: "sha256:" + "c".repeat(64) },
      ] }],
      candidates: [{ connectionId: "i1", state: "candidata", tools: [{ sourceName: "advisor_recommendation_list" }] }],
    });
    const by = (t: string) => items.find((i) => i.tool === t)!;
    expect(by("advisor_recommendation_list")).toMatchObject({ availability: "authorized", validation: "candidate", action: { label: "Testar" } });
    expect(by("advisor_metadata_list")).toMatchObject({ availability: "discovered", action: { label: "Revisar e aprovar leitura" } });
    expect(by("advisor_recommendation_update")).toMatchObject({ availability: "blocked", risk: "write" });
    expect(items.find((i) => i.id === "native.costs")!.availability).toBe("needs-login");
    expect(items.find((i) => i.id === "native.allocation")!.availability).toBe("available");
    // a origem é sempre visível
    expect(items.every((i) => i.source.length > 0)).toBe(true);
  });

  it("escala: 100 integrações, 500 tools e 50 agentes — construir e filtrar com tempo medido", () => {
    const fx = scaleFixture();
    expect(fx.integrations).toHaveLength(100);
    expect(fx.snapshots.reduce((n, s) => n + s.tools.length, 0)).toBe(500);
    expect(fx.agents).toHaveLength(50);
    const t0 = performance.now();
    const items = buildCatalog(fx);
    const t1 = performance.now();
    let hits = 0;
    for (const q of ["costs", "forecast budgets", "pricing 4", "inexistente"]) hits += filterCatalog(items, { q }).length;
    const filtered = filterCatalog(items, { risk: "read", availability: "authorized" });
    const t2 = performance.now();
    expect(items.length).toBe(500 + 9);
    expect(filtered.every((i) => i.risk === "read" && i.availability === "authorized")).toBe(true);
    expect(hits).toBeGreaterThan(0);
    // Registro de medição (ambiente: runner do teste). Sem afirmação de desempenho além do medido.
    console.log(`[UX-15] buildCatalog(509 itens)=${(t1 - t0).toFixed(1)}ms; 5 filtros=${(t2 - t1).toFixed(1)}ms`);
    expect(t2 - t0).toBeLessThan(500);
  });
});
