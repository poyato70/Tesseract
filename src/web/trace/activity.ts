/**
 * Investigação de atividades (SPEC §Rastreamento). Agrupa os eventos de
 * diagnóstico já sanitizados pelo servidor por operação (requestId) e classifica
 * cada origem numa zona de confiança. Custo e tokens só aparecem quando um
 * evento real os traz; hoje nenhum traz, então a UI mostra "não disponível".
 */
import type { DiagnosticEvent } from "../../server/diagnostics/service.js";

export type TrustZone = "local" | "identidade" | "microsoft" | "mcp" | "ia" | "sintetico";
export const zoneLabel: Record<TrustZone, string> = {
  local: "Tesseract (local)",
  identidade: "Identidade Microsoft",
  microsoft: "Nuvem Microsoft",
  mcp: "Servidor MCP (externo, não confiável)",
  ia: "IA (saída não confiável)",
  sintetico: "Sintético (fictício)",
};

export function zoneOf(source: string): TrustZone {
  const s = source.toLowerCase();
  if (/sint[eé]tic|fixture|demonstra/.test(s)) return "sintetico";
  if (/login|identidade/.test(s)) return "identidade";
  if (/\bmcp\b|bundled|official|registry/.test(s)) return "mcp";
  if (/copilot|chat|modelo|\bia\b/.test(s)) return "ia";
  if (/azure|microsoft|cost management|finops hub|finops-hub|consumption/.test(s)) return "microsoft";
  return "local";
}

const FAIL = /erro|error|falh|fail|negad|denied|timeout|cancel|4\d\d|5\d\d/i;
export const isFailure = (e: Pick<DiagnosticEvent, "status">) => FAIL.test(e.status);

export type Trace = {
  id: string;
  /** true quando o servidor emitiu requestId; false = evento avulso. */
  identified: boolean;
  start: string;
  end: string;
  durationMs: number;
  events: DiagnosticEvent[];
  zones: TrustZone[];
  retries: number;
  failed: boolean;
};

export function buildTraces(events: DiagnosticEvent[]): Trace[] {
  const groups = new Map<string, DiagnosticEvent[]>();
  events.forEach((e, i) => {
    const key = e.requestId ? `req:${e.requestId}` : `evt:${i}`;
    groups.set(key, [...(groups.get(key) || []), e]);
  });
  const out: Trace[] = [];
  for (const [key, evs] of groups) {
    const sorted = [...evs].sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
    const start = sorted[0].time, end = sorted[sorted.length - 1].time;
    out.push({
      id: key.slice(4),
      identified: key.startsWith("req:"),
      start,
      end,
      durationMs: Math.max(0, Date.parse(end) - Date.parse(start)),
      events: sorted,
      zones: [...new Set(sorted.map((e) => zoneOf(e.source)))],
      retries: Math.max(0, ...sorted.map((e) => (e.attempt || 1) - 1)),
      failed: isFailure(sorted[sorted.length - 1]),
    });
  }
  return out.sort((a, b) => Date.parse(b.end) - Date.parse(a.end));
}

/** Rastro exportável para reprodução manual: só campos já sanitizados, sem reexecutar nada. */
export function traceExport(t: Trace) {
  return {
    formato: "tesseract-trace/v1",
    requestId: t.identified ? t.id : null,
    inicio: t.start,
    duracaoMs: t.durationMs,
    zonas: t.zones,
    retentativas: t.retries,
    custo: "não disponível",
    tokens: "não disponível",
    eventos: t.events.map((e) => ({ hora: e.time, tentativa: e.attempt ?? 1, origem: e.source, operacao: e.operation, estado: e.status, detalhe: e.detail })),
  };
}

/** Assuntos legíveis para as rotas internas do Tesseract. */
const SUBJECT: [RegExp, string][] = [
  [/^\/api\/mcp-connections/, "integrações"],
  [/^\/api\/mcp-(discovery|registry|presets)/, "catálogo de integrações"],
  [/^\/api\/mcp-orchestrations/, "orquestrações MCP"],
  [/^\/api\/accesses/, "credenciais"],
  [/^\/api\/agents/, "agentes"],
  [/^\/api\/governance/, "governança"],
  [/^\/api\/costs/, "custos"],
  [/^\/api\/budgets/, "orçamentos"],
  [/^\/api\/forecast/, "previsão"],
  [/^\/api\/benefits/, "compromissos"],
  [/^\/api\/explorer/, "FinOps Explorer"],
  [/^\/api\/allocation/, "alocação de custos"],
  [/^\/api\/finops-correlations/, "correlação FinOps"],
  [/^\/api\/(subscriptions|resource-groups)/, "escopos Azure"],
  [/^\/api\/hubs/, "FinOps Hub"],
  [/^\/api\/multicloud|^\/api\/cloud/, "multicloud"],
  [/^\/api\/knowledge/, "conhecimento"],
  [/^\/api\/ai/, "assistente de IA"],
  [/^\/api\/chat/, "assistente"],
  [/^\/api\/(auth|login)/, "login"],
  [/^\/api\/config/, "configurações"],
];
const VERB: Record<string, string> = { GET: "Leitura de", POST: "Ação em", PUT: "Atualização de", PATCH: "Atualização de", DELETE: "Remoção em" };

export type Tone = "ok" | "warn" | "error";
export type EventView = { title: string; outcome: string; tone: Tone; technical: string; routine: boolean };

function outcomeOf(status: string): { outcome: string; tone: Tone } {
  const code = Number(status);
  if (Number.isInteger(code)) {
    if (code < 400) return { outcome: "concluída", tone: "ok" };
    if (code === 401 || code === 403) return { outcome: "sem permissão", tone: "warn" };
    if (code === 404) return { outcome: "não encontrado", tone: "warn" };
    if (code === 409) return { outcome: "conflito", tone: "warn" };
    if (code === 429) return { outcome: "limite de requisições", tone: "warn" };
    if (code < 500) return { outcome: "recusada", tone: "warn" };
    return { outcome: "falhou", tone: "error" };
  }
  if (isFailure({ status })) return { outcome: status, tone: "error" };
  return { outcome: status || "registrada", tone: "ok" };
}

/** Traduz um evento técnico para uma frase curta; o texto técnico fica disponível à parte. */
export function describeEvent(e: Pick<DiagnosticEvent, "source" | "operation" | "status">): EventView {
  const technical = `${e.operation} · ${e.status}`;
  const m = /^(GET|POST|PUT|PATCH|DELETE)\s+(\/\S*)/.exec(e.operation);
  const { outcome, tone } = outcomeOf(e.status);
  if (m) {
    const subject = SUBJECT.find(([re]) => re.test(m[2]))?.[1] || "dados do Tesseract";
    return { title: `${VERB[m[1]]} ${subject}`, outcome, tone, technical, routine: m[1] === "GET" && tone === "ok" };
  }
  const mcp = /^(.*?)\s*\/\s*(tools\/list|tools\/call|initialize|resources\/\w+|prompts\/\w+)(?:\s+(\S+))?/.exec(e.operation);
  if (mcp) {
    const what = mcp[2] === "tools/list" ? "Descoberta de ferramentas" : mcp[2] === "tools/call" ? `Chamada de ferramenta${mcp[3] ? ` ${mcp[3]}` : ""}` : mcp[2] === "initialize" ? "Conexão" : "Leitura MCP";
    return { title: `${what} · ${mcp[1] || e.source}`, outcome, tone, technical, routine: false };
  }
  return { title: `${e.source}: ${e.operation}`, outcome, tone, technical, routine: false };
}
