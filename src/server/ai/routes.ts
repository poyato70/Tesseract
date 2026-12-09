import type { FastifyInstance } from "fastify";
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
}
