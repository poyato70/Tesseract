# SPEC-UX — Navegação por intenção, design system único e correções UX/UI

- **Versão da spec:** 0.1 (2026-12-09). Diagnóstico de origem: relatório de 18 problemas UX/UI fornecido pelo solicitante (não versionado aqui; requisitos abstraídos abaixo).
- **Decisões:** ADR-004 (identidade única). Rotas: `mapa-de-rotas.md`. Design system: `docs/design-system/README.md`.

## Critérios e estado

Estados: PASS (verificado por teste ou evidência), PARCIAL (implementado em parte; lacuna descrita), NOT RUN (requer procedimento não executável aqui).

| ID | Correção | Onde | Verificação | Estado |
|---|---|---|---|---|
| UX-01 | Linguagem por tarefa; detalhe técnico sob demanda | Áreas por intenção, catálogo "O que posso fazer", "Ver resposta técnica" e detalhes em `<details>` | Revisão de textos; screenshots | PARCIAL — teste de jornada com usuário sem conhecimento prévio: NOT RUN (exige participantes) |
| UX-02 | Relações integração/tool/capacidade/agente opcionais e rastreáveis; execução direta preservada | Catálogo mostra origem (nativo ou integração); aba Testar mantém chamada direta aprovada sem agente | `capability-catalog.test.ts`; E2E m22 #3 | PASS |
| UX-03 | Catálogo do que está disponível; descoberto ≠ autorizado | `src/shared/capability-catalog.ts`, `/workspace/capacidades` | `capability-catalog.test.ts`; E2E e22 #6 | PASS |
| UX-04 | Próxima ação contextual; não sugerir ação não permitida | `NextActions` (home), recuperação de erro | `evolucao-ux.test.ts` | PASS |
| UX-05 | Resultado/erro/alerta/status por texto + ícone + estilo acessível | `Badge`, `Callout`, `ErrorRecovery`; contraste medido | `npm run ds:contrast` (19/19 pares AA); axe E2E e22 #8 | PASS |
| UX-06 | Hierarquia por objetivo; infraestrutura subordinada à tarefa | `PageHeader` (área → título → descrição); Visão geral abre com Próximas ações | Screenshots `test-results/depois/` | PASS (visual) |
| UX-07 | Cards concisos; versão/transporte em painel ou expansão | Cards de capacidade e integração; metadados técnicos na página da integração | Screenshots | PARCIAL — cards antigos de algumas páginas de consulta não foram revisados |
| UX-08 | Navegação por intenção; mapa de migração | 5 áreas na sidebar; aliases | `evolucao-ux.test.ts`, `rebuild-integrations.test.ts`, E2E e22 #1 | PASS |
| UX-09 | Recuperação: sessão expirada, credencial inválida, desconexão, timeout, 429, tool não aprovada; nunca repetir escrita | `classifyError` + `ErrorRecovery` (contagem regressiva em 429; retry só em leitura) | `evolucao-ux.test.ts` (9 casos) | PASS nas páginas novas; PARCIAL nas páginas de consulta legadas, que mantêm a mensagem anterior |
| UX-10 | Contexto, privacidade e permissões agrupados; revogação no contexto | Área Configurações; suspensão/remoção no candidato; revogação do consumidor | E2E e22 #5; runbook | PARCIAL — controle corporativo de revogação depende de DM-08 |
| UX-11 | Menos densidade com disclosure, filtros e tabelas; eficiência avançada preservada | Filtros por domínio/provedor/risco/situação/homologação; Ctrl+K | E2E e22 #2, #6 | PASS |
| UX-12 | Sem glow excessivo; elevação e estados semânticos | Camada final de `components.css` remove glow; Tess sem brilho | Screenshots | PASS (visual) |
| UX-13 | Identidade única, tokens compartilhados, migração de temas | `tokens.css` → `tokens.json`; `migrateLegacyPalette` | `evolucao-ux.test.ts`; E2E e22 #7, m22 #6 | PASS |
| UX-14 | Sidebar/painéis previsíveis; sem overflow horizontal | Sidebar estável; grid | E2E e22 #1 (6 páginas, overflow ≤ 1 px) | PASS em 1280 px; outras larguras: m22 #5 (estreita) |
| UX-15 | 100 MCPs / 500 tools / 50 agentes; paginação; medir | `scaleFixture`, paginação de 50 | `capability-catalog.test.ts`: build 509 itens 3,4–4,7 ms, 5 filtros 1,4–2,3 ms (3 execuções, Node 22, 2 vCPU Xeon 2,3 GHz); E2E e22 #6 | PASS — medição de renderização no navegador não feita |
| UX-16 | Métricas secundárias compactas e contextualizadas | Widgets da Visão geral herdados da missão 22 | — | PARCIAL — não revisado nesta evolução |
| UX-17 | Command palette por teclado; nunca chama tool | `commandResults` só navega/abre formulários | `evolucao-ux.test.ts`; E2E e22 #2 | PASS |
| UX-18 | Início e catálogo mostram capacidades e casos de uso, com origem e estado verdadeiros | Próximas ações + catálogo | E2E e22 #6; screenshots | PASS |

## Loader e abertura

- Loader operacional: hipercubo SVG com anel de 24 marcas para tamanhos ≥ 32 px, sempre com texto (`LoadingBlock`, `role="status"`), cancelamento quando a operação suporta. Sem progresso falso.
- Abertura: construção do hipercubo em SVG/CSS (~1,8 s), uma vez por sessão (`sessionStorage`), não bloqueia cliques (`pointer-events: none`), encerra com qualquer tecla/clique, omitida com `prefers-reduced-motion`. Não atrasa a inicialização: a aplicação carrega por baixo.
- Mascote Tess: componente `Tess` (porta do morph fornecido), usado em estados vazios; estático com movimento reduzido.

## Acessibilidade

axe-core (WCAG 2.0/2.1/2.2 A e AA) sem violações críticas ou sérias em 7 páginas (E2E e22 #8). Corrigidos nesta evolução: padrão combobox ARIA 1.2 da busca, `aria-selected` inválido em botões da árvore, contraste do selo "em execução". Teclado: Ctrl+K, setas e Enter na busca; setas nas abas. **axe não comprova conformidade integral**: leitor de tela e navegação completa por teclado em todas as páginas antigas: NOT RUN.
