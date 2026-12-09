# Mapa de rotas (evolução 2.2)

Fonte de verdade: `src/web/shell/routes.ts`. Toda rota antiga continua funcionando: o endereço antigo é reconhecido e a aplicação substitui a URL pela canônica (sem recarregar). Teste: `tests/web/evolucao-ux.test.ts` (UX-08) e E2E `evolucao-22 #1`. Missão 21 (`/conexoes/...`) também continua aceita.

## Áreas

| Área | Página | Rota canônica | Rotas antigas aceitas |
|---|---|---|---|
| Workspace | Visão geral | `/` | — (nova) |
| Workspace | Catálogo de capacidades | `/workspace/capacidades` | — (nova) |
| Engenharia | Integrações | `/engenharia/integracoes` | `/integracoes` |
| Engenharia | Catálogo de conectores | `/engenharia/catalogo` | `/integracoes/catalogo` |
| Engenharia | Nova integração | `/engenharia/integracoes/nova` | `/integracoes/nova` |
| Engenharia | Homologação de capacidades | `/engenharia/homologacao` | — (nova) |
| Engenharia | Laboratório de APIs | `/engenharia/laboratorio-apis` | `/finops/apis` |
| Engenharia | Agentes | `/engenharia/agentes` | `/ia/agentes` |
| Engenharia | Avaliação de agentes | `/engenharia/avaliacao-agentes` | `/ia/avaliacao` |
| Investigação | FinOps Explorer | `/investigacao/explorer` | — (nova) |
| Investigação | Alocação de custos | `/investigacao/alocacao` | — (nova) |
| Investigação | Custos | `/investigacao/custos` | `/finops/custos` |
| Investigação | Custos por tag | `/investigacao/custos-por-tag` | `/finops/tags` |
| Investigação | Previsão | `/investigacao/previsao` | `/finops/forecast` |
| Investigação | Orçamentos | `/investigacao/orcamentos` | `/finops/budgets` |
| Investigação | Compromissos e benefícios | `/investigacao/compromissos` | `/finops/compromissos` |
| Investigação | Multicloud | `/investigacao/multicloud` | `/finops/multicloud` |
| Investigação | Licenças | `/investigacao/licencas` | `/finops/licencas-copilot` |
| Investigação | FinOps Hub | `/investigacao/finops-hub` | `/finops/hub` |
| Investigação | Correlação MCP | `/investigacao/correlacao` | `/finops/correlacao` |
| Investigação | Investigações | `/investigacao/investigacoes` | `/ia/investigacoes` |
| Conhecimento | Artefatos e skills | `/conhecimento/artefatos` | `/ia/conhecimento` |
| Conhecimento | Assistente (opcional) | `/conhecimento/assistente` | `/ia/chat` |
| Conhecimento | Guia e referências | `/conhecimento/guia` | `/ajuda` |
| Configurações | Credenciais | `/configuracoes/credenciais` | `/integracoes/credenciais` |
| Configurações | Diagnóstico e atividade | `/configuracoes/diagnostico` | `/operacao/atividade` |
| Configurações | Observabilidade | `/configuracoes/observabilidade` | `/operacao/observabilidade`, `/new_features_ux` |
| Configurações | Assistência de IA | `/configuracoes/ia` | — (nova) |
| Configurações | Design system | `/configuracoes/design-system` | — (nova) |

## Página de integração

| Rota canônica | Alias |
|---|---|
| `/engenharia/integracoes/:id` | `/integracoes/:id`, `/conexoes/integracao/:id` |
| `/engenharia/integracoes/:id/testar` | `/integracoes/:id/testar`, `/conexoes/inspetor/:id` |
| `/engenharia/integracoes/:id/configuracao` | `/integracoes/:id/configuracao` |
| `/engenharia/integracoes/:id/atividade` | `/integracoes/:id/atividade` |

Rota desconhecida abre a Visão geral (comportamento anterior preservado).
