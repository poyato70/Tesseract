/**
 * Missão 24 — Visual First: modelo do Mapa do ecossistema e do Discovery Board.
 * Garante que o grafo e o board só refletem dados existentes (nada inventado),
 * que estados críticos aparecem como aviso e que estados de exposição seguem o
 * documento estratégico (§8).
 */
import { describe, expect, it } from "vitest";
import { buildEcosystem, exposureOf, layout, matches, neighbors, nodeHeight, toolsOf, type EcosystemInput, type GovCandidate, type GovSnapshot } from "../../src/web/visual/ecosystem-model.js";
import { boardKpis, buildBoard, stageProgress } from "../../src/web/visual/discovery-model.js";

const now = Date.parse("2026-12-11T10:00:00Z");
const ago = (min: number) => new Date(now - min * 60_000).toISOString();
const A = "a0000000-0000-4000-8000-000000000001";
const M1 = "m0000000-0000-4000-8000-000000000001";
const M2 = "m0000000-0000-4000-8000-000000000002";

const snap = (connectionId: string, tools: [string, "read" | "write" | "unknown"][]): GovSnapshot => ({
  connectionId,
  connectionName: connectionId === M1 ? "Fixture" : "Outra",
  observedAt: ago(30),
  tools: tools.map(([name, operation]) => ({ name, operation, contractDigest: "d-" + name, contract: {} })),
});
const cand = (id: string, connectionId: string, state: string, extra: Partial<GovCandidate> = {}): GovCandidate => ({
  id,
  connectionId,
  title: "Cap " + id,
  state,
  reasons: state === "invalidada" ? ["contrato mudou"] : [],
  tools: [{ sourceName: "list_costs", exposedName: "cost_query", operation: "read", contractDigest: "d-list_costs" }],
  evidence: [],
  updatedAt: ago(10),
  ...extra,
});

function input(over: Partial<EcosystemInput> = {}): EcosystemInput {
  return {
    profiles: [
      { id: M1, name: "Fixture", preset: "custom", transport: "http", endpoint: "https://x.test/mcp", authMode: "none", approvedTools: [{ name: "list_costs", schemaHash: "h" }], connected: true },
      { id: M2, name: "Azure", preset: "azure", transport: "stdio", authMode: "application", accessId: A, approvedTools: [] },
      { id: "default", name: "default", preset: "azure", transport: "stdio", authMode: "none" },
    ],
    accesses: [{ id: A, name: "App", preferredMode: "application" } as any],
    agents: [{ id: "ag1", name: "Analista", provider: "azure-chat-v1", model: "m", modelCredential: { kind: "entra", accessId: A }, mcpConnectionIds: [M1, "nao-existe"], allowedTools: ["list_costs"] } as any],
    snapshots: [snap(M1, [["list_costs", "read"], ["remove_tag", "write"]])],
    candidates: [cand("c1", M1, "em-avaliacao"), cand("c2", M1, "invalidada")],
    events: [],
    authenticated: false,
    now,
    ...over,
  };
}

describe("Mapa do ecossistema", () => {
  it("só cria nós para entidades existentes e ignora o perfil default", () => {
    const { nodes } = buildEcosystem(input());
    const kinds = nodes.map((n) => n.kind);
    expect(nodes.filter((n) => n.kind === "mcp").map((n) => n.label)).toEqual(["Fixture", "Azure"]);
    expect(kinds.filter((k) => k === "identity")).toHaveLength(1);
    expect(kinds.filter((k) => k === "candidate")).toHaveLength(2);
    expect(kinds.filter((k) => k === "agent")).toHaveLength(1);
    expect(nodes.find((n) => n.id === "registry")).toBeDefined();
    // três capacidades complementares do documento
    expect(nodes.filter((n) => n.kind === "capability").map((n) => n.label)).toEqual(["FinOps Explorer", "Cost Allocation Advisor", "MCP Capability Governance"]);
  });

  it("relações vêm do cadastro: identidade→MCP, MCP→capability, MCP→agente; referências órfãs são descartadas", () => {
    const { edges } = buildEcosystem(input());
    const ids = edges.map((e) => e.id);
    expect(ids).toContain(`auth:${A}:${M2}`);
    expect(ids).toContain("exposes:c1");
    expect(ids).toContain(`consumes:${M1}:ag1`);
    expect(ids.some((i) => i.includes("nao-existe"))).toBe(false);
    for (const e of edges) expect(e.from === e.to).toBe(false);
  });

  it("escrita e credencial pendente aparecem como aviso, não escondidas", () => {
    const { nodes } = buildEcosystem(input());
    const fixture = nodes.find((n) => n.id === `mcp:${M1}`)!;
    expect(fixture.alerts.join(" ")).toMatch(/escrita/);
    const azure = nodes.find((n) => n.id === `mcp:${M2}`)!;
    expect(azure.health).toBe("attention");
    expect(azure.alerts.join(" ")).toMatch(/Credencial/);
    expect(nodes.find((n) => n.id === "registry")!.health).toBe("error");
  });

  it("falha operacional recente marca o MCP como erro e a relação de dados como falha", () => {
    const events = [
      { time: ago(1), operation: `POST /api/mcp-connections/${M1}/call`, status: "502", source: "Aplicação local", detail: "", requestId: "r1" },
      { time: ago(1), operation: "tools/call", status: "mcp_tool_failed", source: "MCP", detail: "", requestId: "r1" },
    ];
    const { nodes, edges } = buildEcosystem(input({ events }));
    expect(nodes.find((n) => n.id === `mcp:${M1}`)!.health).toBe("error");
    expect(edges.find((e) => e.id === `data:${M1}`)!.live).toBe("error");
  });

  it("tools combinam descoberta e aprovação; operação desconhecida nunca vira leitura", () => {
    const t = toolsOf(input().profiles[0] as any, snap(M1, [["list_costs", "read"]]), []);
    expect(t).toEqual([{ name: "list_costs", op: "read", approved: true, candidate: undefined }]);
    const unknown = toolsOf({ ...(input().profiles[0] as any), approvedTools: [{ name: "x", schemaHash: "h" }] }, undefined, []);
    expect(unknown[0]).toMatchObject({ name: "x", op: "unknown", approved: true });
  });

  it("busca ignora acento e alcança nomes de tools; vizinhos são as relações imediatas", () => {
    const { nodes, edges } = buildEcosystem(input());
    expect(nodes.filter((n) => matches(n, "remove_tag")).map((n) => n.id)).toEqual([`mcp:${M1}`]);
    expect(nodes.filter((n) => matches(n, "simulacao de alocacao")).map((n) => n.label)).toEqual(["Cost Allocation Advisor"]);
    expect(nodes.some((n) => matches(n, "inexistente-xyz"))).toBe(false);
    expect(neighbors(`mcp:${M1}`, edges).length).toBeGreaterThanOrEqual(3);
  });

  it("layout não sobrepõe nós da mesma coluna e recolhe colunas longas", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ id: `m${i}`, name: `MCP ${i}`, preset: "custom", transport: "http", authMode: "none" }));
    const { nodes } = buildEcosystem(input({ profiles: many as any, candidates: [], snapshots: [], agents: [] }));
    const { pos, hidden } = layout(nodes, { cap: 12 });
    expect(hidden.get(1)).toBe(8);
    const col = nodes.filter((n) => n.column === 1 && pos.has(n.id)).map((n) => pos.get(n.id)!);
    for (let i = 1; i < col.length; i++) expect(col[i].y).toBeGreaterThanOrEqual(col[i - 1].y + col[i - 1].h);
    const all = layout(nodes, { cap: 12, expanded: new Set([1]) });
    expect(all.hidden.get(1)).toBeUndefined();
    expect(nodeHeight(nodes[0])).toBeGreaterThan(0);
  });
});

describe("Estados de exposição (documento §8)", () => {
  it.each([
    ["em-avaliacao", "experimental"],
    ["validada", "uso-interno-validado"],
    ["candidata", "candidata-promocao"],
    ["exportada", "candidata-promocao"],
    ["suspensa", "suspensa"],
    ["invalidada", "revogada"],
    ["rejeitada", "encerrada"],
    ["qualquer", "em-descoberta"],
  ])("%s → %s", (state, exposure) => expect(exposureOf(state)).toBe(exposure));
});

describe("Discovery Board", () => {
  it("descoberta sem capability vira oportunidade; capability vai para a etapa do seu estado", () => {
    const cards = buildBoard(
      [snap(M1, [["list_costs", "read"]]), snap(M2, [["dismiss", "write"]])],
      [cand("c1", M1, "em-avaliacao"), cand("c2", M1, "validada"), cand("c3", M1, "exportada", { decision: { kind: "accepted-locally", by: "Ana", at: ago(5), rationale: "ok" } })],
    );
    expect(cards.find((c) => c.id === `snap:${M1}`)).toBeUndefined(); // já tem capability
    const disc = cards.find((c) => c.id === `snap:${M2}`)!;
    expect(disc.stage).toBe("descoberta");
    expect(disc.tone).toBe("attention"); // só escrita: sem caminho de leitura
    expect(cards.find((c) => c.candidateId === "c1")!.stage).toBe("experimento");
    expect(cards.find((c) => c.candidateId === "c2")!.stage).toBe("validacao");
    const done = cards.find((c) => c.candidateId === "c3")!;
    expect(done.stage).toBe("decisao");
    expect(done.owner).toBe("Ana");
    expect(done.next).toMatch(/fora do Tesseract/);
    expect(cards.some((c) => c.stage === "necessidade")).toBe(false); // gap explícito, nunca inventado
  });

  it("KPIs contam só o que existe e atenção só em decisões críticas", () => {
    const cards = buildBoard([], [cand("c1", M1, "em-avaliacao"), cand("c2", M1, "invalidada"), cand("c3", M1, "exportada")]);
    expect(boardKpis(cards)).toEqual({ active: 1, validating: 1, decided: 2, attention: 1 });
    expect(stageProgress("decisao")).toBe(1);
  });
});
