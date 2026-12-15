import type { FastifyInstance } from "fastify";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID, createHash } from "node:crypto";
import { z } from "zod";
import { allocate, compareScenarios, RuleSetError } from "../../allocation/engine.js";
import { CsvError, parseCostCsv } from "../../allocation/csv.js";
import { AppError } from "../errors.js";
import { resolveTesseractDataDirectory } from "../storage/data-directory.js";

/**
 * Advisor de alocação: cálculo e simulação locais (lógica em src/allocation).
 * Nenhuma rota escreve em fonte externa nem altera tags, orçamento ou rateio oficial.
 * Decisões ficam num arquivo local e valem só como registro de engenharia.
 */
type Decision = { id: string; at: string; by: string; kind: "accept" | "reject"; rationale: string; datasetDigest: string; currentRuleSet: string; proposedRuleSet: string };

export function registerAllocationRoutes(app: FastifyInstance, d: { session: (r: any) => unknown; file?: string }) {
  const file = d.file ?? resolveTesseractDataDirectory("Tesseract", "allocation-decisions.json");
  const load = (): { schemaVersion: "0.1.0"; decisions: Decision[] } => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { schemaVersion: "0.1.0", decisions: [] });
  const wrap = <T>(fn: () => T) => {
    try {
      return fn();
    } catch (e: any) {
      if (e instanceof RuleSetError || e instanceof CsvError) throw new AppError("invalid_request", e.message);
      if (e?.name === "ZodError") throw new AppError("invalid_request", "Entrada inválida: " + e.issues?.slice(0, 3).map((i: any) => `${i.path.join(".")} ${i.message}`).join("; "));
      throw e;
    }
  };

  /** Exemplo SINTÉTICO (examples/allocation), para conhecer o fluxo. */
  app.get("/api/allocation/example", async (r) => {
    d.session(r);
    const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "examples", "allocation");
    return {
      label: "Exemplo sintético",
      csv: readFileSync(join(dir, "custos-sinteticos.csv"), "utf8"),
      current: JSON.parse(readFileSync(join(dir, "regras-atuais.json"), "utf8")),
      proposed: JSON.parse(readFileSync(join(dir, "regras-propostas.json"), "utf8")),
    };
  });
  app.post("/api/allocation/parse-csv", { bodyLimit: 20 * 1024 * 1024 }, async (r) => {
    d.session(r);
    const { csv } = z.object({ csv: z.string().max(20 * 1024 * 1024) }).strict().parse(r.body);
    return wrap(() => parseCostCsv(csv, "imported"));
  });
  app.post("/api/allocation/run", { bodyLimit: 20 * 1024 * 1024 }, async (r) => {
    d.session(r);
    const { dataset, rules } = z.object({ dataset: z.unknown(), rules: z.unknown() }).strict().parse(r.body);
    return wrap(() => allocate(dataset, rules));
  });
  app.post("/api/allocation/compare", { bodyLimit: 20 * 1024 * 1024 }, async (r) => {
    d.session(r);
    const { dataset, current, proposed } = z.object({ dataset: z.unknown(), current: z.unknown(), proposed: z.unknown() }).strict().parse(r.body);
    return wrap(() => compareScenarios(dataset, current, proposed));
  });
  app.get("/api/allocation/decisions", async (r) => {
    d.session(r);
    return load().decisions;
  });
  app.post("/api/allocation/decisions", async (r) => {
    d.session(r);
    const input = z
      .object({
        by: z.string().min(1).max(120),
        kind: z.enum(["accept", "reject"]),
        rationale: z.string().min(5).max(2000),
        datasetDigest: z.string().regex(/^sha256:[0-9a-f]{64}$/),
        currentRuleSet: z.string().max(120),
        proposedRuleSet: z.string().max(120),
      })
      .strict()
      .parse(r.body);
    const s = load();
    const decision: Decision = { id: randomUUID(), at: new Date().toISOString(), ...input };
    s.decisions.push(decision);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file + ".tmp", JSON.stringify(s, null, 2));
    renameSync(file + ".tmp", file);
    return decision;
  });
  /** Artefato portável: entradas, regras, versão, resultado, evidências e decisão. */
  app.post("/api/allocation/export", { bodyLimit: 20 * 1024 * 1024 }, async (r, reply) => {
    d.session(r);
    const { dataset, current, proposed, decisionId } = z.object({ dataset: z.unknown(), current: z.unknown(), proposed: z.unknown().optional(), decisionId: z.string().uuid().optional() }).strict().parse(r.body);
    const result = wrap(() => (proposed ? compareScenarios(dataset, current, proposed) : { current: allocate(dataset, current) }));
    const decision = decisionId ? load().decisions.find((x) => x.id === decisionId) : undefined;
    const artifact = {
      schemaVersion: "0.1.0",
      kind: "tesseract.allocation-simulation",
      generatedAt: new Date().toISOString(),
      notice: "Simulação local. Não é rateio oficial, não altera fontes e as regras não são oficiais.",
      inputs: { dataset, rules: { current, ...(proposed ? { proposed } : {}) } },
      result,
      evidence: { datasetDigest: (result as any).current.datasetDigest, engine: "src/allocation/engine.ts", reproduce: "npm run allocation -- run --data <dados> --rules <regras>" },
      decision: decision ?? null,
    };
    const body = JSON.stringify(artifact, null, 2);
    reply.header("Content-Type", "application/json; charset=utf-8");
    reply.header("Content-Disposition", `attachment; filename="alocacao-${createHash("sha256").update(body).digest("hex").slice(0, 8)}.json"`);
    reply.header("Cache-Control", "no-store");
    return reply.send(body);
  });
}
