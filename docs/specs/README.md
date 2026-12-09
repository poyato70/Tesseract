# Specs da evolução 2.2 e matriz de rastreabilidade

Versão da matriz: 1 (2026-12-09). Baseline: `main` em `f011e0b` (manifesto 2.1.0-rc.1, inalterado).

| Documento | Conteúdo |
|---|---|
| [SPEC-UX-navegacao-e-design-system.md](SPEC-UX-navegacao-e-design-system.md) | UX-01..18, loader, abertura, acessibilidade |
| [SPEC-GOV-capability-governance.md](SPEC-GOV-capability-governance.md) | GOV-01..08, pacote v0.1, digest, consumidor, proposta de loader |
| [SPEC-EXPL-finops-explorer.md](SPEC-EXPL-finops-explorer.md) | EXPL-01..05 |
| [SPEC-ALLOC-cost-allocation-advisor.md](SPEC-ALLOC-cost-allocation-advisor.md) | ALLOC-01..05 |
| [mapa-de-rotas.md](mapa-de-rotas.md) | Rota antiga → canônica |
| [pendencias-externas.md](pendencias-externas.md) | DM-01..08, IA-01 |
| [../adrs/](../adrs/) | ADR-001..006 |

Estados: **PASS** verificado por teste/execução observada; **PARCIAL** lacuna descrita na spec; **BLOCKED** depende de autorização ou acesso externo; **NOT RUN** não executável neste ambiente.

## UX-01..18

Detalhe por item em SPEC-UX. Resumo: PASS UX-02, 03, 04, 05, 06, 08, 11, 12, 13, 14, 15, 17, 18 · PARCIAL UX-01, 07, 09, 10, 16.

## TESS-01..10 (arquitetura v1.1, referência supersedida pela [arquitetura-alvo v2](../arquitetura/arquitetura-alvo-v2.md))

| ID | Requisito | Arquivos / rotas | Teste | Estado |
|---|---|---|---|---|
| TESS-01 | Conectar a MCPs permitidos; endpoint, versão, transporte e identidade visíveis; acesso negado tratado | `src/server/mcp/`, `/engenharia/integracoes/:id` | suíte de conectores existente; E2E m22 #3 | PASS (local); auditoria corporativa: BLOCKED (DM-03) |
| TESS-02 | Inspecionar sem executar | `POST /api/mcp-connections/:id/test` só lista; registro de descoberta não executa | governance-service.test.ts; E2E e22 #5 | PASS |
| TESS-03 | Testes controlados; fixture ≠ real; efeitos colaterais exigem autorização | Evidência `environment`/`origin`; escrita bloqueada no candidato | governance.test.ts, governance-service.test.ts | PASS |
| TESS-04 | Agente FinOps com contrato aprovado, identidade técnica e quotas | `src/server/ai/provider.ts` (fronteira, estado "configuração pendente") | `tests/server/ai-provider.test.ts` | BLOCKED (IA-01) — só a fronteira existe |
| TESS-05 | Comparar e compor; caso de uso rastreável às tools e justificativas | Candidato: tools selecionadas, propósito, decisão com justificativa | governance.test.ts | PASS |
| TESS-06 | Exportar artefatos sem segredos, com contratos, testes, versão e aprovações | Pacote v0.1 | GOV-07 | PASS |
| TESS-07 | Tesseract não ativa tools no MCP FinOps sem gate autorizado | ADR-001; pacote `lifecycle: candidate`, `decision.scope: local` | GOV-03 | PASS |
| TESS-08 | Resultado e atualidade da evidência independentes; falha antiga não vira sucesso | Evidência com `observedAt` e validade; estado derivado | governance.test.ts (expiração, drift) | PASS |
| TESS-09 | Falhas da plataforma de dados testadas em engenharia, sem tomar tráfego operacional | Sem adaptador real; fixture; ADR-001 | — | BLOCKED (DM-04) |
| TESS-10 | Autorização, rastreabilidade e política de rede próprias por rota (MCP e LLM) | Rotas MCP sem LLM; fronteira IA separada; SSRF/allowlist existentes | suíte de segurança existente (sessão, preflight, conectores) | PASS (local); controle corporativo BLOCKED (DM-02, DM-03, IA-01) |

## EXPL, ALLOC, GOV

| Grupo | PASS | BLOCKED | Spec |
|---|---|---|---|
| EXPL-01..05 | 01, 02, 03, 04 | 05 (fonte real sem credencial autorizada) | SPEC-EXPL |
| ALLOC-01..05 | 01–05 | — | SPEC-ALLOC |
| GOV-01..08 | 01–08 | — | SPEC-GOV |

## CONT — continuidade sem Tesseract

| ID | Critério | Evidência | Estado |
|---|---|---|---|
| CONT-01 | Montar e validar pacote com Tesseract desligado | `capability validate/verify` sobre `capabilities/examples/pacote-fixture` sem nenhum processo do Tesseract (relatório da evolução) | PASS |
| CONT-02 | Consumir no runtime de referência | Cliente MCP genérico → consumidor de referência → fixture: lista 2, nega a 3ª e a chamada direta | PASS |
| CONT-03 | Reproduzir cálculos de alocação por script | `allocation run/compare` com os exemplos | PASS |
| CONT-04 | Revogar capacidade de teste, persistir após reload, reativar explicitamente | `reference-consumer revoke/status/reactivate` + novo processo | PASS |
| CONT-05 | Instruções para outro analista montar o pacote à mão | `docs/runbooks/esteira-manual-de-capacidades.md` §3 | PASS (documentado; execução por outra pessoa NOT RUN) |

## SEC — segurança e operação

| ID | Critério | Evidência | Estado |
|---|---|---|---|
| SEC-01 | Controles existentes preservados (sessão, CSRF/origem, loopback, SSRF, proxy/TLS, DPAPI, allowlist STDIO) | Suíte vitest existente verde (session, preflight, connectors, multicloud) | PASS (Linux; DPAPI só no Windows: NOT RUN aqui) |
| SEC-02 | Pacote sem segredos, headers, tokens, paths privados ou respostas brutas | `findSensitive`, GOV-07, E2E e22 #5 | PASS |
| SEC-03 | Pacote não resolve `$ref` remoto, não aceita traversal, links, executáveis nem excede limites | governance.test.ts (segurança) | PASS |
| SEC-04 | `readOnlyHint` não autoriza; desconhecido não é exposto | `classifyOperation`; candidato só aceita leitura | governance.test.ts, governance-service.test.ts | PASS |
| SEC-05 | Saída de tool, prompt, resource e agente é dado não confiável | ADR-006; consumidor não interpreta resposta | — | PASS (por desenho; sem teste de injeção específico) |
| SEC-06 | Nenhum segredo em Git; dados sintéticos rotulados | Revisão do diff; exemplos com marcador SINTÉTICO | Revisão | PASS |
| SEC-07 | IA não aprova, não autoriza e não escreve | ADR-006; nenhuma rota de IA chama governança | ai-provider.test.ts | PASS |
