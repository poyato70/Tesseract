# ADR-009 — Identidade separada do ciclo de vida da conexão MCP

- **Estado:** Aceita e implementada (branch `fix/mcp-multiconexao-node-preflight`). **Data:** 2026-12-14.

## Contexto
Dois servidores MCP com o mesmo Service Principal não ficavam conectados juntos. Causa: `POST /api/accesses/:id/connect` abortava o controlador da sessão mesmo para a identidade já ativa, e cada conexão viva herdava o sinal da sessão e do request que a criou.

## Decisão
- Modelo: **Identity** (AccessProfile) → **Credential Reference** (`secretRef` no cofre) → **Authentication Context** (sessão: identidade ativa) → **MCP Server** (McpProfile) → **MCP Connection** (entrada `live`, chave `sessão|perfil`, controlador próprio) → **Tool Invocation** (sinal do request + da conexão).
- Uma conexão só termina por: desconexão explícita, mudança de versão do perfil (`mcp:<id>`), mudança/revogação da identidade (`access:<id>`), troca de identidade na sessão (`retainIdentity`) ou logout.
- Reconectar a mesma identidade é idempotente. Tokens: cache existente do MSAL/aplicação por `accessId`+audience; o secret continua só no cofre e no ambiente do processo stdio que o exige.

## Consequências
Testes: `tests/mcp/mcp-multi-connection.test.ts` (simultaneidade, isolamento, reconexão, revogação, troca de identidade). Pendente: validação com azmcp real.
