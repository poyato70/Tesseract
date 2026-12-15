import { describe, expect, it } from "vitest";
import { buildTraces, traceExport, zoneOf } from "../../src/web/trace/activity.js";
import { modeFocus, type MapEdge, type MapNode } from "../../src/web/visual/ecosystem-model.js";

const ev = (o: any) => ({ time: "2026-12-14T10:00:00.000Z", source: "MCP", operation: "tools/call", status: "ok", detail: "", ...o });

describe("Investigação de atividades", () => {
  it("classifica zonas de confiança", () => {
    expect(zoneOf("MCP")).toBe("mcp");
    expect(zoneOf("Login Microsoft")).toBe("identidade");
    expect(zoneOf("Azure Resource Manager")).toBe("microsoft");
    expect(zoneOf("Copilot")).toBe("ia");
    expect(zoneOf("Fixture sintética")).toBe("sintetico");
    expect(zoneOf("Aplicação local")).toBe("local");
  });
  it("correlaciona por requestId, conta retentativas e marca falha final", () => {
    const t = buildTraces([
      ev({ requestId: "r1", attempt: 1, status: "timeout" }),
      ev({ requestId: "r1", attempt: 2, time: "2026-12-14T10:00:01.500Z", source: "Azure Resource Manager", status: "erro 503" }),
      ev({ source: "Aplicação local", time: "2026-12-14T09:00:00.000Z" }),
    ]);
    expect(t).toHaveLength(2);
    expect(t[0]).toMatchObject({ id: "r1", identified: true, retries: 1, failed: true, durationMs: 1500 });
    expect(t[0].zones).toEqual(["mcp", "microsoft"]);
    expect(t[1].identified).toBe(false);
  });
  it("exportação não inventa custo nem tokens", () => {
    const x = traceExport(buildTraces([ev({ requestId: "r2" })])[0]);
    expect(x.custo).toBe("não disponível");
    expect(x.tokens).toBe("não disponível");
  });
});

describe("Modos do Mapa", () => {
  const n = (id: string, health = "ok", facts: any[] = []) => ({ id, kind: "mcp", label: id, health, healthLabel: "", facts }) as unknown as MapNode;
  const nodes = [n("a"), n("b"), n("c", "error"), n("d")];
  const edges = [{ id: "1", from: "a", to: "b" }, { id: "2", from: "b", to: "c", live: "run" }] as MapEdge[];
  it("impacto segue dependências a jusante", () => {
    expect([...modeFocus("impacto", nodes, edges, "a").ids!]).toEqual(["a", "b", "c"]);
    expect(modeFocus("impacto", nodes, edges).note).toBeTruthy();
  });
  it("rastreamento destaca chamadas vivas e alertas", () => {
    expect([...modeFocus("rastreamento", nodes, edges).ids!].sort()).toEqual(["b", "c"]);
  });
  it("FinOps overlay sem custo real explica em vez de inventar", () => {
    const r = modeFocus("finops", nodes, edges);
    expect(r.ids!.size).toBe(0);
    expect(r.note).toMatch(/Sem dados de custo/);
  });
});

import { describeEvent } from "../../src/web/trace/activity.js";
import { isLocalSource, LOCAL_SOURCE } from "../../src/shared/diagnostic-source.js";
describe("Mensagens legíveis", () => {
  it("traduz rotas internas e mantém o técnico à parte", () => {
    const v = describeEvent({ source: LOCAL_SOURCE, operation: "GET /api/mcp-connections", status: "200" });
    expect(v).toMatchObject({ title: "Leitura de integrações", outcome: "concluída", tone: "ok", routine: true, technical: "GET /api/mcp-connections · 200" });
    expect(describeEvent({ source: LOCAL_SOURCE, operation: "POST /api/costs/query", status: "403" })).toMatchObject({ title: "Ação em custos", outcome: "sem permissão", tone: "warn", routine: false });
    expect(describeEvent({ source: "MCP", operation: "tools/call", status: "timeout" }).tone).toBe("error");
  });
  it("aceita o nome antigo da origem local", () => {
    expect(isLocalSource("Aplicação local")).toBe(true);
    expect(zoneOf(LOCAL_SOURCE)).toBe("local");
  });
});
describe("Eventos MCP legíveis", () => {
  it("descoberta e chamada de ferramenta", () => {
    expect(describeEvent({ source: "MCP", operation: "Fixture / tools/list", status: "conectado" }).title).toBe("Descoberta de ferramentas · Fixture");
    expect(describeEvent({ source: "MCP", operation: "Advisor / tools/call list_costs", status: "ok" }).title).toBe("Chamada de ferramenta list_costs · Advisor");
  });
});
