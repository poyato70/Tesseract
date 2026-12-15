/**
 * Fronteira de IA (ADR-006). A rota MCP/API não depende de nenhum provedor aqui.
 *
 * Nenhum cliente para endpoint corporativo é implementado sem contrato confirmado
 * (pendência IA-01). Credenciais de aplicação, por si só, não habilitam inferência.
 * O stub determinístico só existe em teste e é rotulado.
 */
export type AiProviderState =
  | { kind: "unavailable"; reason: string }
  | { kind: "pending-configuration"; route: AiRoute; missing: string[] }
  | { kind: "configured"; route: AiRoute; label: string }
  | { kind: "test-stub"; label: string };

/** Rotas corporativas possíveis. Condicionais e não sequenciais. */
export type AiRoute = "hosted-agent" | "custom-agent-corporate-inference";

export type AiRequest = { purpose: "explain-result" | "compare-tools" | "draft-spec" | "explain-context"; input: string; requester: string };
export type AiResponse = { text: string; provider: string; untrusted: true };

export interface AiProvider {
  state(): AiProviderState;
  /** Nunca executa tool, nunca escreve, nunca aprova. Saída é dado não confiável. */
  complete(req: AiRequest, signal?: AbortSignal): Promise<AiResponse>;
}

/** Requisitos que precisam estar confirmados para sair de "configuração pendente". */
export const AI_REQUIREMENTS = [
  "Contrato da API ou interface de agente",
  "Registro no catálogo de IA, API e aplicação",
  "Identidade técnica da aplicação",
  "Identidade do solicitante propagada e auditada",
  "Autorização downstream por usuário e escopo",
  "Quota e cobrança",
  "Residência e classificação de dados",
  "Auditoria",
] as const;

export class UnconfiguredAiProvider implements AiProvider {
  constructor(private route?: AiRoute) {}
  state(): AiProviderState {
    return this.route
      ? { kind: "pending-configuration", route: this.route, missing: [...AI_REQUIREMENTS] }
      : { kind: "unavailable", reason: "Nenhuma rota de IA corporativa foi autorizada. O Tesseract funciona integralmente sem IA." };
  }
  async complete(): Promise<AiResponse> {
    throw Object.assign(new Error("Assistência de IA indisponível: rota corporativa não configurada (pendência IA-01)."), { code: "unsupported" });
  }
}

/** SOMENTE TESTE. Resposta determinística e rotulada; nunca usada em execução normal. */
export class DeterministicTestStub implements AiProvider {
  state(): AiProviderState {
    return { kind: "test-stub", label: "Stub determinístico de teste (sem modelo)" };
  }
  async complete(req: AiRequest): Promise<AiResponse> {
    return { text: `[stub de teste] ${req.purpose}: ${req.input.length} caracteres recebidos.`, provider: "test-stub", untrusted: true };
  }
}

export function providerFromEnv(env: Record<string, string | undefined> = process.env): AiProvider {
  const route = env.TESSERACT_AI_ROUTE;
  if (route === "hosted-agent" || route === "custom-agent-corporate-inference") return new UnconfiguredAiProvider(route);
  return new UnconfiguredAiProvider();
}
