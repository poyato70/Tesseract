/**
 * Investigação de atividades (SPEC §Rastreamento). Agrupa os eventos de
 * diagnóstico já sanitizados pelo servidor por operação (requestId) e classifica
 * cada origem numa zona de confiança. Custo e tokens só aparecem quando um
 * evento real os traz; hoje nenhum traz, então a UI mostra "não disponível".
 */
import type { DiagnosticEvent } from "../../server/diagnostics/service.js";

export type TrustZone = "local" | "identidade" | "microsoft" | "mcp" | "ia" | "sintetico";
export const zoneLabel: Record<TrustZone, string> = {
  local: "Local (este computador)",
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
