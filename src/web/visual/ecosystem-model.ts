/**
 * Modelo do Mapa do ecossistema (missão 24, Visual First).
 *
 * Função pura: recebe o que o Tesseract já sabe (integrações cadastradas,
 * credenciais, agentes, descobertas e candidatos da Homologação, eventos da
 * sessão) e devolve nós e relações tipados. Nada é inventado: uma entidade só
 * aparece se existir nos dados, e uma relação só aparece se for declarada no
 * cadastro (accessId, mcpConnectionIds, connectionId do candidato) ou observada.
 */
import type { DiagnosticEvent } from "../../server/diagnostics/service.js";
import type { PublicAccessProfile, PublicAgent } from "../../shared/connections.js";
import { connectionEvents, identityReady, lastExecution, targetLabel, type IntegrationProfile } from "../integrations/model.js";
import { isOperationalFailure } from "../flow/operational.js";

export type EntityKind = "identity" | "registry" | "mcp" | "target" | "capability" | "candidate" | "agent";
export type Health = "ok" | "attention" | "error" | "idle" | "unknown";
export type ToolOp = "read" | "write" | "unknown";

/** Estados de exposição do documento estratégico (§8). "Publicada" nunca é atribuída localmente. */
export type Exposure = "em-descoberta" | "experimental" | "uso-interno-validado" | "candidata-promocao" | "suspensa" | "revogada" | "encerrada";

export const exposureLabel: Record<Exposure, string> = {
  "em-descoberta": "Em descoberta",
  experimental: "Experimental",
  "uso-interno-validado": "Uso interno validado",
  "candidata-promocao": "Candidata à promoção",
  suspensa: "Suspensa",
  revogada: "Invalidada",
  encerrada: "Rejeitada localmente",
};

/** Estado derivado da Homologação (SPEC-GOV §2.3) → estado de exposição. */
export function exposureOf(state: string): Exposure {
  switch (state) {
    case "em-avaliacao":
      return "experimental";
    case "validada":
      return "uso-interno-validado";
    case "candidata":
    case "exportada":
      return "candidata-promocao";
    case "suspensa":
      return "suspensa";
    case "invalidada":
      return "revogada";
    case "rejeitada":
      return "encerrada";
    default:
      return "em-descoberta";
  }
}

export const kindLabel: Record<EntityKind, string> = {
  identity: "Identidade",
  registry: "Capability Registry",
  mcp: "Servidor MCP",
  target: "Fonte de dados",
  capability: "Capacidade nativa",
  candidate: "Capability governada",
  agent: "Agente",
};

export type GovSnapshot = {
  connectionId: string;
  connectionName: string;
  observedAt: string;
  serverVersion?: string;
  tools: { name: string; operation: ToolOp; contractDigest: string; contract: { description?: string; inputSchema?: unknown } }[];
};
export type GovCandidate = {
  id: string;
  connectionId: string;
  title: string;
  state: string;
  reasons: string[];
  tools: { sourceName: string; exposedName: string; operation: string; contractDigest: string }[];
  evidence: { sourceName?: string; result?: string; observedAt?: string; environment?: string; origin?: string; durationMs?: number }[];
  decision?: { kind: string; by: string; at: string; rationale: string };
  suspended?: { at: string; reason: string };
  exportedAt?: string;
  exportedDigest?: string;
  updatedAt: string;
};

export type MapTool = { name: string; op: ToolOp; approved: boolean; candidate?: string };

export type MapNode = {
  id: string;
  kind: EntityKind;
  label: string;
  sublabel?: string;
  health: Health;
  healthLabel: string;
  /** Id na entidade de origem (integração, credencial, candidato, página). */
  refId?: string;
  exposure?: Exposure;
  tools?: MapTool[];
  /** Fatos curtos para o resumo executivo; só valores observados. */
  facts: { label: string; value: string }[];
  /** Avisos críticos que nunca ficam escondidos. */
  alerts: string[];
  column: number;
};

export type MapEdge = {
  id: string;
  from: string;
  to: string;
  kind: "auth" | "data" | "governs" | "exposes" | "consumes" | "session";
  label: string;
  /** Atividade observada: run = agora (≤20 s), recent = nos últimos 15 min, error = última execução falhou. */
  live?: "run" | "recent" | "error";
};

export type EcosystemInput = {
  profiles: IntegrationProfile[];
  accesses: PublicAccessProfile[];
  agents: PublicAgent[];
  snapshots: GovSnapshot[];
  candidates: GovCandidate[];
  events: DiagnosticEvent[];
  activeAccessId?: string;
  principalKind?: string;
  authenticated: boolean;
  now: number;
};

export const COLUMNS = ["Identidades e registro", "Servidores MCP", "Fontes de dados", "Capacidades e consumidores"] as const;

const RECENT_MS = 15 * 60_000;
const RUN_MS = 20_000;
const ownCred = (p: IntegrationProfile) => ["bearer", "env", "serviceAccount"].includes(p.authMode);

export function identityActiveFor(p: IntegrationProfile, ctx: Pick<EcosystemInput, "activeAccessId" | "principalKind">) {
  return !!p.accessId && ctx.activeAccessId === p.accessId && (p.authMode === "application" ? ctx.principalKind === "application" : ctx.principalKind === "user");
}

/** Tools de uma integração: descoberta (contrato, operação) ∪ aprovadas no cadastro. */
export function toolsOf(p: IntegrationProfile, snapshot: GovSnapshot | undefined, candidates: GovCandidate[]): MapTool[] {
  const approved = new Set((p.approvedTools || []).map((t) => t.name));
  const names = new Set([...(snapshot?.tools.map((t) => t.name) || []), ...approved]);
  return [...names]
    .map((name) => ({
      name,
      op: snapshot?.tools.find((t) => t.name === name)?.operation ?? ("unknown" as ToolOp),
      approved: approved.has(name),
      candidate: candidates.find((c) => c.connectionId === p.id && c.tools.some((t) => t.sourceName === name))?.title,
    }))
    .sort((a, b) => Number(b.approved) - Number(a.approved) || a.name.localeCompare(b.name));
}

export function recentFailures(events: DiagnosticEvent[], p: IntegrationProfile, now: number) {
  return connectionEvents(events, p).filter((e) => now - Date.parse(e.time) < RECENT_MS && isOperationalFailure(e)).length;
}

export function buildEcosystem(input: EcosystemInput) {
  const { now } = input;
  const nodes: MapNode[] = [];
  const edges: MapEdge[] = [];
  const integrations = input.profiles.filter((p) => p.id !== "default");
  const hasNode = (id: string) => nodes.some((n) => n.id === id);

  // ---- coluna 0: identidades usadas + Capability Registry
  const identityIds: string[] = [];
  for (const p of integrations) if (p.accessId && !ownCred(p) && p.authMode !== "none" && !identityIds.includes(p.accessId)) identityIds.push(p.accessId);
  for (const a of input.agents) if (a.modelCredential.kind === "entra" && !identityIds.includes(a.modelCredential.accessId)) identityIds.push(a.modelCredential.accessId);
  if (input.activeAccessId && !identityIds.includes(input.activeAccessId)) identityIds.push(input.activeAccessId);
  for (const id of identityIds) {
    const a = input.accesses.find((x) => x.id === id);
    const active = input.authenticated && input.activeAccessId === id;
    nodes.push({
      id: `identity:${id}`,
      kind: "identity",
      refId: id,
      label: a?.name || "Credencial não encontrada",
      sublabel: a ? (active ? (input.principalKind === "application" ? "Aplicação · ativa" : "Usuário · ativo") : "Inativa nesta sessão") : "Referência órfã no cadastro",
      health: !a ? "error" : active ? "ok" : "idle",
      healthLabel: !a ? "Ausente" : active ? "Ativa" : "Inativa",
      facts: a ? [{ label: "Modo preferido", value: a.preferredMode === "application" ? "Aplicação" : "Usuário" }] : [],
      alerts: a ? [] : ["Uma integração ou agente aponta para uma credencial que não existe mais."],
      column: 0,
    });
  }
  const pending = input.candidates.filter((c) => ["em-avaliacao", "validada", "invalidada"].includes(c.state)).length;
  nodes.push({
    id: "registry",
    kind: "registry",
    label: "Capability Registry",
    sublabel: `${input.candidates.length} capability(s) · ${input.snapshots.length} descoberta(s)`,
    health: input.candidates.some((c) => c.state === "invalidada") ? "error" : pending ? "attention" : input.candidates.length ? "ok" : "idle",
    healthLabel: input.candidates.some((c) => c.state === "invalidada") ? "Revalidar" : pending ? `${pending} pendente(s)` : input.candidates.length ? "Em dia" : "Vazio",
    facts: [
      { label: "Fonte", value: "Homologação local (arquivo versionável)" },
      { label: "Capabilities", value: String(input.candidates.length) },
      { label: "Descobertas", value: String(input.snapshots.length) },
    ],
    alerts: input.candidates.filter((c) => c.state === "invalidada").map((c) => `${c.title}: contrato mudou ou tool sumiu — evidências anteriores não valem.`),
    column: 0,
  });

  // ---- coluna 1: servidores MCP
  const targets = new Map<string, { title: string; subtitle: string; from: string[] }>();
  for (const p of integrations) {
    const snap = input.snapshots.find((s) => s.connectionId === p.id);
    const tools = toolsOf(p, snap, input.candidates);
    const idActive = identityActiveFor(p, input);
    const ready = identityReady(p, idActive);
    const failures = recentFailures(input.events, p, now);
    const exec = lastExecution(input.events, p.id);
    const writes = tools.filter((t) => t.op === "write").length;
    const health: Health = failures ? "error" : !ready ? "attention" : p.connected ? "ok" : "idle";
    const alerts: string[] = [];
    if (failures) alerts.push(`${failures} falha(s) nos últimos 15 min.`);
    if (!ready) alerts.push(ownCred(p) ? "Credencial própria do endpoint ausente." : "Credencial vinculada não está ativa nesta sessão.");
    if (writes) alerts.push(`${writes} tool(s) de escrita: bloqueadas por política (somente leitura).`);
    if (p.capability?.status && /erro|error|fail/i.test(p.capability.status)) alerts.push(p.capability.reason || "Servidor reportou indisponibilidade.");
    nodes.push({
      id: `mcp:${p.id}`,
      kind: "mcp",
      refId: p.id,
      label: p.name,
      sublabel: `${p.transport === "stdio" ? "STDIO local" : "HTTP"} · ${p.preset}`,
      health,
      healthLabel: failures ? "Com falhas" : !ready ? "Credencial pendente" : p.connected ? "Ativo" : "Desconectado",
      tools,
      facts: [
        { label: "Transporte", value: p.transport === "stdio" ? "STDIO (processo local)" : "Streamable HTTP" },
        ...(p.endpoint ? [{ label: "Endpoint", value: p.endpoint }] : []),
        { label: "Preset", value: p.preset },
        { label: "Versão do cadastro", value: p.configurationVersion ? `v${p.configurationVersion}` : "não informada" },
        ...(snap?.serverVersion ? [{ label: "Versão do servidor", value: snap.serverVersion }] : []),
        { label: "Tools", value: tools.length ? `${tools.filter((t) => t.approved).length} aprovada(s) de ${tools.length}` : "não descobertas" },
        { label: "Última execução", value: exec ? `${exec.ok ? "sucesso" : exec.failed ? "falha" : "sem conclusão"} · ${new Date(exec.at).toLocaleString("pt-BR")}` : "nenhuma nesta sessão" },
      ],
      alerts,
      column: 1,
    });
    if (p.accessId && !ownCred(p) && p.authMode !== "none")
      edges.push({ id: `auth:${p.accessId}:${p.id}`, from: `identity:${p.accessId}`, to: `mcp:${p.id}`, kind: "auth", label: p.authMode === "application" ? "aplicação" : "delegado" });
    const t = targetLabel(p);
    const key = `target:${t.title}`;
    const entry = targets.get(key) || { title: t.title, subtitle: t.subtitle, from: [] };
    entry.from.push(p.id);
    targets.set(key, entry);
    const age = exec ? now - Date.parse(exec.at) : Infinity;
    edges.push({ id: `data:${p.id}`, from: `mcp:${p.id}`, to: key, kind: "data", label: "consulta", live: age <= RECENT_MS ? (exec?.failed ? "error" : age <= RUN_MS ? "run" : "recent") : undefined });
  }

  // ---- coluna 2: fontes de dados
  const azureKey = "target:Azure Resource Manager";
  if (!targets.has(azureKey)) targets.set(azureKey, { title: "Azure Resource Manager", subtitle: "management.azure.com", from: [] });
  for (const [key, t] of targets)
    nodes.push({
      id: key,
      kind: "target",
      label: t.title,
      sublabel: t.subtitle,
      health: "unknown",
      healthLabel: "Externo",
      facts: [
        { label: "Endereço", value: t.subtitle },
        { label: "Acessada por", value: t.from.length ? `${t.from.length} integração(ões)` : "APIs nativas do Tesseract" },
        { label: "Autoridade", value: "Serviço autoritativo externo; o Tesseract não substitui a fonte." },
      ],
      alerts: [],
      column: 2,
    });

  // ---- coluna 3: capacidades nativas, capabilities governadas, agentes
  const native: { id: string; label: string; sublabel: string; page: string; to?: string }[] = [
    { id: "cap:explorer", label: "FinOps Explorer", sublabel: "Investigação operacional", page: "explorer", to: azureKey },
    { id: "cap:allocation", label: "Cost Allocation Advisor", sublabel: "Simulação de alocação", page: "allocation" },
    { id: "cap:governance", label: "MCP Capability Governance", sublabel: "Homologação e pacotes", page: "governance" },
  ];
  for (const c of native) {
    nodes.push({
      id: c.id,
      kind: "capability",
      refId: c.page,
      label: c.label,
      sublabel: c.sublabel,
      health: c.id === "cap:explorer" && !input.authenticated ? "attention" : "ok",
      healthLabel: c.id === "cap:explorer" && !input.authenticated ? "Requer login (ou demo sintética)" : "Disponível",
      facts: [{ label: "Origem", value: "Nativa do Tesseract" }],
      alerts: [],
      column: 3,
    });
  }
  edges.push({ id: "session:explorer", from: "cap:explorer", to: azureKey, kind: "session", label: "sessão Azure" });
  edges.push({ id: "governs:registry", from: "registry", to: "cap:governance", kind: "governs", label: "registra" });

  for (const c of input.candidates) {
    const exposure = exposureOf(c.state);
    const pass = c.evidence.filter((e) => e.result === "pass").length;
    nodes.push({
      id: `candidate:${c.id}`,
      kind: "candidate",
      refId: c.id,
      label: c.title,
      sublabel: `${c.tools.length} tool(s) · ${exposureLabel[exposure]}`,
      exposure,
      health: exposure === "revogada" ? "error" : exposure === "suspensa" ? "attention" : exposure === "experimental" ? "attention" : exposure === "encerrada" ? "idle" : "ok",
      healthLabel: exposureLabel[exposure],
      facts: [
        { label: "Tools expostas", value: c.tools.map((t) => t.exposedName).join(", ") || "nenhuma" },
        { label: "Evidências", value: `${pass} aprovada(s) de ${c.evidence.length}` },
        ...(c.decision ? [{ label: "Decisão local", value: `${c.decision.kind === "accepted-locally" ? "aceita" : "rejeitada"} por ${c.decision.by}` }] : []),
        ...(c.exportedDigest ? [{ label: "Pacote", value: c.exportedDigest.slice(0, 19) + "…" }] : []),
        { label: "Atualizada", value: new Date(c.updatedAt).toLocaleString("pt-BR") },
      ],
      alerts: [...(c.state === "invalidada" || c.state === "suspensa" ? c.reasons : []), ...(c.tools.some((t) => t.operation === "write") ? ["Contém operação de escrita."] : [])],
      column: 3,
    });
    edges.push({ id: `governs:${c.id}`, from: "registry", to: `candidate:${c.id}`, kind: "governs", label: "governa" });
    if (integrations.some((p) => p.id === c.connectionId))
      edges.push({ id: `exposes:${c.id}`, from: `mcp:${c.connectionId}`, to: `candidate:${c.id}`, kind: "exposes", label: "expõe" });
  }

  for (const a of input.agents) {
    const linked = (a.mcpConnectionIds || []).filter((id) => integrations.some((p) => p.id === id));
    nodes.push({
      id: `agent:${a.id}`,
      kind: "agent",
      refId: a.id,
      label: a.name,
      sublabel: a.provider === "http-agent-v1" ? "Agente HTTP" : `Modelo ${a.model || "não informado"}`,
      health: "unknown",
      healthLabel: "Não verificado",
      facts: [
        { label: "Integrações MCP", value: String(linked.length) },
        { label: "Tools permitidas", value: (a.allowedTools || []).join(", ") || "nenhuma" },
        { label: "Credencial do modelo", value: a.modelCredential.kind === "entra" ? "Entra ID" : a.modelCredential.keyConfigured ? "Chave configurada" : "Chave ausente" },
      ],
      alerts: a.modelCredential.kind === "apiKey" && !a.modelCredential.keyConfigured ? ["Chave do modelo não configurada."] : [],
      column: 3,
    });
    for (const id of linked) edges.push({ id: `consumes:${id}:${a.id}`, from: `mcp:${id}`, to: `agent:${a.id}`, kind: "consumes", label: "consome" });
    if (a.modelCredential.kind === "entra") edges.push({ id: `auth:${a.modelCredential.accessId}:${a.id}`, from: `identity:${a.modelCredential.accessId}`, to: `agent:${a.id}`, kind: "auth", label: "modelo" });
  }

  return { nodes, edges: edges.filter((e) => hasNode(e.from) && hasNode(e.to)) };
}

/** Relações imediatas de um nó (para o resumo executivo). */
export function neighbors(id: string, edges: MapEdge[]) {
  return edges.filter((e) => e.from === id || e.to === id).map((e) => ({ edge: e, other: e.from === id ? e.to : e.from, outgoing: e.from === id }));
}

/** Busca sem acento em rótulo, sublabel e tools. */
export function matches(n: MapNode, q: string) {
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const needle = norm(q.trim());
  if (!needle) return true;
  return norm(`${n.label} ${n.sublabel || ""} ${kindLabel[n.kind]} ${(n.tools || []).map((t) => t.name).join(" ")}`).includes(needle);
}

/** Posições: colunas fixas, alturas por tipo, colunas longas recolhidas além de `cap`. */
export const NODE_W = 160;
export const COL_GAP = 72;
/** Nó geométrico (SPEC-UX §6): forma, nome em até 2 linhas e um indicador. Detalhes vão ao inspetor. */
export function nodeHeight(_n: MapNode) {
  return 116;
}
export function layout(nodes: MapNode[], opts: { cap?: number; expanded?: Set<number> } = {}) {
  const cap = opts.cap ?? 12;
  const pos = new Map<string, { x: number; y: number; h: number }>();
  const hidden = new Map<number, number>();
  let height = 0;
  for (let col = 0; col < COLUMNS.length; col++) {
    const list = nodes.filter((n) => n.column === col);
    const shown = opts.expanded?.has(col) ? list : list.slice(0, cap);
    if (list.length > shown.length) hidden.set(col, list.length - shown.length);
    let y = 56;
    for (const n of shown) {
      const h = nodeHeight(n);
      pos.set(n.id, { x: 24 + col * (NODE_W + COL_GAP), y, h });
      y += h + 8;
    }
    if (hidden.get(col)) y += 48;
    height = Math.max(height, y);
  }
  return { pos, hidden, width: 24 * 2 + COLUMNS.length * NODE_W + (COLUMNS.length - 1) * COL_GAP, height: Math.max(height, 320) };
}

/** Modos do Mapa (SPEC §Explorer). Cada modo só destaca o que os dados observados sustentam. */
export type MapMode = "estrutura" | "rastreamento" | "impacto" | "finops";
export const mapModes: { id: MapMode; label: string }[] = [
  { id: "estrutura", label: "Estrutura" },
  { id: "rastreamento", label: "Rastreamento" },
  { id: "impacto", label: "Impacto" },
  { id: "finops", label: "FinOps Overlay" },
];

/**
 * Conjunto de nós em destaque para o modo, ou `undefined` (sem destaque).
 * `note` explica quando o modo não tem dados para mostrar; nunca inventa.
 */
export function modeFocus(mode: MapMode, nodes: MapNode[], edges: MapEdge[], selected?: string): { ids?: Set<string>; note?: string } {
  if (mode === "rastreamento") {
    const ids = new Set<string>();
    for (const e of edges) if (e.live) (ids.add(e.from), ids.add(e.to));
    for (const n of nodes) if (n.health === "error" || n.health === "attention") ids.add(n.id);
    return ids.size ? { ids } : { ids, note: "Nenhuma chamada recente nem alerta observado nesta sessão." };
  }
  if (mode === "impacto") {
    if (!selected) return { note: "Selecione uma entidade para ver o que depende dela." };
    const ids = new Set([selected]);
    const queue = [selected];
    while (queue.length) {
      const cur = queue.shift()!;
      for (const e of edges) if (e.from === cur && !ids.has(e.to)) (ids.add(e.to), queue.push(e.to));
    }
    return { ids, note: ids.size === 1 ? "Nada observado depende desta entidade." : undefined };
  }
  if (mode === "finops") {
    const ids = new Set(nodes.filter((n) => n.facts.some((f) => /custo|cost|orçamento/i.test(f.label))).map((n) => n.id));
    return ids.size ? { ids } : { ids, note: "Sem dados de custo associados às entidades. O overlay aparece quando houver custo real correlacionado (FinOps Explorer → Correlação MCP)." };
  }
  return {};
}
