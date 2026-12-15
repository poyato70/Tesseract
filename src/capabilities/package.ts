/**
 * Pacote de capacidade portável v0.1 — montagem, validação estrutural, integridade
 * e admissibilidade (ADR-002, ADR-003, SPEC-GOV). Código puro: não depende do
 * servidor Tesseract, da UI, de sessão nem de LLM.
 */
import { canonicalize, digest } from "./canonical.js";
import { LIMITS, externalRefs, findSensitive, jsonDepth, safeRelativePath } from "./limits.js";
import { validator } from "./schemas.js";

export const PACKAGE_SCHEMA_VERSION = "0.1.0";

export type Operation = "read" | "write" | "unknown";

export type ToolContract = {
  schemaVersion: "0.1.0";
  sourceName: string;
  serverVersion?: string;
  description?: string;
  inputSchema: Record<string, unknown>;
  outputSchemaOrigin: "provided" | "absent";
  outputSchema?: Record<string, unknown>;
  annotations: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean };
  observedAt: string;
};

export type Evidence = {
  schemaVersion: "0.1.0";
  id: string;
  sourceName: string;
  contractDigest: string;
  environment: "synthetic" | "engineering" | "real-authorized";
  origin: "fixture" | "live";
  result: "pass" | "fail" | "error";
  observedAt: string;
  expiresAt?: string;
  durationMs?: number;
  summary?: { argumentKeys?: string[]; resultShape?: string; recordCount?: number; errorCategory?: string; note?: string };
};

export type PolicyDoc = {
  schemaVersion: "0.1.0";
  operationMode: "read-only";
  maxCallsPerMinute: number;
  timeoutMs: number;
  maxResultBytes?: number;
  argumentValidation: "strict-input-schema";
  notes?: string;
};

export type ManifestTool = {
  sourceName: string;
  exposedName: string;
  purpose?: string;
  useCases?: string[];
  operation: Operation;
  contractRef: string;
  contractDigest: string;
  policyRef: string;
  testRefs?: string[];
  evidenceRefs?: string[];
};

export type Manifest = {
  schemaVersion: "0.1.0";
  integrationId: string;
  title: string;
  description?: string;
  lifecycle: "candidate" | "rejected" | "revoked-locally";
  source: { kind: "mcp" | "api"; serverName: string; serverVersion?: string; preset?: string };
  transport: "stdio" | "streamable-http" | "sse" | "https-api";
  endpointRef?: string;
  credentialRef?: string;
  exposurePolicy: "explicit-allowlist";
  operationMode: "read-only";
  scopes?: string[];
  tools: ManifestTool[];
  limitations?: string[];
  provenance: { generator: string; generatorVersion?: string; generatedAt: string };
  decision: { kind: "proposed" | "accepted-locally" | "rejected-locally"; scope: "local"; by?: string; at?: string; rationale?: string };
};

export type AdmissionPolicy = {
  schemaVersion: "0.1.0";
  requireRealEvidence: boolean;
  maxEvidenceAgeDays: number;
  allowedEnvironments: Evidence["environment"][];
  allowedIntegrations?: string[];
};

/** Arquivos do pacote: caminho relativo → conteúdo textual. */
export type PackageFiles = Map<string, string>;

export type Finding = { level: "error" | "warning"; stage: "estrutura" | "integridade" | "admissao" | "seguranca"; path: string; message: string };

export type Report = {
  ok: boolean;
  manifestDigest?: string;
  findings: Finding[];
  stages: { estrutura: boolean; integridade: boolean; seguranca: boolean; admissao?: boolean };
};

// ---------------------------------------------------------------------------
// Montagem

export type BuildInput = {
  integrationId: string;
  title: string;
  description?: string;
  source: Manifest["source"];
  transport: Manifest["transport"];
  endpointRef?: string;
  credentialRef?: string;
  scopes?: string[];
  limitations?: string[];
  decision: Manifest["decision"];
  generatedAt: string;
  generatorVersion?: string;
  policy: PolicyDoc;
  tools: {
    exposedName: string;
    purpose?: string;
    useCases?: string[];
    operation: Operation;
    contract: ToolContract;
    tests?: { name: string; arguments: Record<string, unknown>; expectation: string }[];
    evidence?: Evidence[];
  }[];
};

/** Classifica a operação. Anotações são indicação, não autorização: sem anotação, é "unknown". */
export function classifyOperation(annotations: ToolContract["annotations"] | undefined): Operation {
  if (!annotations) return "unknown";
  if (annotations.readOnlyHint === true && annotations.destructiveHint !== true) return "read";
  if (annotations.readOnlyHint === false || annotations.destructiveHint === true) return "write";
  return "unknown";
}

export function contractDigest(contract: ToolContract) {
  return digest(contract);
}

/** Monta os arquivos do pacote de forma determinística (mesma entrada → mesmos bytes). */
export function buildPackage(input: BuildInput): PackageFiles {
  const files: PackageFiles = new Map();
  const put = (path: string, value: unknown) => files.set(path, JSON.stringify(sortDeep(value), null, 2) + "\n");
  put("policies/read-only.json", input.policy);
  const tools: ManifestTool[] = [...input.tools]
    .sort((a, b) => a.exposedName.localeCompare(b.exposedName))
    .map((t) => {
      const contractRef = `contracts/${t.exposedName}.json`;
      put(contractRef, t.contract);
      const testRefs = (t.tests || []).map((test, i) => {
        const ref = `tests/${t.exposedName}-${i + 1}.json`;
        put(ref, { schemaVersion: "0.1.0", tool: t.exposedName, ...test });
        return ref;
      });
      const evidenceRefs = (t.evidence || []).map((ev) => {
        const ref = `evidence/${ev.id}.json`;
        put(ref, ev);
        return ref;
      });
      return {
        sourceName: t.contract.sourceName,
        exposedName: t.exposedName,
        ...(t.purpose ? { purpose: t.purpose } : {}),
        ...(t.useCases?.length ? { useCases: t.useCases } : {}),
        operation: t.operation,
        contractRef,
        contractDigest: contractDigest(t.contract),
        policyRef: "policies/read-only.json",
        ...(testRefs.length ? { testRefs } : {}),
        ...(evidenceRefs.length ? { evidenceRefs } : {}),
      };
    });
  const manifest: Manifest = {
    schemaVersion: "0.1.0",
    integrationId: input.integrationId,
    title: input.title,
    ...(input.description ? { description: input.description } : {}),
    lifecycle: "candidate",
    source: input.source,
    transport: input.transport,
    ...(input.endpointRef ? { endpointRef: input.endpointRef } : {}),
    ...(input.credentialRef ? { credentialRef: input.credentialRef } : {}),
    exposurePolicy: "explicit-allowlist",
    operationMode: "read-only",
    ...(input.scopes?.length ? { scopes: input.scopes } : {}),
    tools,
    ...(input.limitations?.length ? { limitations: input.limitations } : {}),
    provenance: { generator: "tesseract", ...(input.generatorVersion ? { generatorVersion: input.generatorVersion } : {}), generatedAt: input.generatedAt },
    decision: input.decision,
  };
  put("manifest.json", manifest);
  files.set("README.md", consumerReadme(manifest));
  return new Map([...files.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

function sortDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortDeep);
  if (value && typeof value === "object")
    return Object.fromEntries(Object.keys(value as object).sort().map((k) => [k, sortDeep((value as any)[k])]));
  return value;
}

/**
 * Preenche os digests de contrato num pacote montado à mão (`capability assemble`).
 * Não altera mais nada.
 */
export function assemble(files: PackageFiles): PackageFiles {
  const manifest = JSON.parse(files.get("manifest.json") || "null") as Manifest;
  if (!manifest) throw new Error("manifest.json ausente.");
  for (const t of manifest.tools || []) {
    const raw = files.get(t.contractRef);
    if (!raw) throw new Error(`Contrato ausente: ${t.contractRef}`);
    t.contractDigest = digest(JSON.parse(raw));
  }
  const out = new Map(files);
  out.set("manifest.json", JSON.stringify(sortDeep(manifest), null, 2) + "\n");
  return out;
}

function consumerReadme(m: Manifest) {
  const lines = [
    `# ${m.title}`,
    "",
    `Pacote de capacidade \`${m.integrationId}\` — formato ${m.schemaVersion} (provisório).`,
    "",
    "**Este pacote é um candidato.** Não equivale a aprovação corporativa, não ativa produção e não contém credenciais.",
    "Valide antes de qualquer uso:",
    "",
    "```",
    "npm run capability -- validate <pasta-ou-zip>",
    "npm run capability -- verify <pasta-ou-zip> --policy <politica-de-admissao.json>",
    "```",
    "",
    "## Tools expostas (allowlist)",
    "",
    "| Nome exposto | Tool de origem | Operação | Contrato |",
    "|---|---|---|---|",
    ...m.tools.map((t) => `| \`${t.exposedName}\` | \`${t.sourceName}\` | ${t.operation} | \`${t.contractDigest.slice(0, 19)}…\` |`),
    "",
    "Toda tool não listada acima está fora da allowlist e deve ser negada pelo consumidor, inclusive em chamada direta.",
    "",
    "Referências lógicas (sem valores sensíveis): endpoint `" + (m.endpointRef || "—") + "`, identidade `" + (m.credentialRef || "—") + "`.",
    "",
    `Decisão: ${m.decision.kind} (escopo local).`,
    "",
  ];
  if (m.limitations?.length) lines.push("## Limitações", "", ...m.limitations.map((l) => `- ${l}`), "");
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Validação

function parseJson(files: PackageFiles, path: string, findings: Finding[], stage: Finding["stage"]): any {
  const raw = files.get(path);
  if (raw === undefined) {
    findings.push({ level: "error", stage, path, message: "Arquivo referenciado não existe no pacote." });
    return undefined;
  }
  try {
    const value = JSON.parse(raw);
    if (jsonDepth(value) > LIMITS.maxDepth) {
      findings.push({ level: "error", stage: "seguranca", path, message: `Profundidade acima de ${LIMITS.maxDepth}.` });
      return undefined;
    }
    return value;
  } catch {
    findings.push({ level: "error", stage, path, message: "JSON inválido." });
    return undefined;
  }
}

/** Validação estrutural + integridade + segurança. Não depende de política de admissão. */
export function validatePackage(files: PackageFiles): Report {
  const findings: Finding[] = [];
  const err = (stage: Finding["stage"], path: string, message: string) => findings.push({ level: "error", stage, path, message });

  // limites e caminhos
  if (files.size > LIMITS.maxFiles) err("seguranca", "/", `Mais de ${LIMITS.maxFiles} arquivos.`);
  let total = 0;
  for (const [path, content] of files) {
    total += Buffer.byteLength(content);
    if (!safeRelativePath(path)) err("seguranca", path, "Caminho não permitido (absoluto, com '..', extensão executável ou caracteres fora do padrão).");
    if (Buffer.byteLength(content) > LIMITS.maxFileBytes) err("seguranca", path, "Arquivo acima de 1 MiB.");
  }
  if (total > LIMITS.maxPackageBytes) err("seguranca", "/", "Pacote acima de 10 MiB.");

  const manifest = parseJson(files, "manifest.json", findings, "estrutura") as Manifest | undefined;
  if (!manifest) return finish(findings);
  for (const e of validator("capability-package")(manifest)) err("estrutura", "manifest.json", e);
  if (!Array.isArray(manifest.tools)) return finish(findings);

  const exposed = new Set<string>();
  const sources = new Set<string>();
  for (const t of manifest.tools) {
    if (exposed.has(t.exposedName)) err("estrutura", "manifest.json", `Nome exposto duplicado: ${t.exposedName}.`);
    if (sources.has(t.sourceName)) err("estrutura", "manifest.json", `Tool de origem listada duas vezes: ${t.sourceName}.`);
    exposed.add(t.exposedName);
    sources.add(t.sourceName);

    const contract = parseJson(files, t.contractRef, findings, "integridade") as ToolContract | undefined;
    if (contract) {
      for (const e of validator("tool-contract")(contract)) err("estrutura", t.contractRef, e);
      for (const ref of externalRefs(contract)) err("seguranca", t.contractRef, `Referência externa não permitida em ${ref}.`);
      if (contract.sourceName !== t.sourceName) err("integridade", t.contractRef, `Contrato é de ${contract.sourceName}, manifesto diz ${t.sourceName}.`);
      const d = safeDigest(contract);
      if (d !== t.contractDigest) err("integridade", t.contractRef, `Digest divergente: manifesto ${t.contractDigest}, arquivo ${d}.`);
    }
    const policy = parseJson(files, t.policyRef, findings, "integridade");
    if (policy) for (const e of validator("policy")(policy)) err("estrutura", t.policyRef, e);
    for (const ref of t.evidenceRefs || []) {
      const ev = parseJson(files, ref, findings, "integridade") as Evidence | undefined;
      if (!ev) continue;
      for (const e of validator("evidence")(ev)) err("estrutura", ref, e);
      if (ev.contractDigest !== t.contractDigest) err("integridade", ref, "Evidência pertence a outro contrato/versão; não se aplica.");
      if (ev.sourceName !== t.sourceName) err("integridade", ref, "Evidência é de outra tool.");
    }
    for (const ref of t.testRefs || []) parseJson(files, ref, findings, "integridade");
  }

  for (const [path, content] of files) {
    let value: unknown = content;
    if (path.endsWith(".json")) {
      try {
        value = JSON.parse(content);
      } catch {
        continue;
      }
    }
    for (const hit of findSensitive(value)) err("seguranca", path, `Conteúdo sensível (${hit.kind}) em ${hit.path}.`);
  }
  return finish(findings, safeDigest(manifest));
}

/**
 * Admissibilidade segundo a política do consumidor. Separada da validação: um pacote
 * estruturalmente válido pode ser inadmissível (evidência sintética, vencida, etc.).
 */
export function verifyAdmission(files: PackageFiles, policy: AdmissionPolicy, now: Date): Report {
  const report = validatePackage(files);
  const findings = [...report.findings];
  const err = (path: string, message: string) => findings.push({ level: "error", stage: "admissao", path, message });
  for (const e of validator("admission-policy")(policy)) err("politica", `Política inválida: ${e}`);
  const manifest = JSON.parse(files.get("manifest.json") || "null") as Manifest | null;
  if (manifest && Array.isArray(manifest.tools)) {
    if (manifest.lifecycle !== "candidate") err("manifest.json", `Estado ${manifest.lifecycle} não é admissível.`);
    if (manifest.decision?.kind !== "accepted-locally") err("manifest.json", "Sem decisão local de aceite; candidato não avaliado.");
    if (policy.allowedIntegrations && !policy.allowedIntegrations.includes(manifest.integrationId))
      err("manifest.json", `Integração ${manifest.integrationId} fora da política.`);
    for (const t of manifest.tools) {
      if (t.operation !== "read") err("manifest.json", `${t.exposedName}: operação "${t.operation}" não é exponível (só leitura confirmada).`);
      const evidence = (t.evidenceRefs || [])
        .map((r) => {
          try {
            return JSON.parse(files.get(r) || "null") as Evidence | null;
          } catch {
            return null;
          }
        })
        .filter((e): e is Evidence => !!e && e.contractDigest === t.contractDigest && e.sourceName === t.sourceName);
      const valid = evidence.filter((e) => {
        if (e.result !== "pass") return false;
        if (!policy.allowedEnvironments.includes(e.environment)) return false;
        const age = (now.getTime() - Date.parse(e.observedAt)) / 86_400_000;
        if (!(age >= 0) || age > policy.maxEvidenceAgeDays) return false;
        if (e.expiresAt && Date.parse(e.expiresAt) <= now.getTime()) return false;
        return true;
      });
      if (!valid.length) err(`manifest.json#${t.exposedName}`, "Sem evidência aprovada, vigente e do contrato atual.");
      else if (policy.requireRealEvidence && !valid.some((e) => e.environment === "real-authorized" && e.origin === "live"))
        err(`manifest.json#${t.exposedName}`, "A política exige evidência real autorizada; só há evidência sintética ou de engenharia.");
    }
  }
  const base = finish(findings, report.manifestDigest);
  return { ...base, stages: { ...base.stages, admissao: !findings.some((f) => f.stage === "admissao") } };
}

function safeDigest(v: unknown) {
  try {
    return digest(v);
  } catch {
    return "sha256:invalid";
  }
}

function finish(findings: Finding[], manifestDigest?: string): Report {
  const has = (s: Finding["stage"]) => !findings.some((f) => f.level === "error" && f.stage === s);
  return {
    ok: !findings.some((f) => f.level === "error"),
    manifestDigest,
    findings,
    stages: { estrutura: has("estrutura"), integridade: has("integridade"), seguranca: has("seguranca") },
  };
}

export { canonicalize, digest };

/** Contrato a partir de uma entrada de `tools/list`. Preserva o inputSchema original. */
export function contractFromListedTool(
  tool: { name: string; description?: string; inputSchema?: unknown; outputSchema?: unknown; annotations?: Record<string, unknown> },
  observedAt: string,
  serverVersion?: string,
): ToolContract {
  const ann = tool.annotations || {};
  const annotations: ToolContract["annotations"] = {};
  for (const k of ["readOnlyHint", "destructiveHint", "idempotentHint", "openWorldHint"] as const)
    if (typeof ann[k] === "boolean") annotations[k] = ann[k] as boolean;
  return {
    schemaVersion: "0.1.0",
    sourceName: tool.name,
    ...(serverVersion ? { serverVersion } : {}),
    ...(tool.description ? { description: tool.description.slice(0, 20000) } : {}),
    inputSchema: (tool.inputSchema && typeof tool.inputSchema === "object" ? tool.inputSchema : { type: "object" }) as Record<string, unknown>,
    outputSchemaOrigin: tool.outputSchema ? "provided" : "absent",
    ...(tool.outputSchema ? { outputSchema: tool.outputSchema as Record<string, unknown> } : {}),
    annotations,
    observedAt,
  };
}
