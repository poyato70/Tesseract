# ADR-008 — Tess usa o provedor de IA existente com contrato WorkspaceContext v1

- **Estado:** Proposta. **Data:** 2026-12-14. **Relaciona:** ADR-006 (fronteira de IA).

## Contexto
A Assistência de IA (`src/server/ai/provider.ts`) tem um provedor único configurado em Configurações e finalidades fixas. Pede-se um assistente (Tess) que entenda a tela atual sem nova configuração de modelos e sem expor segredos.

## Decisão
1. Tess chama o mesmo `AiProvider`. Nova finalidade `explain-context` (somente leitura). Ações efetivas continuam nos endpoints existentes, com confirmação e auditoria.
2. O frontend monta um `WorkspaceContext` a partir do **estado autorizado** da aplicação (não do DOM nem de screenshots). O servidor **revalida e reduz** o contexto antes de enviá-lo ao modelo.
3. Conteúdo de logs, respostas de tools e documentação externa vai em campo `untrustedExcerpts[]`, delimitado, e o prompt de sistema declara que não carrega instruções.

```ts
type WorkspaceContextV1 = {
  version: 1;
  route: string;                   // ex.: "/engenharia/integracoes/abc/testar"
  screen: { id: string; title: string; purpose: string };
  workspace?: { id: string; name: string };
  selection?: { kind: "mcp"|"tool"|"capability"|"resource"|"activity"|"policy"; id: string; label: string };
  filters?: Record<string, string>;
  operationalState?: { identity?: { name: string; kind: "user"|"application" }; mcpConnected?: number; alerts?: string[] };
  investigation?: { activityId: string; step?: string };
  errors?: { code: string; message: string }[];   // mensagens já saneadas pelo AppError
  docs?: { title: string; path: string }[];
  availableActions?: { id: string; label: string; requiresConfirmation: boolean }[];
  untrustedExcerpts?: { source: string; text: string }[]; // truncado, marcado não confiável
};
```
Proibido em qualquer campo: client secrets, tokens, chaves, cabeçalhos `Authorization`/cookies, `tenantId`/`clientId` completos, payloads integrais. O redator do servidor remove chaves por nome e padrões (JWT, `Bearer`, GUID de segredo) e rejeita contexto > 16 KB.

## Consequências
- Teste de redaction obrigatório; contexto exibido ao usuário como chips antes do envio.
- Sem provedor configurado, Tess aparece indisponível; nenhuma chamada é feita.
