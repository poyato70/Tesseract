/**
 * Critérios GOV-01..08 (SPEC-GOV). Tudo em memória: fixture MCP sintética →
 * pacote → consumidor de referência (TESTE). Nenhuma chamada externa.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createGovFixtureServer } from "../fixtures/gov-three-tools-server.js";
import {
  buildPackage,
  classifyOperation,
  contractFromListedTool,
  digest,
  validatePackage,
  verifyAdmission,
  type AdmissionPolicy,
  type BuildInput,
  type Evidence,
  type PackageFiles,
} from "../../src/capabilities/package.js";
import { readPackage, writePackageDir, writePackageZip } from "../../src/capabilities/files.js";
import { readZip, writeZip } from "../../src/capabilities/zip.js";
import { main as cli } from "../../src/capabilities/cli.js";
import { createReferenceConsumer, RevocationStore } from "../../capabilities/reference-consumer/consumer.js";

const NOW = new Date("2026-12-09T12:00:00Z");
const testPolicy: AdmissionPolicy = { schemaVersion: "0.1.0", requireRealEvidence: false, maxEvidenceAgeDays: 30, allowedEnvironments: ["synthetic", "engineering"] };

async function connect(server: { connect: (t: any) => Promise<void> }) {
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(a);
  const client = new Client({ name: "test", version: "1" });
  await client.connect(b);
  return client;
}

async function discover(opts?: Parameters<typeof createGovFixtureServer>[0]) {
  const fx = createGovFixtureServer(opts);
  const client = await connect(fx.server);
  const listed = (await client.listTools()).tools;
  return { fx, client, listed };
}

function evidenceFor(contractDigest: string, sourceName: string, over: Partial<Evidence> = {}): Evidence {
  return {
    schemaVersion: "0.1.0",
    id: `ev-${sourceName.replace(/_/g, "-")}-1`,
    sourceName,
    contractDigest,
    environment: "synthetic",
    origin: "fixture",
    result: "pass",
    observedAt: "2026-12-08T10:00:00.000Z",
    durationMs: 12,
    summary: { argumentKeys: ["period"], resultShape: "object", recordCount: 1 },
    ...over,
  };
}

/** GOV-01: seleciona 2 de 3 tools e monta o pacote candidato. */
function packageFrom(listed: any[], selected = ["fixture_list_costs", "fixture_get_budget"], evOver: Partial<Evidence> = {}): PackageFiles {
  const tools = listed
    .filter((t) => selected.includes(t.name))
    .map((t) => {
      const contract = contractFromListedTool(t, "2026-12-08T09:00:00.000Z", "1.0.0");
      return {
        exposedName: "finops_" + t.name.replace(/^fixture_/, ""),
        purpose: t.description,
        operation: classifyOperation(contract.annotations),
        contract,
        tests: [{ name: "smoke", arguments: t.name === "fixture_get_budget" ? { budgetId: "b1" } : { period: "2026-11" }, expectation: "isError=false" }],
        evidence: [evidenceFor(digest(contract), t.name, evOver)],
      };
    });
  const input: BuildInput = {
    integrationId: "example.gov-fixture",
    title: "Fixture de governança (sintética)",
    source: { kind: "mcp", serverName: "tesseract-gov-fixture", serverVersion: "1.0.0" },
    transport: "stdio",
    endpointRef: "gov-fixture",
    credentialRef: "none",
    decision: { kind: "accepted-locally", scope: "local", by: "teste", at: "2026-12-08T11:00:00.000Z", rationale: "Fixture sintética." },
    generatedAt: "2026-12-08T11:00:00.000Z",
    policy: { schemaVersion: "0.1.0", operationMode: "read-only", maxCallsPerMinute: 30, timeoutMs: 5000, argumentValidation: "strict-input-schema" },
    limitations: ["Evidência sintética: valida engenharia, não aprova produção."],
    tools,
  };
  return buildPackage(input);
}

let dir: string;
beforeEach(() => (dir = mkdtempSync(join(tmpdir(), "gov-"))));
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("GOV-01 · descoberta, seleção e exportação", () => {
  it("fixture anuncia três tools; duas viram candidatas; a terceira fica fora da allowlist", async () => {
    const { listed } = await discover();
    expect(listed.map((t) => t.name).sort()).toEqual(["fixture_delete_tag", "fixture_get_budget", "fixture_list_costs"]);
    const files = packageFrom(listed);
    const manifest = JSON.parse(files.get("manifest.json")!);
    expect(manifest.tools.map((t: any) => t.exposedName)).toEqual(["finops_get_budget", "finops_list_costs"]);
    expect(JSON.stringify(manifest)).not.toContain("fixture_delete_tag");
    expect(validatePackage(files)).toMatchObject({ ok: true });
  });

  it("anotação destrutiva é classificada como escrita; sem anotação, desconhecida", () => {
    expect(classifyOperation({ readOnlyHint: false, destructiveHint: true })).toBe("write");
    expect(classifyOperation({})).toBe("unknown");
    expect(classifyOperation(undefined)).toBe("unknown");
    expect(classifyOperation({ readOnlyHint: true, destructiveHint: false })).toBe("read");
  });

  it("montagem é determinística: mesma entrada, mesmos bytes e mesmo ZIP", async () => {
    const { listed } = await discover();
    const a = packageFrom(listed);
    const b = packageFrom(listed);
    expect([...a.entries()]).toEqual([...b.entries()]);
    expect(writeZip(a, "pkg").equals(writeZip(b, "pkg"))).toBe(true);
    expect(readZip(writeZip(a, "pkg"))).toEqual(a);
  });
});

describe("GOV-02 · consumidor de referência aplica a allowlist", () => {
  it("lista somente as duas tools e nega chamada direta à terceira", async () => {
    const { listed, client: downstream, fx } = await discover();
    const files = packageFrom(listed);
    const consumer = await createReferenceConsumer({ files, admission: testPolicy, downstream, state: new RevocationStore(dir), now: () => NOW });
    const c = await connect(consumer.server);
    expect((await c.listTools()).tools.map((t) => t.name).sort()).toEqual(["finops_get_budget", "finops_list_costs"]);
    const direct = await c.callTool({ name: "fixture_delete_tag", arguments: { resourceId: "x", tag: "y" } });
    expect(direct.isError).toBe(true);
    const exposedTry = await c.callTool({ name: "finops_delete_tag", arguments: {} });
    expect(exposedTry.isError).toBe(true);
    expect(fx.calls.some((x) => x.name === "fixture_delete_tag")).toBe(false);
    const ok = await c.callTool({ name: "finops_list_costs", arguments: { period: "2026-11" } });
    expect(ok.isError).toBeFalsy();
    const bad = await c.callTool({ name: "finops_list_costs", arguments: { period: "novembro" } });
    expect(bad.isError).toBe(true);
    expect(fx.calls.filter((x) => x.name === "fixture_list_costs")).toHaveLength(1);
  });

  it("falha no downstream é explícita e não é repetida automaticamente", async () => {
    const { listed, client: downstream, fx } = await discover({ failCosts: true });
    const consumer = await createReferenceConsumer({ files: packageFrom(listed), admission: testPolicy, downstream, state: new RevocationStore(dir), now: () => NOW });
    const c = await connect(consumer.server);
    const r = await c.callTool({ name: "finops_list_costs", arguments: { period: "2026-11" } });
    expect(r.isError).toBe(true);
    expect(fx.calls).toHaveLength(1);
  });
});

describe("GOV-03 · candidato não é aprovação", () => {
  it("o formato não tem estado corporativo e a decisão é sempre local", async () => {
    const { listed } = await discover();
    const manifest = JSON.parse(packageFrom(listed).get("manifest.json")!);
    expect(manifest.lifecycle).toBe("candidate");
    expect(manifest.decision.scope).toBe("local");
    manifest.lifecycle = "approved";
    const files = packageFrom(listed);
    files.set("manifest.json", JSON.stringify(manifest));
    expect(validatePackage(files).ok).toBe(false);
  });

  it("política que exige evidência real recusa pacote só com evidência sintética", async () => {
    const { listed } = await discover();
    const r = verifyAdmission(packageFrom(listed), { ...testPolicy, requireRealEvidence: true, allowedEnvironments: ["synthetic", "real-authorized"] }, NOW);
    expect(r.ok).toBe(false);
    expect(r.findings.some((f) => /evidência real/.test(f.message))).toBe(true);
  });
});

describe("GOV-04 · mudanças e inconsistências bloqueiam a admissão", () => {
  it("contrato alterado sem atualizar o digest", async () => {
    const { listed } = await discover();
    const files = packageFrom(listed);
    const c = JSON.parse(files.get("contracts/finops_list_costs.json")!);
    c.inputSchema.properties.extra = { type: "string" };
    files.set("contracts/finops_list_costs.json", JSON.stringify(c));
    const r = validatePackage(files);
    expect(r.ok).toBe(false);
    expect(r.stages.integridade).toBe(false);
  });

  it("schema drift no downstream bloqueia a tool afetada no consumidor", async () => {
    const original = await discover();
    const files = packageFrom(original.listed);
    const drifted = await discover({ driftedCosts: true });
    const store = new RevocationStore(dir);
    const consumer = await createReferenceConsumer({ files, admission: testPolicy, downstream: drifted.client, state: store, now: () => NOW });
    expect(consumer.exposedNames()).toEqual(["finops_get_budget"]);
    expect(store.events().some((e) => e.type === "schema-drift" && e.tool === "finops_list_costs")).toBe(true);
  });

  it("evidência de outro contrato, vencida ou reprovada não conta", async () => {
    const { listed } = await discover();
    const foreign = packageFrom(listed, undefined, { contractDigest: "sha256:" + "0".repeat(64) });
    expect(validatePackage(foreign).ok).toBe(false);
    const old = packageFrom(listed, undefined, { observedAt: "2026-01-01T00:00:00.000Z" });
    expect(verifyAdmission(old, testPolicy, NOW).ok).toBe(false);
    const failed = packageFrom(listed, undefined, { result: "fail" });
    expect(verifyAdmission(failed, testPolicy, NOW).ok).toBe(false);
  });

  it("pacote inválido, referência ausente, tool de escrita e integração desconhecida são recusados", async () => {
    const { listed, client } = await discover();
    const missing = packageFrom(listed);
    missing.delete("policies/read-only.json");
    expect(validatePackage(missing).ok).toBe(false);
    const write = packageFrom(listed, ["fixture_list_costs", "fixture_delete_tag"]);
    expect(verifyAdmission(write, testPolicy, NOW).findings.some((f) => /não é exponível/.test(f.message))).toBe(true);
    const unknown = verifyAdmission(packageFrom(listed), { ...testPolicy, allowedIntegrations: ["example.outra"] }, NOW);
    expect(unknown.ok).toBe(false);
    await expect(
      createReferenceConsumer({ files: write, admission: testPolicy, downstream: client, state: new RevocationStore(dir), now: () => NOW }),
    ).rejects.toThrow(/não admitido/);
    const traversal = packageFrom(listed);
    traversal.set("../fora.json", "{}");
    expect(validatePackage(traversal).stages.seguranca).toBe(false);
    const remoteRef = packageFrom(listed);
    const c = JSON.parse(remoteRef.get("contracts/finops_get_budget.json")!);
    c.inputSchema.properties.x = { $ref: "https://exemplo.invalido/schema.json" };
    remoteRef.set("contracts/finops_get_budget.json", JSON.stringify(c));
    expect(validatePackage(remoteRef).findings.some((f) => /Referência externa/.test(f.message))).toBe(true);
  });

  it("nome exposto duplicado (colisão) é recusado", async () => {
    const { listed } = await discover();
    const files = packageFrom(listed);
    const m = JSON.parse(files.get("manifest.json")!);
    m.tools[1].exposedName = m.tools[0].exposedName;
    files.set("manifest.json", JSON.stringify(m));
    expect(validatePackage(files).findings.some((f) => /duplicado/.test(f.message))).toBe(true);
  });
});

describe("GOV-05 · validação e montagem manual com o Tesseract desligado", () => {
  it("a CLI valida pasta e ZIP e preenche digests de pacote escrito à mão", async () => {
    const { listed } = await discover();
    const files = packageFrom(listed);
    const pkgDir = join(dir, "pkg");
    writePackageDir(pkgDir, files);
    expect(cli(["validate", pkgDir])).toBe(0);
    // montagem manual: o analista edita o contrato e roda assemble
    const m = JSON.parse(files.get("manifest.json")!);
    m.tools.forEach((t: any) => (t.contractDigest = "sha256:" + "f".repeat(64)));
    writePackageDir(pkgDir, new Map([["manifest.json", JSON.stringify(m)]]));
    expect(cli(["validate", pkgDir])).toBe(1);
    expect(cli(["assemble", pkgDir])).toBe(0);
    expect(cli(["validate", pkgDir])).toBe(0);
    const zip = join(dir, "pkg.zip");
    expect(cli(["zip", pkgDir, zip])).toBe(0);
    const policy = join(dir, "admissao.json");
    writePackageDir(dir, new Map([["admissao.json", JSON.stringify(testPolicy)]]));
    expect(cli(["verify", zip, "--policy", policy, "--now", NOW.toISOString()])).toBe(0);
    expect(readPackage(zip).get("manifest.json")).toBe(readPackage(pkgDir).get("manifest.json"));
  });

  it("vetores de conformidade do digest canônico", () => {
    const vectors = JSON.parse(readFileSync(new URL("../../capabilities/examples/conformance/vectors.json", import.meta.url), "utf8"));
    for (const v of vectors.vectors) expect(digest(v.input), v.name).toBe(v.digest);
  });
});

describe("GOV-06 · revogação no consumidor de teste", () => {
  it("bloqueia listagem e execução sem reiniciar; reinício não reativa; reativação é explícita", async () => {
    const { listed, client } = await discover();
    const files = packageFrom(listed);
    const store = new RevocationStore(dir);
    const consumer = await createReferenceConsumer({ files, admission: testPolicy, downstream: client, state: store, now: () => NOW });
    const c = await connect(consumer.server);
    store.revoke("finops_list_costs", "teste de revogação");
    expect((await c.listTools()).tools.map((t) => t.name)).toEqual(["finops_get_budget"]);
    expect((await c.callTool({ name: "finops_list_costs", arguments: { period: "2026-11" } })).isError).toBe(true);
    // "reload": novo consumidor com o mesmo estado continua bloqueado
    const again = await createReferenceConsumer({ files, admission: testPolicy, downstream: client, state: new RevocationStore(dir), now: () => NOW });
    expect(again.exposedNames()).toEqual(["finops_get_budget"]);
    store.revoke("example.gov-fixture", "revogação da integração inteira");
    expect((await c.listTools()).tools).toEqual([]);
    store.reactivate("example.gov-fixture", "fim do incidente");
    store.reactivate("finops_list_costs", "revalidado");
    expect((await c.listTools()).tools).toHaveLength(2);
    expect(store.events().map((e) => e.type)).toEqual(expect.arrayContaining(["revoked", "reactivated", "call-denied"]));
  });
});

describe("GOV-07 · exportação sanitizada", () => {
  it("segredos, headers, caminhos privados e tokens no pacote reprovam a validação", async () => {
    const { listed } = await discover();
    for (const leak of [
      "Bearer abcdefghijklmnopqrstuvwxyz012345",
      "C:\\Users\\fulano\\token.txt",
      "ghp_" + "a".repeat(36),
      "client_secret=abc123xyz",
      "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U",
    ]) {
      const files = packageFrom(listed);
      const m = JSON.parse(files.get("manifest.json")!);
      m.description = leak;
      files.set("manifest.json", JSON.stringify(m));
      expect(validatePackage(files).stages.seguranca, leak).toBe(false);
    }
  });

  it("pacote gerado não contém resposta bruta nem valores do resultado", async () => {
    const { listed } = await discover();
    const all = [...packageFrom(listed).values()].join("\n");
    expect(all).not.toContain("GOV_FIXTURE_SYNTHETIC");
    expect(all).not.toMatch(/"amount"/);
  });
});

describe("GOV-08 · documentação de transferência e consumo", () => {
  it("runbook, README de consumo e consumidor documentados; integração corporativa pendente", () => {
    const runbook = readFileSync(new URL("../../docs/runbooks/esteira-manual-de-capacidades.md", import.meta.url), "utf8");
    expect(runbook).toMatch(/pendente/i);
    expect(runbook).toMatch(/capability -- validate/);
    const readme = readFileSync(new URL("../../capabilities/reference-consumer/README.md", import.meta.url), "utf8");
    expect(readme).toMatch(/não é gateway de produção/i);
  });
});
