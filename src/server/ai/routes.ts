import type { FastifyInstance } from "fastify";
import { sanitizeWorkspaceContext } from "./workspace-context.js";
import { AI_REQUIREMENTS, providerFromEnv, type AiProvider } from "./provider.js";

/** Estado da fronteira de IA, para a tela Configurações → Assistência de IA. */
export function registerAiRoutes(app: FastifyInstance, d: { session: (r: any) => unknown; provider?: AiProvider }) {
  const provider = d.provider ?? providerFromEnv();
  app.get("/api/ai/status", async (r) => {
    d.session(r);
    return {
      state: provider.state(),
      requirements: AI_REQUIREMENTS,
      personalAssistant: "O chat com GitHub Copilot usa a conta pessoal do próprio usuário. É assistência opcional e não é requisito de nenhuma jornada.",
      guarantees: [
        "A rota MCP/API funciona sem IA.",
        "A IA não aprova publicação, não resolve autorização e não executa escrita.",
        "Saídas de tools, prompts, resources e agentes são tratadas como dados não confiáveis.",
      ],
    };
  });

  /** Tess contextual: explica a tela atual. Contexto reduzido e sem segredos (ADR-008). */
  app.post("/api/ai/explain", async (r, reply) => {
    d.session(r);
    let ctx;
    try {
      ctx = sanitizeWorkspaceContext((r.body as any)?.context);
    } catch {
      return reply.code(400).send({ error: "Contexto inválido." });
    }
    const st = provider.state();
    if (st.kind === "unavailable" || st.kind === "pending-configuration")
      return reply.code(503).send({ state: st, context: ctx, error: "Assistência de IA indisponível: nenhuma rota corporativa configurada." });
    try {
      const res = await provider.complete({ purpose: "explain-context", input: JSON.stringify(ctx), requester: "workspace" });
      return { ...res, context: ctx };
    } catch (e: any) {
      return reply.code(503).send({ state: st, context: ctx, error: String(e?.message || "Falha no provedor de IA.").slice(0, 200) });
    }
  });
}
