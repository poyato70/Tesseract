/**
 * Regenera capabilities/examples/pacote-fixture/ a partir da fixture MCP sintética
 * (tests/fixtures/gov-three-tools-server.ts): descobre 3 tools, seleciona as 2 de
 * leitura e monta o pacote v0.1 com evidência SINTÉTICA. Determinístico.
 *   npx tsx capabilities/examples/build-example.ts
 * O pacote serve para demonstrar validate/verify sem o Tesseract; não aprova nada.
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createGovFixtureServer } from "../../tests/fixtures/gov-three-tools-server.js";
import { buildPackage, classifyOperation, contractFromListedTool, digest, validatePackage } from "../../src/capabilities/package.js";
import { writePackageDir } from "../../src/capabilities/files.js";

const out = join(dirname(fileURLToPath(import.meta.url)), "pacote-fixture");
const fx = createGovFixtureServer();
const [a, b] = InMemoryTransport.createLinkedPair();
await fx.server.connect(a);
const client = new Client({ name: "build-example", version: "1" });
await client.connect(b);
const listed = (await client.listTools()).tools;
const tools = listed
  .filter((t) => t.name !== "fixture_delete_tag")
  .map((t) => {
    const contract = contractFromListedTool(t as any, "2026-12-08T09:00:00.000Z", "1.0.0");
    const args = t.name === "fixture_get_budget" ? { budgetId: "b1" } : { period: "2026-11" };
    return {
      exposedName: "finops_" + t.name.replace(/^fixture_/, ""),
      purpose: t.description || t.name,
      operation: classifyOperation(contract.annotations),
      contract,
      tests: [{ name: "smoke", arguments: args, expectation: "isError=false" }],
      evidence: [
        {
          schemaVersion: "0.1.0" as const,
          id: `ev-${t.name.replace(/_/g, "-")}-1`,
          sourceName: t.name,
          contractDigest: digest(contract),
          environment: "synthetic" as const,
          origin: "fixture" as const,
          result: "pass" as const,
          observedAt: "2026-12-08T10:00:00.000Z",
          durationMs: 12,
          summary: { argumentKeys: Object.keys(args), resultShape: "object", recordCount: 1 },
        },
      ],
    };
  });
const files = buildPackage({
  integrationId: "example.gov-fixture",
  title: "Fixture de governança (sintética)",
  source: { kind: "mcp", serverName: "tesseract-gov-fixture", serverVersion: "1.0.0" },
  transport: "stdio",
  endpointRef: "gov-fixture",
  credentialRef: "none",
  decision: { kind: "accepted-locally", scope: "local", by: "exemplo", at: "2026-12-08T11:00:00.000Z", rationale: "Exemplo sintético para demonstrar a esteira." },
  generatedAt: "2026-12-08T11:00:00.000Z",
  policy: { schemaVersion: "0.1.0", operationMode: "read-only", maxCallsPerMinute: 30, timeoutMs: 5000, argumentValidation: "strict-input-schema" },
  limitations: ["Evidência sintética: valida engenharia, não aprova produção."],
  tools,
} as any);
const report = validatePackage(files);
if (!report.ok) throw new Error(JSON.stringify(report.findings));
rmSync(out, { recursive: true, force: true });
writePackageDir(out, files);
await client.close();
console.log(`pacote escrito em ${out} (${files.size} arquivos)`);
