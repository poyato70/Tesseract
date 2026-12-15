# Mapa de rotas (evolução 2.2 + missão 24)

Fonte de verdade: `src/web/shell/routes.ts`. Toda rota antiga continua funcionando: o endereço antigo é reconhecido e a aplicação substitui a URL pela canônica (sem recarregar). Teste: `tests/web/evolucao-ux.test.ts` (UX-08) e E2E `evolucao-22 #1`. Missão 21 (`/conexoes/...`) também continua aceita.

## Áreas (missão 24 — Visual First)

Só o **agrupamento** mudou em relação à 2.2 (cinco áreas → nove, por jornada do documento estratégico §9); nenhuma rota canônica da 2.2 foi alterada. Novas: `/` passou a ser o Mapa do ecossistema; o painel anterior está em `/workspace/centro-operacional`; Discovery Board em `/discovery`. Tabela gerada de `src/web/shell/routes.ts`.

| Área | Página | Rota canônica | Rotas antigas aceitas |
|---|---|---|---|
| Mapa | Mapa do ecossistema | `/` | `/mapa` |
| Mapa | Centro operacional | `/workspace/centro-operacional` | — |
| Discovery Board | Discovery Board | `/discovery` | `/discovery-board` |
| Discovery Board | Investigações | `/investigacao/investigacoes` | `/ia/investigacoes` |
| Conexões & Inspector | Integrações | `/engenharia/integracoes` | `/integracoes` |
| Conexões & Inspector | Catálogo de conectores | `/engenharia/catalogo` | `/integracoes/catalogo` |
| Conexões & Inspector | Nova integração | `/engenharia/integracoes/nova` | `/integracoes/nova` |
| Conexões & Inspector | Credenciais | `/configuracoes/credenciais` | `/integracoes/credenciais` |
| FinOps Explorer | FinOps Explorer | `/investigacao/explorer` | — |
| FinOps Explorer | Custos | `/investigacao/custos` | `/finops/custos` |
| FinOps Explorer | Custos por tag | `/investigacao/custos-por-tag` | `/finops/tags` |
| FinOps Explorer | Previsão | `/investigacao/previsao` | `/finops/forecast` |
| FinOps Explorer | Orçamentos | `/investigacao/orcamentos` | `/finops/budgets` |
| FinOps Explorer | Compromissos e benefícios | `/investigacao/compromissos` | `/finops/compromissos` |
| FinOps Explorer | Multicloud | `/investigacao/multicloud` | `/finops/multicloud` |
| FinOps Explorer | Licenças | `/investigacao/licencas` | `/finops/licencas-copilot` |
| FinOps Explorer | FinOps Hub | `/investigacao/finops-hub` | `/finops/hub` |
| FinOps Explorer | Correlação MCP | `/investigacao/correlacao` | `/finops/correlacao` |
| Experimentos | Laboratório de APIs | `/engenharia/laboratorio-apis` | `/finops/apis` |
| Experimentos | Avaliação de agentes | `/engenharia/avaliacao-agentes` | `/ia/avaliacao` |
| Capabilities | Catálogo de capacidades | `/workspace/capacidades` | — |
| Capabilities | Cost Allocation Advisor | `/investigacao/alocacao` | — |
| Capabilities | Agentes | `/engenharia/agentes` | `/ia/agentes` |
| Governança | Homologação de capacidades | `/engenharia/homologacao` | — |
| Governança | Diagnóstico e atividade | `/configuracoes/diagnostico` | `/operacao/atividade` |
| Governança | Observabilidade | `/configuracoes/observabilidade` | `/operacao/observabilidade`, `/new_features_ux` |
| Conhecimento | Artefatos e skills | `/conhecimento/artefatos` | `/ia/conhecimento` |
| Conhecimento | Assistente (opcional) | `/conhecimento/assistente` | `/ia/chat` |
| Conhecimento | Guia e referências | `/conhecimento/guia` | `/ajuda` |
| Configurações | Assistência de IA | `/configuracoes/ia` | — |
| Configurações | Design system | `/configuracoes/design-system` | — |

## Página de integração

| Rota canônica | Alias |
|---|---|
| `/engenharia/integracoes/:id` | `/integracoes/:id`, `/conexoes/integracao/:id` |
| `/engenharia/integracoes/:id/testar` | `/integracoes/:id/testar`, `/conexoes/inspetor/:id` |
| `/engenharia/integracoes/:id/configuracao` | `/integracoes/:id/configuracao` |
| `/engenharia/integracoes/:id/atividade` | `/integracoes/:id/atividade` |

Rota desconhecida abre a página inicial `/` (agora o Mapa do ecossistema).
