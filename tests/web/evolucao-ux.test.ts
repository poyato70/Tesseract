/**
 * Funções puras da evolução 2.2: tokens (ADR-004), contraste medido, command palette
 * (navega, nunca executa), próximas ações, migração de paleta, abertura e
 * classificação de erros (UX-09). Rastreabilidade em docs/specs/README.md.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildTokens, cssTokens, JSON_FILE, render } from "../../scripts/ds-tokens.js";
import { measure } from "../../scripts/ds-contrast.js";
import { commandResults } from "../../src/web/shell/commands.js";
import { nextActions } from "../../src/web/shell/NextActions.js";
import { migrateLegacyPalette, LEGACY_PALETTE_KEY } from "../../src/web/shell/palette.js";
import { shouldShowOpening } from "../../src/web/ds/Opening.js";
import { classifyError } from "../../src/web/ds/index.js";
import { areas, modules, formatPath, parsePath, pages } from "../../src/web/shell/routes.js";
import { menu } from "../../src/web/shell/Sidebar.js";

const mem = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => (m.has(k) ? m.get(k)! : null), setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m } as any;
};

describe("UX-13 design tokens", () => {
  it("tokens.json versionado é exatamente o gerado de tokens.css (sem divergência)", () => {
    expect(readFileSync(JSON_FILE, "utf8")).toBe(render());
  });
  it("superfície única marfim #F3F0EA (ADR-007) e nenhum token órfão de grupo", () => {
    const t = cssTokens();
    expect(t["ds-surface"]).toBe("#f3f0ea");
    expect(t["ds-mint"]).toBe("#bfead4");
    const doc = buildTokens(t);
    const count = Object.values(doc).filter((g) => typeof g === "object").reduce((n, g: any) => n + Object.keys(g).length, 0);
    expect(count).toBe(Object.keys(t).length);
  });
  it("UX-05/UX-13 todos os pares texto × fundo medidos atendem WCAG 2.2 AA", () => {
    const fails = measure().filter((r) => !r.ok);
    expect(fails).toEqual([]);
  });
});

describe("UX-17 command palette", () => {
  it("agrupa ações, integrações e páginas; ignora acentos", () => {
    const r = commandResults("simular alocacao", []);
    expect(r[0]).toMatchObject({ group: "Ações", target: { page: "allocation" } });
  });
  it("'testar tools' de uma integração só abre a aba de teste (nunca executa)", () => {
    const r = commandResults("testar fixture", [{ id: "abc", name: "Fixture X" }]);
    const t = r.find((c) => /Testar tools/.test(c.label))!;
    expect(t.target).toEqual({ integration: "abc", tab: "testar" });
    for (const c of commandResults("", [{ id: "abc", name: "Fixture X" }], 100)) expect(Object.keys(c.target).every((k) => ["page", "integration", "tab"].includes(k))).toBe(true);
  });
  it("respeita o limite", () => {
    expect(commandResults("", [], 3).length).toBeLessThanOrEqual(3);
  });
});

describe("UX-08 / missão 24 rotas por intenção", () => {
  it("cada página tem área Visual First e caminho canônico que volta para ela", () => {
    for (const [id, p] of Object.entries(pages)) {
      expect(areas).toContain(p.section);
      expect(parsePath(p.path).page, p.path).toBe(id);
    }
  });
  it("os caminhos da 2.2 continuam canônicos (só o agrupamento mudou)", () => {
    for (const path of ["/", "/workspace/capacidades", "/engenharia/integracoes", "/engenharia/catalogo", "/engenharia/homologacao", "/engenharia/laboratorio-apis", "/engenharia/agentes", "/engenharia/avaliacao-agentes", "/investigacao/explorer", "/investigacao/alocacao", "/investigacao/custos", "/investigacao/investigacoes", "/conhecimento/artefatos", "/configuracoes/credenciais", "/configuracoes/diagnostico", "/configuracoes/observabilidade", "/configuracoes/ia", "/configuracoes/design-system"])
      expect(formatPath(parsePath(path))).toBe(path);
    expect(parsePath("/discovery").page).toBe("discovery-board");
    expect(parsePath("/workspace/centro-operacional").page).toBe("overview");
  });
  it("todo item do menu aponta para uma página existente e toda página navegável está no menu", () => {
    const inMenu = new Set(menu.flatMap((g) => (g.items ? g.items.filter((i) => !i.heading).map((i) => i.id) : [g.id])));
    for (const id of inMenu) expect(pages[id], id).toBeDefined();
    for (const id of Object.keys(pages)) if (!["integration-new", "help"].includes(id)) expect(inMenu.has(id), id).toBe(true);
    expect(menu.map((g) => g.label)).toEqual(modules);
  });
  it("aliases antigos resolvem para as páginas novas", () => {
    expect(parsePath("/finops/custos").page).toBe("costs");
    expect(parsePath("/integracoes").page).toBe("integrations");
    const id = "8a0c15d5-4d6e-483a-8691-a222836d12e0";
    expect(parsePath(`/integracoes/${id}/testar`)).toMatchObject({ page: "integration", connectionId: id, tab: "testar" });
    expect(formatPath({ page: "integration", connectionId: id } as any)).toBe(`/engenharia/integracoes/${id}`);
    expect(parsePath("/rota-inexistente").page).toBe("start");
    expect(parsePath("/mapa").page).toBe("home");
  });
});

describe("UX-04 próximas ações", () => {
  it("guia do zero ao candidato sem pular etapas", () => {
    expect(nextActions({ authenticated: false, integrations: 0, snapshots: 0, candidates: [] })[0].id).toBe("add");
    expect(nextActions({ authenticated: false, integrations: 1, snapshots: 0, candidates: [] })[0].id).toBe("discover");
    expect(nextActions({ authenticated: true, integrations: 1, snapshots: 1, candidates: [] }).map((a) => a.id)).not.toContain("add");
  });
});

describe("UX-13 migração de paleta e abertura", () => {
  it("remove a preferência Índigo/Grafite antiga e o atributo do documento", () => {
    const store = mem({ [LEGACY_PALETTE_KEY]: "indigo", other: "x" });
    const doc = { documentElement: { dataset: { palette: "indigo" } as Record<string, string> } } as any;
    expect(migrateLegacyPalette(doc, store)).toBe(true);
    expect(store.getItem(LEGACY_PALETTE_KEY)).toBeNull();
    expect(store.getItem("other")).toBe("x");
    expect(doc.documentElement.dataset.palette).toBeUndefined();
    expect(migrateLegacyPalette(doc, store)).toBe(false);
  });
  it("abertura aparece uma vez por sessão, também com movimento reduzido", () => {
    const s = mem();
    // Movimento reduzido não suprime mais a abertura: vira variante estática (SPEC-UX §10).
    expect(shouldShowOpening(s, true)).toBe(true);
    expect(shouldShowOpening(s, false)).toBe(false);
  });
});

describe("UX-09 recuperação de erros", () => {
  it.each([
    [{ status: 429 }, "throttled"],
    [{ code: "unauthenticated", status: 401 }, "expired-session"],
    [{ message: "AADSTS7000215 invalid client secret" }, "invalid-credential"],
    [{ message: "The operation was aborted due to timeout" }, "timeout"],
    [{ message: "fetch failed ECONNREFUSED" }, "disconnected"],
    [{ status: 403, message: "Tool não aprovada" }, "tool-not-approved"],
    [{ status: 403 }, "forbidden"],
    [{ status: 400 }, "invalid-input"],
    [{}, "unknown"],
  ])("%j → %s", (e, k) => expect(classifyError(e as any)).toBe(k));
});
