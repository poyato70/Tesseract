/**
 * Discovery Board (missão 24) — projeção dos dados reais da Homologação nas
 * etapas do documento estratégico (§4): Necessidade, Descoberta, Experimento,
 * Validação e Decisão. Nenhum card é inventado:
 *  - Descoberta: integração com tools descobertas e ainda sem capability;
 *  - Experimento: capability em avaliação (testes faltando);
 *  - Validação: evidência completa, falta a avaliação humana local;
 *  - Decisão: aceita, exportada, rejeitada, suspensa ou invalidada.
 * "Necessidade" ainda não tem armazenamento no Tesseract: é exibida como gap.
 */
import { exposureLabel, exposureOf, type Exposure, type GovCandidate, type GovSnapshot } from "./ecosystem-model.js";

export type Stage = "necessidade" | "descoberta" | "experimento" | "validacao" | "decisao";
export const stages: { id: Stage; label: string; question: string }[] = [
  { id: "necessidade", label: "Necessidade", question: "Qual problema está ocorrendo?" },
  { id: "descoberta", label: "Descoberta", question: "Quais fontes e capacidades se relacionam?" },
  { id: "experimento", label: "Experimento", question: "Qual menor teste reduz a incerteza?" },
  { id: "validacao", label: "Validação", question: "É correta, útil, segura e operável?" },
  { id: "decisao", label: "Decisão", question: "Parar, iterar, uso interno ou propor promoção?" },
];

export type BoardCard = {
  id: string;
  stage: Stage;
  title: string;
  source: string;
  connectionId: string;
  candidateId?: string;
  exposure: Exposure;
  updatedAt: string;
  owner?: string;
  evidence: { pass: number; total: number };
  tools: number;
  writeTools: number;
  hypothesis: string;
  next: string;
  reasons: string[];
  tone: "ok" | "attention" | "error" | "idle";
};

const stageOfState = (state: string): Stage =>
  state === "em-avaliacao" ? "experimento" : state === "validada" ? "validacao" : "decisao";

const nextOf = (state: string) =>
  ({
    "em-avaliacao": "Registrar o teste aprovado de cada tool no contrato atual.",
    validada: "Registrar a avaliação humana local (aceitar ou rejeitar).",
    candidata: "Exportar o pacote candidato para revisão por PR.",
    exportada: "Revisão e publicação acontecem fora do Tesseract (PR/CI no repositório do MCP FinOps).",
    rejeitada: "Encerrada localmente; reabrir exige novo candidato.",
    suspensa: "Investigar o motivo e decidir retomada.",
    invalidada: "Rever o contrato atual e refazer os testes.",
  })[state] || "Abrir na Homologação.";

export function buildBoard(snapshots: GovSnapshot[], candidates: GovCandidate[]): BoardCard[] {
  const cards: BoardCard[] = [];
  for (const s of snapshots) {
    if (candidates.some((c) => c.connectionId === s.connectionId)) continue;
    const read = s.tools.filter((t) => t.operation === "read").length;
    const write = s.tools.filter((t) => t.operation === "write").length;
    cards.push({
      id: `snap:${s.connectionId}`,
      stage: "descoberta",
      title: `${s.connectionName}: ${s.tools.length} tool(s) descoberta(s)`,
      source: s.connectionName,
      connectionId: s.connectionId,
      exposure: "em-descoberta",
      updatedAt: s.observedAt,
      evidence: { pass: 0, total: 0 },
      tools: s.tools.length,
      writeTools: write,
      hypothesis: read ? `${read} leitura(s) podem virar capability governada.` : "Nenhuma leitura disponível; escrita é bloqueada.",
      next: read ? "Selecionar leituras e criar a capability (Criar Tool)." : "Avaliar outra fonte ou registrar a ausência de valor.",
      reasons: [],
      tone: read ? "idle" : "attention",
    });
  }
  for (const c of candidates) {
    const exposure = exposureOf(c.state);
    cards.push({
      id: `cand:${c.id}`,
      stage: stageOfState(c.state),
      title: c.title,
      source: c.tools.map((t) => t.sourceName).join(", "),
      connectionId: c.connectionId,
      candidateId: c.id,
      exposure,
      updatedAt: c.updatedAt,
      owner: c.decision?.by,
      evidence: { pass: c.evidence.filter((e) => e.result === "pass").length, total: c.evidence.length },
      tools: c.tools.length,
      writeTools: c.tools.filter((t) => t.operation === "write").length,
      hypothesis: c.tools.map((t) => t.exposedName).join(", ") ? `Expor ${c.tools.map((t) => t.exposedName).join(", ")} como capability somente leitura.` : "Sem tools selecionadas.",
      next: nextOf(c.state),
      reasons: c.reasons,
      tone: c.state === "invalidada" ? "error" : c.state === "suspensa" || c.state === "em-avaliacao" ? "attention" : c.state === "rejeitada" ? "idle" : "ok",
    });
  }
  return cards.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Progresso visual pela etapa do ciclo (não é métrica de negócio). */
export const stageProgress = (s: Stage) => (stages.findIndex((x) => x.id === s) + 1) / stages.length;

export function boardKpis(cards: BoardCard[]) {
  return {
    active: cards.filter((c) => c.stage !== "decisao").length,
    validating: cards.filter((c) => c.stage === "experimento" || c.stage === "validacao").length,
    decided: cards.filter((c) => c.stage === "decisao").length,
    /** Decisões que pedem ação: suspensas ou invalidadas. */
    attention: cards.filter((c) => c.stage === "decisao" && (c.tone === "error" || c.tone === "attention")).length,
  };
}

export { exposureLabel };
