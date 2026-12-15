import { describe, expect, it } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createGovFixtureServer } from "../fixtures/gov-three-tools-server.js";
import { GovernanceService, stateOf, summarizeResult } from "../../src/server/governance/service.js";
import { validatePackage, verifyAdmission } from "../../src/capabilities/package.js";
import { readZip, writeZip } from "../../src/capabilities/zip.js";

const CONN = "6f1d2c3b-4a5e-4f60-8a7b-9c0d1e2f3a4b";

async function listed(drift = false) {
  const fx = createGovFixtureServer({ driftedCosts: drift });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await fx.server.connect(a);
  const c = new Client({ name: "t", version: "1" });
  await c.connect(b);
  return (await c.listTools()).tools;
}

function service() {
  let t = Date.parse("2026-12-09T10:00:00Z");
  return new GovernanceService(join(mkdtempSync(join(tmpdir(), "gov-svc-")), "governance.json"), () => new Date((t += 1000)));
}

describe("Homologação — ciclo local", () => {
  it("descoberta → candidato → evidência → decisão local → exportação validada", async () => {
    const g = service();
    g.recordDiscovery({ connectionId: CONN, connectionName: "Fixture", transport: "stdio", tools: await listed() });
    expect(() =>
      g.create({ connectionId: CONN, integrationId: "example.fixture", title: "X", tools: [{ sourceName: "fixture_delete_tag", exposedName: "finops_delete_tag" }] }),
    ).toThrow(/não é leitura confirmada/);
    const c = g.create({
      connectionId: CONN,
      integrationId: "example.fixture",
      title: "Custos e orçamento (fixture)",
      tools: [
        { sourceName: "fixture_list_costs", exposedName: "finops_list_costs" },
        { sourceName: "fixture_get_budget", exposedName: "finops_get_budget" },
      ],
    });
    expect(c.state).toBe("em-avaliacao");
    expect(() => g.decide(c.id, { kind: "accepted-locally", by: "analista", rationale: "sem teste ainda" })).toThrow(/teste aprovado/);
    expect(() => g.export(c.id, {})).toThrow(/Exportação exige/);
    for (const sourceName of ["fixture_list_costs", "fixture_get_budget"])
      g.addEvidence(c.id, { sourceName, result: "pass", durationMs: 10, argumentKeys: ["period"], summary: { resultShape: "object(rows)", recordCount: 1 }, environment: "engineering", origin: "live" });
    expect(g.list()[0].state).toBe("validada");
    expect(g.decide(c.id, { kind: "accepted-locally", by: "analista", rationale: "Atende consulta de custos." }).state).toBe("candidata");
    const { files, root } = g.export(c.id, { transport: "stdio" });
    expect(g.list()[0].state).toBe("exportada");
    const zip = readZip(writeZip(files, root));
    expect(validatePackage(zip).ok).toBe(true);
    expect(verifyAdmission(zip, { schemaVersion: "0.1.0", requireRealEvidence: false, maxEvidenceAgeDays: 30, allowedEnvironments: ["engineering"] }, new Date("2026-12-10T00:00:00Z")).ok).toBe(true);
    expect(verifyAdmission(zip, { schemaVersion: "0.1.0", requireRealEvidence: true, maxEvidenceAgeDays: 30, allowedEnvironments: ["engineering", "real-authorized"] }, new Date("2026-12-10T00:00:00Z")).ok).toBe(false);
    const manifest = JSON.parse(zip.get("manifest.json")!);
    expect(manifest.tools.map((t: any) => t.sourceName).sort()).toEqual(["fixture_get_budget", "fixture_list_costs"]);
  });

  it("redescoberta com schema alterado invalida o candidato (falha antiga não vira sucesso)", async () => {
    const g = service();
    g.recordDiscovery({ connectionId: CONN, connectionName: "Fixture", tools: await listed() });
    const c = g.create({ connectionId: CONN, integrationId: "example.fixture", title: "X", tools: [{ sourceName: "fixture_list_costs", exposedName: "finops_list_costs" }] });
    g.recordDiscovery({ connectionId: CONN, connectionName: "Fixture", tools: await listed() });
    expect(g.list()[0].state).toBe("em-avaliacao"); // mesmo schema: contrato estável
    g.recordDiscovery({ connectionId: CONN, connectionName: "Fixture", tools: await listed(true) });
    const s = g.list()[0];
    expect(s.state).toBe("invalidada");
    expect(s.reasons.join(" ")).toMatch(/mudou de contrato/);
    expect(() => g.addEvidence(c.id, { sourceName: "fixture_list_costs", result: "pass", durationMs: 1, argumentKeys: [], environment: "engineering", origin: "live" })).toThrow(/contrato mudou/);
  });

  it("evidência nunca guarda valores do resultado", () => {
    const r = summarizeResult({ content: [{ type: "text", text: JSON.stringify({ rows: [{ amount: "1234.56", token: "x" }] }) }] });
    expect(JSON.stringify(r)).not.toContain("1234.56");
    expect(r.recordCount).toBe(1);
  });

  it("suspensão local tem precedência e é reversível", async () => {
    const g = service();
    g.recordDiscovery({ connectionId: CONN, connectionName: "Fixture", tools: await listed() });
    const c = g.create({ connectionId: CONN, integrationId: "example.fixture", title: "X", tools: [{ sourceName: "fixture_get_budget", exposedName: "finops_get_budget" }] });
    expect(g.suspend(c.id, "investigação").state).toBe("suspensa");
    expect(g.suspend(c.id, undefined).state).toBe("em-avaliacao");
    expect(stateOf({ ...c, decision: { kind: "rejected-locally", by: "a", at: "x", rationale: "não atende" } }).state).toBe("rejeitada");
  });
});
