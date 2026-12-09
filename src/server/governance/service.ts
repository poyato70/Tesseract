/**
 * Capability Governance — ciclo local (SPEC-GOV §2, ADR-001/003/005).
 *
 * Registra o que foi descoberto (snapshot por integração), candidatos com tools
 * selecionadas, evidências sanitizadas de teste e a decisão humana local. O estado
 * do candidato é DERIVADO dos dados (nunca um campo editável): nenhuma ação local
 * produz aprovação corporativa.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  buildPackage,
  classifyOperation,
  contractDigest,
  contractFromListedTool,
  validatePackage,
  type Evidence,
  type Operation,
  type PackageFiles,
  type ToolContract,
} from "../../capabilities/package.js";
import { findSensitive } from "../../capabilities/limits.js";
import { APP_VERSION } from "../../shared/version.js";
import { AppError } from "../errors.js";
import { resolveTesseractDataDirectory } from "../storage/data-directory.js";

export type DiscoveredTool = {
  name: string;
  contract: ToolContract;
  contractDigest: string;
  operation: Operation;
  discoveredAt: string;
};

export type DiscoverySnapshot = {
  connectionId: string;
  connectionName: string;
  preset?: string;
  transport?: string;
  serverVersion?: string;
  observedAt: string;
  tools: DiscoveredTool[];
};

export type CandidateTool = { sourceName: string; exposedName: string; purpose?: string; useCases?: string[]; operation: Operation; contractDigest: string };

export type Decision = { kind: "accepted-locally" | "rejected-locally"; by: string; at: string; rationale: string };

export type Candidate = {
  id: string;
  connectionId: string;
  integrationId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  tools: CandidateTool[];
  evidence: Evidence[];
  decision?: Decision;
  suspended?: { at: string; reason: string };
  exportedAt?: string;
  exportedDigest?: string;
};

/** Estados derivados (SPEC-GOV §2.3). Ordem de precedência na função `stateOf`. */
export type CandidateState = "invalidada" | "suspensa" | "rejeitada" | "em-avaliacao" | "validada" | "candidata" | "exportada";

type Store = { schemaVersion: "0.1.0"; snapshots: Record<string, DiscoverySnapshot>; candidates: Candidate[] };

const EXPOSED = /^[a-z][a-z0-9_]{2,63}$/;
const NAMESPACED = /^[a-z][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)+$/;

export function stateOf(c: Candidate, snapshot?: DiscoverySnapshot): { state: CandidateState; reasons: string[] } {
  const reasons: string[] = [];
  if (snapshot) {
    for (const t of c.tools) {
      const now = snapshot.tools.find((x) => x.name === t.sourceName);
      if (!now) reasons.push(`${t.sourceName} não é mais anunciada pelo servidor.`);
      else if (now.contractDigest !== t.contractDigest) reasons.push(`${t.sourceName} mudou de contrato desde a seleção; evidências anteriores não se aplicam.`);
    }
  }
  if (reasons.length) return { state: "invalidada", reasons };
  if (c.suspended) return { state: "suspensa", reasons: [c.suspended.reason] };
  if (c.decision?.kind === "rejected-locally") return { state: "rejeitada", reasons: [c.decision.rationale] };
  const missing = c.tools.filter((t) => !c.evidence.some((e) => e.sourceName === t.sourceName && e.contractDigest === t.contractDigest && e.result === "pass"));
  if (missing.length) return { state: "em-avaliacao", reasons: missing.map((t) => `${t.exposedName}: sem teste aprovado no contrato atual.`) };
  if (c.decision?.kind !== "accepted-locally") return { state: "validada", reasons: ["Falta a avaliação humana local."] };
  if (c.exportedAt) return { state: "exportada", reasons: [] };
  return { state: "candidata", reasons: [] };
}

/** Resumo sanitizado de um resultado de tool: forma e contagem, nunca valores. */
export function summarizeResult(result: any): { resultShape: string; recordCount?: number } {
  const payloads: unknown[] = [];
  if (result?.structuredContent) payloads.push(result.structuredContent);
  for (const c of Array.isArray(result?.content) ? result.content : []) {
    if (c?.type === "text" && typeof c.text === "string") {
      try {
        payloads.push(JSON.parse(c.text));
      } catch {
        payloads.push("texto");
      }
    }
  }
  const first = payloads[0];
  const shape = Array.isArray(first) ? "array" : first && typeof first === "object" ? `object(${Object.keys(first).slice(0, 8).join(",")})` : typeof first === "string" ? "text" : "empty";
  let count: number | undefined;
  const findArray = (v: any, depth = 0): number | undefined => {
    if (depth > 4 || !v || typeof v !== "object") return undefined;
    if (Array.isArray(v)) return v.length;
    for (const x of Object.values(v)) {
      const n = findArray(x, depth + 1);
      if (n !== undefined) return n;
    }
  };
  count = findArray(first);
  const safeShape = findSensitive(shape).length ? "object" : shape.slice(0, 200);
  return { resultShape: safeShape, ...(count !== undefined ? { recordCount: count } : {}) };
}

export class GovernanceService {
  private file: string;
  constructor(file?: string, private clock: () => Date = () => new Date()) {
    this.file = file ?? resolveTesseractDataDirectory("Tesseract", "governance.json");
  }

  private load(): Store {
    if (!existsSync(this.file)) return { schemaVersion: "0.1.0", snapshots: {}, candidates: [] };
    const raw = JSON.parse(readFileSync(this.file, "utf8"));
    if (raw.schemaVersion !== "0.1.0") throw new AppError("unsupported", "Versão do registro de governança não suportada.");
    return raw;
  }
  private save(s: Store) {
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(s, null, 2));
    renameSync(tmp, this.file);
  }
  private iso() {
    return this.clock().toISOString();
  }

  /** Registra a descoberta (tools/list). Não executa nada. */
  recordDiscovery(input: { connectionId: string; connectionName: string; preset?: string; transport?: string; serverVersion?: string; tools: any[] }) {
    const s = this.load();
    const observedAt = this.iso();
    const previous = s.snapshots[input.connectionId];
    const tools = input.tools.map((t) => {
      const fresh = contractFromListedTool(t, observedAt, input.serverVersion);
      // Mesmo schema → mantém o contrato da primeira observação (digest estável).
      const before = previous?.tools.find((x) => x.name === t.name && contractDigestStable(x.contract) === contractDigestStable(fresh));
      const contract = before ? before.contract : fresh;
      return { name: t.name, contract, contractDigest: contractDigest(contract), operation: classifyOperation(contract.annotations), discoveredAt: before?.discoveredAt ?? observedAt };
    });
    s.snapshots[input.connectionId] = { connectionId: input.connectionId, connectionName: input.connectionName, preset: input.preset, transport: input.transport, serverVersion: input.serverVersion, observedAt, tools };
    this.save(s);
    return s.snapshots[input.connectionId];
  }

  snapshots() {
    return Object.values(this.load().snapshots);
  }

  list() {
    const s = this.load();
    return s.candidates.map((c) => ({ ...c, ...stateOf(c, s.snapshots[c.connectionId]) }));
  }

  get(id: string) {
    const s = this.load();
    const c = s.candidates.find((x) => x.id === id);
    if (!c) throw new AppError("not_found", "Candidato não encontrado.", 404);
    return { candidate: c, snapshot: s.snapshots[c.connectionId], store: s };
  }

  create(body: unknown) {
    const input = z
      .object({
        connectionId: z.string().uuid(),
        integrationId: z.string().regex(NAMESPACED).max(120),
        title: z.string().min(1).max(120),
        tools: z
          .array(z.object({ sourceName: z.string().min(1).max(128), exposedName: z.string().regex(EXPOSED), purpose: z.string().max(500).optional(), useCases: z.array(z.string().max(200)).max(20).optional() }).strict())
          .min(1)
          .max(200),
      })
      .strict()
      .parse(body);
    const s = this.load();
    const snap = s.snapshots[input.connectionId];
    if (!snap) throw new AppError("invalid_request", "Liste as tools da integração antes de criar um candidato (nenhuma descoberta registrada).");
    const names = new Set<string>();
    const tools: CandidateTool[] = input.tools.map((t) => {
      const d = snap.tools.find((x) => x.name === t.sourceName);
      if (!d) throw new AppError("invalid_request", `Tool ${t.sourceName} não foi descoberta nesta integração.`);
      if (d.operation !== "read") throw new AppError("forbidden", `${t.sourceName} não é leitura confirmada (${d.operation}); escrita e operação desconhecida não podem ser expostas.`, 403);
      if (names.has(t.exposedName)) throw new AppError("invalid_request", `Nome exposto duplicado: ${t.exposedName}.`);
      names.add(t.exposedName);
      return { ...t, operation: d.operation, contractDigest: d.contractDigest };
    });
    const now = this.iso();
    const c: Candidate = { id: randomUUID(), connectionId: input.connectionId, integrationId: input.integrationId, title: input.title, createdAt: now, updatedAt: now, tools, evidence: [] };
    s.candidates.push(c);
    this.save(s);
    return { ...c, ...stateOf(c, snap) };
  }

  /** Registra evidência sanitizada de um teste executado pelo gate existente de chamadas. */
  addEvidence(id: string, input: { sourceName: string; result: Evidence["result"]; durationMs: number; argumentKeys: string[]; summary?: { resultShape?: string; recordCount?: number; errorCategory?: string }; environment: Evidence["environment"]; origin: Evidence["origin"]; note?: string }) {
    const { candidate, snapshot, store } = this.get(id);
    const tool = candidate.tools.find((t) => t.sourceName === input.sourceName);
    if (!tool) throw new AppError("invalid_request", "Tool fora deste candidato.");
    const live = snapshot?.tools.find((t) => t.name === input.sourceName);
    if (!live || live.contractDigest !== tool.contractDigest)
      throw new AppError("conflict", "O contrato mudou desde a seleção. Revise o candidato antes de testar.", 409);
    const observedAt = this.iso();
    const ev: Evidence = {
      schemaVersion: "0.1.0",
      id: `ev-${randomUUID()}`,
      sourceName: input.sourceName,
      contractDigest: tool.contractDigest,
      environment: input.environment,
      origin: input.origin,
      result: input.result,
      observedAt,
      expiresAt: new Date(Date.parse(observedAt) + 90 * 86_400_000).toISOString(),
      durationMs: Math.max(0, Math.round(input.durationMs)),
      summary: {
        argumentKeys: input.argumentKeys.slice(0, 50).map((k) => k.slice(0, 64)),
        ...(input.summary?.resultShape ? { resultShape: input.summary.resultShape } : {}),
        ...(input.summary?.recordCount !== undefined ? { recordCount: input.summary.recordCount } : {}),
        ...(input.summary?.errorCategory ? { errorCategory: input.summary.errorCategory.slice(0, 64) } : {}),
        ...(input.note ? { note: input.note.slice(0, 500) } : {}),
      },
    };
    if (findSensitive(ev).length) throw new AppError("invalid_request", "A evidência continha conteúdo sensível e não foi registrada.");
    candidate.evidence.push(ev);
    candidate.updatedAt = observedAt;
    this.save(store);
    return { ...candidate, ...stateOf(candidate, snapshot) };
  }

  decide(id: string, body: unknown) {
    const input = z.object({ kind: z.enum(["accepted-locally", "rejected-locally"]), by: z.string().min(1).max(120), rationale: z.string().min(5).max(2000) }).strict().parse(body);
    const { candidate, snapshot, store } = this.get(id);
    const st = stateOf(candidate, snapshot).state;
    if (input.kind === "accepted-locally" && !["validada", "candidata", "exportada"].includes(st))
      throw new AppError("conflict", "Só é possível aceitar localmente depois que todas as tools tiverem teste aprovado no contrato atual.", 409);
    candidate.decision = { ...input, at: this.iso() };
    candidate.exportedAt = undefined;
    candidate.updatedAt = candidate.decision.at;
    this.save(store);
    return { ...candidate, ...stateOf(candidate, snapshot) };
  }

  suspend(id: string, reason: string | undefined) {
    const { candidate, snapshot, store } = this.get(id);
    candidate.suspended = reason ? { at: this.iso(), reason: reason.slice(0, 500) } : undefined;
    candidate.updatedAt = this.iso();
    this.save(store);
    return { ...candidate, ...stateOf(candidate, snapshot) };
  }

  remove(id: string) {
    const s = this.load();
    s.candidates = s.candidates.filter((c) => c.id !== id);
    this.save(s);
  }

  /** Gera o pacote portável. Recusa se o candidato não estiver aceito ou se a validação falhar. */
  export(id: string, meta: { preset?: string; transport?: string }): { files: PackageFiles; root: string } {
    const { candidate, snapshot, store } = this.get(id);
    const st = stateOf(candidate, snapshot);
    if (!["candidata", "exportada"].includes(st.state))
      throw new AppError("conflict", `Exportação exige candidato aceito localmente e válido (estado atual: ${st.state}). ${st.reasons.join(" ")}`, 409);
    const generatedAt = candidate.decision!.at;
    const files = buildPackage({
      integrationId: candidate.integrationId,
      title: candidate.title,
      source: { kind: "mcp", serverName: snapshot!.connectionName.slice(0, 200), ...(snapshot!.serverVersion ? { serverVersion: snapshot!.serverVersion } : {}), ...(meta.preset ? { preset: meta.preset } : {}) },
      transport: meta.transport === "stdio" ? "stdio" : meta.transport === "sse" ? "sse" : "streamable-http",
      endpointRef: candidate.integrationId.replace(/[^A-Za-z0-9._-]/g, "-").slice(0, 80),
      credentialRef: "a-definir-pelo-runtime",
      decision: { kind: "accepted-locally", scope: "local", by: candidate.decision!.by, at: candidate.decision!.at, rationale: candidate.decision!.rationale },
      generatedAt,
      generatorVersion: APP_VERSION,
      policy: { schemaVersion: "0.1.0", operationMode: "read-only", maxCallsPerMinute: 30, timeoutMs: 30000, maxResultBytes: 131072, argumentValidation: "strict-input-schema" },
      limitations: [
        "Pacote candidato: não equivale a aprovação corporativa e não ativa produção.",
        ...(candidate.evidence.some((e) => e.environment === "synthetic") ? ["Contém evidência sintética: valida engenharia, não aprova produção."] : []),
        "Comportamento pode mudar sem mudança de schema; revalidar periodicamente (evidências expiram em 90 dias).",
      ],
      tools: candidate.tools.map((t) => {
        const contract = snapshot!.tools.find((x) => x.name === t.sourceName)!.contract;
        return {
          exposedName: t.exposedName,
          purpose: t.purpose,
          useCases: t.useCases,
          operation: t.operation,
          contract,
          evidence: candidate.evidence.filter((e) => e.sourceName === t.sourceName && e.contractDigest === t.contractDigest),
        };
      }),
    });
    const report = validatePackage(files);
    if (!report.ok)
      throw new AppError("invalid_request", "O pacote não passou na validação e não foi exportado: " + report.findings.filter((f) => f.level === "error").map((f) => `${f.path}: ${f.message}`).join(" | "));
    candidate.exportedAt = this.iso();
    candidate.exportedDigest = report.manifestDigest;
    this.save(store);
    return { files, root: candidate.integrationId };
  }
}

/** Digest estável do contrato: ignora observedAt para não mudar a cada descoberta. */
export function contractDigestStable(contract: ToolContract) {
  return contractDigest({ ...contract, observedAt: "1970-01-01T00:00:00.000Z" });
}
