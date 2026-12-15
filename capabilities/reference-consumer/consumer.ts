/**
 * CONSUMIDOR DE REFERÊNCIA — SOMENTE PARA TESTE. NÃO É GATEWAY DE PRODUÇÃO.
 *
 * Prova que um pacote de capacidade v0.1 basta para um runtime expor apenas as
 * tools permitidas (GOV-02), negar chamadas diretas fora da allowlist, validar
 * argumentos contra o inputSchema original, detectar drift de schema e aplicar
 * revogação persistida (GOV-06). Não é importado pela aplicação Tesseract.
 *
 * A confiança vem do runtime: a política de admissão e o comando downstream são
 * configuração do consumidor, nunca do pacote.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import Ajv2020Module from "ajv/dist/2020.js";
import Ajv07Module from "ajv";
import { digest } from "../../src/capabilities/canonical.js";
import { verifyAdmission, type AdmissionPolicy, type Manifest, type PackageFiles, type PolicyDoc, type ToolContract } from "../../src/capabilities/package.js";

const Ajv2020 = (Ajv2020Module as any).default ?? Ajv2020Module;
const Ajv07 = (Ajv07Module as any).default ?? Ajv07Module;

/** Usa o dialeto declarado pelo schema da tool (MCP costuma declarar draft-07). */
function argumentValidator(schema: Record<string, unknown>) {
  const draft07 = typeof schema.$schema === "string" && /draft-07/.test(schema.$schema);
  const ajv = draft07 ? new Ajv07({ strict: false, allErrors: true }) : new Ajv2020({ strict: false, allErrors: true });
  const v = ajv.compile(schema);
  return { validate: (a: unknown) => v(a) as boolean, errors: () => ajv.errorsText(v.errors) };
}

export const REFERENCE_CONSUMER_NAME = "tesseract-reference-consumer (TESTE, não produtivo)";

/** Impressão digital do que importa para compatibilidade: schemas de entrada e saída. */
export function schemaFingerprint(tool: { inputSchema?: unknown; outputSchema?: unknown }) {
  return digest({ inputSchema: tool.inputSchema ?? null, outputSchema: tool.outputSchema ?? null });
}

type RevocationState = { schemaVersion: "0.1.0"; revoked: Record<string, { at: string; reason: string }> };

/** Estado de revogação persistido no runtime de teste (arquivo), lido a cada requisição. */
export class RevocationStore {
  constructor(private dir: string) {
    mkdirSync(dir, { recursive: true });
  }
  private get file() {
    return join(this.dir, "revocations.json");
  }
  read(): RevocationState {
    if (!existsSync(this.file)) return { schemaVersion: "0.1.0", revoked: {} };
    return JSON.parse(readFileSync(this.file, "utf8"));
  }
  private write(state: RevocationState) {
    const tmp = this.file + ".tmp";
    writeFileSync(tmp, JSON.stringify(state, null, 2));
    renameSync(tmp, this.file);
  }
  /** key = nome exposto ou id da integração (revoga todas as tools dela). */
  revoke(key: string, reason: string, now = new Date()) {
    const s = this.read();
    s.revoked[key] = { at: now.toISOString(), reason };
    this.write(s);
    this.event({ type: "revoked", key, reason, at: now.toISOString() });
  }
  /** Reativação é sempre explícita; reiniciar o consumidor não reativa nada. */
  reactivate(key: string, reason: string, now = new Date()) {
    const s = this.read();
    delete s.revoked[key];
    this.write(s);
    this.event({ type: "reactivated", key, reason, at: now.toISOString() });
  }
  isRevoked(integrationId: string, exposedName: string) {
    const s = this.read();
    return Boolean(s.revoked[integrationId] || s.revoked[exposedName]);
  }
  event(e: Record<string, unknown>) {
    appendFileSync(join(this.dir, "events.jsonl"), JSON.stringify(e) + "\n");
  }
  events(): Record<string, unknown>[] {
    const f = join(this.dir, "events.jsonl");
    return existsSync(f) ? readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  }
}

export type ConsumerOptions = {
  files: PackageFiles;
  admission: AdmissionPolicy;
  downstream: Client;
  state: RevocationStore;
  now?: () => Date;
};

export type Exposed = { exposedName: string; sourceName: string; contract: ToolContract; policy: PolicyDoc; validate: (a: unknown) => boolean; errors: () => string };

/**
 * Cria o servidor MCP do consumidor. Lança erro se o pacote não for admissível:
 * nesse caso nada é exposto.
 */
export async function createReferenceConsumer(opts: ConsumerOptions) {
  const now = opts.now ?? (() => new Date());
  const report = verifyAdmission(opts.files, opts.admission, now());
  if (!report.ok) {
    opts.state.event({ type: "admission-denied", at: now().toISOString(), findings: report.findings.map((f) => `${f.stage}:${f.message}`) });
    const err = new Error("Pacote não admitido: " + report.findings.filter((f) => f.level === "error").map((f) => f.message).join(" | "));
    (err as any).report = report;
    throw err;
  }
  const manifest = JSON.parse(opts.files.get("manifest.json")!) as Manifest;

  // Drift: compara o schema anunciado agora pelo downstream com o contrato do pacote.
  const live = new Map((await opts.downstream.listTools()).tools.map((t) => [t.name, t]));
  const exposed = new Map<string, Exposed>();
  for (const t of manifest.tools) {
    const contract = JSON.parse(opts.files.get(t.contractRef)!) as ToolContract;
    const policy = JSON.parse(opts.files.get(t.policyRef)!) as PolicyDoc;
    const current = live.get(t.sourceName);
    if (!current) {
      opts.state.event({ type: "downstream-missing", tool: t.exposedName, at: now().toISOString() });
      continue;
    }
    if (schemaFingerprint(current) !== schemaFingerprint(contract)) {
      opts.state.event({ type: "schema-drift", tool: t.exposedName, at: now().toISOString() });
      continue; // evidência não se aplica mais: bloqueado até revalidação
    }
    const v = argumentValidator(contract.inputSchema);
    exposed.set(t.exposedName, { exposedName: t.exposedName, sourceName: t.sourceName, contract, policy, ...v });
  }

  const calls = new Map<string, number[]>();
  const server = new Server({ name: REFERENCE_CONSUMER_NAME, version: "0.1.0" }, { capabilities: { tools: {} } });

  const active = () =>
    [...exposed.values()].filter((e) => !opts.state.isRevoked(manifest.integrationId, e.exposedName));

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: active().map((e) => ({
      name: e.exposedName,
      description: e.contract.description,
      inputSchema: e.contract.inputSchema as any,
      ...(e.contract.outputSchemaOrigin === "provided" ? { outputSchema: e.contract.outputSchema as any } : {}),
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const name = req.params.name;
    const deny = (reason: string) => {
      opts.state.event({ type: "call-denied", tool: name, reason, at: now().toISOString() });
      return { isError: true, content: [{ type: "text" as const, text: `Negado pelo consumidor: ${reason}` }] };
    };
    const e = exposed.get(name);
    if (!e) return deny("tool fora da allowlist do pacote");
    if (opts.state.isRevoked(manifest.integrationId, name)) return deny("capacidade revogada");
    const args = req.params.arguments ?? {};
    if (!e.validate(args)) return deny(`argumentos inválidos (${e.errors()})`);
    const t = now().getTime();
    const window = (calls.get(name) || []).filter((x) => t - x < 60_000);
    if (window.length >= e.policy.maxCallsPerMinute) return deny("limite de chamadas por minuto");
    calls.set(name, [...window, t]);
    try {
      const result = await opts.downstream.callTool({ name: e.sourceName, arguments: args }, undefined, { timeout: e.policy.timeoutMs });
      opts.state.event({ type: "call", tool: name, ok: !result.isError, at: now().toISOString() });
      return result;
    } catch (err: any) {
      opts.state.event({ type: "downstream-failure", tool: name, at: now().toISOString() });
      return { isError: true, content: [{ type: "text" as const, text: "Falha no servidor de origem; nada foi repetido automaticamente." }] };
    }
  });

  return { server, exposedNames: () => active().map((e) => e.exposedName), manifest };
}
