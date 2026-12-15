import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { RequestContext } from "../../shared/contracts.js";
import type { McpRegistry } from "../mcp/registry.js";
import { AppError } from "../errors.js";
import { writeZip } from "../../capabilities/zip.js";
import { GovernanceService, summarizeResult } from "./service.js";

/**
 * Rotas de Homologação. Testes passam pelo gate existente de chamadas MCP
 * (aprovação de tool por sessão, escopo, sanitização); nada aqui chama tool
 * diretamente nem aprova publicação.
 */
export function registerGovernanceRoutes(
  app: FastifyInstance,
  d: { governance: GovernanceService; mcps: McpRegistry; session: (r: any) => unknown; mcpContext: (r: any) => RequestContext },
) {
  const idParam = (r: any) => z.string().uuid().parse(r.params.id);

  app.get("/api/governance", async (r) => {
    d.session(r);
    return { snapshots: d.governance.snapshots(), candidates: d.governance.list() };
  });

  app.post("/api/governance/candidates", async (r) => d.governance.create(r.body));

  app.post("/api/governance/candidates/:id/test", async (r) => {
    const id = idParam(r);
    const input = z
      .object({
        sourceName: z.string().min(1).max(128),
        arguments: z.record(z.string(), z.unknown()),
        environment: z.enum(["engineering", "real-authorized"]).default("engineering"),
        authorizationRef: z.string().max(120).optional(),
      })
      .strict()
      .parse(r.body);
    if (input.environment === "real-authorized" && !input.authorizationRef)
      throw new AppError("invalid_request", "Teste com dados reais exige a referência da autorização (ex.: número do chamado).");
    const { candidate } = d.governance.get(id);
    if (!candidate.tools.some((t) => t.sourceName === input.sourceName)) throw new AppError("invalid_request", "Tool fora deste candidato.");
    const ctx = d.mcpContext(r);
    const started = Date.now();
    let result: any;
    let errorCategory: string | undefined;
    try {
      result = await d.mcps.call(ctx, candidate.connectionId, input.sourceName, input.arguments);
    } catch (e: any) {
      errorCategory = e instanceof AppError ? e.code : "erro";
      // tool não aprovada, credencial, escopo: não vira evidência, volta para a tela com a recuperação
      if (["forbidden", "unauthenticated", "invalid_request", "not_found", "conflict", "unsupported"].includes(errorCategory)) throw e;
    }
    const raw = result?.result ?? result;
    const failed = !!errorCategory || raw?.isError === true;
    return d.governance.addEvidence(id, {
      sourceName: input.sourceName,
      result: errorCategory ? "error" : failed ? "fail" : "pass",
      durationMs: Date.now() - started,
      argumentKeys: Object.keys(input.arguments),
      summary: errorCategory ? { errorCategory } : summarizeResult(raw?.partial ? { content: [] } : raw),
      environment: input.environment,
      origin: "live",
      note: input.authorizationRef ? `Autorização: ${input.authorizationRef}` : undefined,
    });
  });

  app.post("/api/governance/candidates/:id/decision", async (r) => d.governance.decide(idParam(r), r.body));

  app.post("/api/governance/candidates/:id/suspend", async (r) => {
    const { reason } = z.object({ reason: z.string().max(500).optional() }).strict().parse(r.body ?? {});
    return d.governance.suspend(idParam(r), reason);
  });

  app.delete("/api/governance/candidates/:id", async (r) => {
    d.governance.remove(idParam(r));
    return { ok: true };
  });

  app.post("/api/governance/candidates/:id/export", async (r, reply) => {
    const id = idParam(r);
    const { candidate } = d.governance.get(id);
    const profile: any = await d.mcps.get(candidate.connectionId).catch(() => undefined);
    const { files, root } = d.governance.export(id, { preset: profile?.preset, transport: profile?.transport });
    const zip = writeZip(files, root);
    reply.header("Content-Type", "application/zip");
    reply.header("Content-Disposition", `attachment; filename="${root}.zip"`);
    reply.header("Cache-Control", "no-store");
    return reply.send(zip);
  });
}
