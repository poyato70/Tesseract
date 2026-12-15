# ADR-006 — IA opcional atrás de uma fronteira de provedor

- **Estado:** Aceita. A escolha do provedor corporativo está pendente (registro IA-01).
- **Data:** 2026-12-09.

## Decisão

- A aplicação expõe uma interface `AiProvider` (`src/server/ai/provider.ts`) com estados **indisponível**, **configuração pendente**, **configurado** e **stub de teste**.
- Caminhos corporativos possíveis: (a) agente hospedado na plataforma de IA corporativa, consumido por interface de agente autorizada; (b) agente customizado consumindo inferência corporativa pela rota aprovada. São condicionais e **não** são etapas em sequência.
- Nenhum cliente para endpoint interno é escrito sem contrato confirmado. Credenciais de aplicação, por si só, não habilitam inferência.
- O stub determinístico só existe em teste e é rotulado como tal.
- A IA não aprova publicação, não resolve autorização e não executa escrita. Saídas de tools, prompts, resources e agentes são **dados não confiáveis**.
- A funcionalidade de chat existente (Copilot SDK com a conta do próprio usuário) é preservada, marcada como "assistência pessoal opcional" e não é requisito de nenhuma jornada.
