import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { RequestContext } from "../../shared/contracts.js";
import { investigationMarkdown } from "../../shared/explorer.js";
import { AppError } from "../errors.js";
import { SYNTHETIC_REQUIRED_TAGS, type ExplorerSource, type InvestigationStore } from "./service.js";

/**
 * Rotas do FinOps Explorer. A fonte é sempre explícita (`source=synthetic|azure`);
 * não existe fallback silencioso. Somente leitura: nenhuma rota escreve em fonte.
 */
export function registerExplorerRoutes(
  app: FastifyInstance,
  d: { sources: Record<"synthetic" | "azure", ExplorerSource>; investigations: InvestigationStore; session: (r: any) => unknown; context: (r: any) => RequestContext; syntheticContext: (r: any) => RequestContext },
) {
  const pick = (r: any) => {
    const q = z.object({ source: z.enum(["synthetic", "azure"]), node: z.string().max(1000).optional(), requiredTags: z.string().max(500).optional() }).parse(r.query);
    const ctx = q.source === "synthetic" ? d.syntheticContext(r) : d.context(r);
    return { q, ctx, src: d.sources[q.source] };
  };
  app.get("/api/explorer/children", async (r) => {
    const { q, ctx, src } = pick(r);
    return { source: src.id, origin: src.id === "synthetic" ? "synthetic" : "live", nodes: await src.children(ctx, q.node) };
  });
  app.get("/api/explorer/overlay", async (r) => {
    const { q, ctx, src } = pick(r);
    if (!q.node) throw new AppError("invalid_request", "Informe o nó.");
    const tags = q.requiredTags ? q.requiredTags.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 20) : SYNTHETIC_REQUIRED_TAGS;
    return src.overlay(ctx, q.node, tags);
  });

  app.get("/api/explorer/investigations", async (r) => {
    d.session(r);
    return d.investigations.list();
  });
  app.post("/api/explorer/investigations", async (r) => d.investigations.create(r.body));
  app.post("/api/explorer/investigations/:id/items", async (r) => d.investigations.addItem(z.string().uuid().parse((r.params as any).id), r.body));
  app.post("/api/explorer/investigations/:id/items/:item", async (r) =>
    d.investigations.resolve(z.string().uuid().parse((r.params as any).id), z.string().uuid().parse((r.params as any).item), r.body),
  );
  app.delete("/api/explorer/investigations/:id", async (r) => {
    d.investigations.remove(z.string().uuid().parse((r.params as any).id));
    return { ok: true };
  });
  app.get("/api/explorer/investigations/:id/export", async (r, reply) => {
    d.session(r);
    const inv = d.investigations.get(z.string().uuid().parse((r.params as any).id));
    const format = z.enum(["md", "json"]).default("md").parse((r.query as any).format);
    reply.header("Cache-Control", "no-store");
    reply.header("Content-Disposition", `attachment; filename="investigacao-${inv.id.slice(0, 8)}.${format}"`);
    if (format === "json") {
      reply.header("Content-Type", "application/json; charset=utf-8");
      return reply.send(JSON.stringify({ schemaVersion: "0.1.0", ...inv }, null, 2));
    }
    reply.header("Content-Type", "text/markdown; charset=utf-8");
    return reply.send(investigationMarkdown(inv));
  });
}
