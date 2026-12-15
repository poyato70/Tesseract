# Design System, componentes e Progressive Disclosure

## 4. Design System — tokens e regras de uso

Fonte de verdade: `src/web/design/tokens.css`. Espelho W3C/DTCG: `docs/design-system/tokens.json` (gerado por `npm run ds:tokens`; um teste falha se divergirem). Decisão: [ADR-007](../adrs/ADR-007-visual-first.md), que estende o ADR-004 (identidade única).

Linguagem extraída das referências: **Soft UI premium / neumorfismo moderno** sobre fundo marfim, painéis claros de leitura confortável, sombras quentes e suaves, menta para ação e seleção, vermelho só como semântica. O relevo marca agrupamento, foco e importância, e não é aplicado a todos os elementos.

| Grupo | Tokens (valor) | Regra de uso |
|---|---|---|
| Superfície | `surface #F3F0EA` (marfim) · `surface-raised #F8F6F1` · `surface-sunken #E9E5DD` · `surface-overlay #FBFAF7` · `line` / `line-strong` (sépia translúcido) | Fundo contínuo; *raised* para cartões e nós; *sunken* para campos, trilhos e áreas inset; *overlay* para diálogos |
| Texto | `text #1D2420` · `text-secondary #47504B` · `text-tertiary #565F5A` | Texto terciário só para legendas e metadados |
| Ação (menta) | `mint #BFEAD4` (preenchimento primário) · `mint-soft #E3F5EA` (seleção, chip ativo, saúde OK) · `mint-strong #278F63` (indicador gráfico, ≥ 3:1) · `on-mint #0B3324` (texto sobre menta) | Um botão primário por região; seleção = menta suave + borda menta forte |
| Link e foco | `accent #0B6B47` · `focus #0A7D52` | Links e ações textuais; anel de foco sempre visível (2 px + offset) |
| Semântica | `danger #B42318` (+soft) · `warning` · `success` · `info` · `running` · `synthetic` | **Vermelho só para erro, risco, indisponibilidade e ação crítica.** Sempre com ícone e texto |
| Elevação | `elev-1..3`, `inset`, `nm-out-sm` (sombras quentes `rgba(92,76,52,…)` + realce branco) | elev-1 cartões e nós; elev-2 painel contextual e seleção; elev-3 diálogos; inset para campos e trilhos |
| Forma | `radius-sm 12` · `md 20` · `lg 28` · `pill` | Nós 18 px, cartões do board 16 px; tabelas não herdam raios grandes |
| Espaço | `space-1..7` = 4…64 px | Escala 4/8 |
| Tipografia | Inter/Segoe UI; mono Cascadia; 12…26 px; títulos de página 26–38 px (clamp) | Valores de KPI em 28 px; rótulos de tipo de nó em caixa alta 11 px |
| Movimento | `motion-fast 120ms` · `base 180ms` · `slow 320ms` · `ease` | Só comunica estado (pulso de execução, abrir accordion, zoom). Zerado com `prefers-reduced-motion` |

### Contraste medido (`npm run ds:contrast`, WCAG 2.2)

24 de 24 pares atendem. Menores margens: anel de foco 4,54:1 (mínimo 3), indicador menta 3,55:1 (mínimo 3, nunca usado sozinho), erro sobre fundo de erro 5,07:1. Pares novos: on-mint/mint 10,53:1, on-mint/mint-soft 12,24:1, accent/mint-soft 5,77:1. O axe (WCAG 2.2 AA) roda sem violações críticas ou sérias em 9 páginas no e2e e em 5 estados com dados (mapa, mapa com painel, JSON, board com painel, dashboard MCP). Conformidade AA integral **não** é declarada só por esses testes.

### Acessibilidade aplicada

Saúde, efeito de tool e estado de exposição sempre têm texto (cor nunca sozinha); pontos usam forma diferente (círculo cheio, vazado, quadrado). Nós e cards são botões com `aria-pressed`; filtros com `aria-pressed`; accordions com `aria-expanded`/`aria-controls`; o diálogo JSON é `role="dialog"` `aria-modal`, prende o foco, fecha com Escape e devolve o foco. Esmaecer fora do foco não usa opacidade em texto (o axe apontou e foi corrigido). Há regras básicas para `forced-colors` nos componentes novos.

## 5. Estrutura de componentes

| Bloco | Arquivo | Responsabilidade |
|---|---|---|
| Shell e navegação global | `shell/Sidebar.tsx`, `shell/Topbar.tsx`, `shell/routes.ts`, `App.tsx` | 9 áreas, breadcrumb sem repetição, Ctrl+K, dock móvel; rotas e aliases |
| Canvas do Flowchart | `visual/EcosystemMap.tsx` | Viewport com zoom e arraste, colunas, arestas SVG, nós HTML, busca, filtros, legenda, recolhimento |
| Nós tipados e conectores | `visual/ecosystem-model.ts` | Tipos, saúde, avisos, fatos, relações e layout (função pura) |
| Painel contextual de entidade | `visual/EntityInspector.tsx` | Resumo executivo + ações com efeito declarado + seções sob demanda |
| Cards KPI e saúde | `visual/primitives.tsx` (`KpiCard`, `HealthBadge`, `Dot`) | Valor, rótulo, dica; tons ok/atenção/erro/gap |
| Timelines e indicadores | `EventStrip`, heatmap e barra empilhada (`McpDashboard.tsx`) | Eventos dos últimos 60 min; atividade por minuto; tools por efeito |
| Inspector de MCP e tools | `McpDashboard.tsx` + aba Testar existente (`ToolTester.tsx`) | KPIs e distribuição no topo; execução continua no fluxo aprovado |
| Viewers de JSON, schema e logs | `JsonDialog` (`primitives.tsx`); logs na seção Atividade do painel e na aba Atividade | Formatação, filtro, cópia, numeração |
| Filtros e busca contextual | `EcosystemMap` (busca + chips) · `DiscoveryBoard` (chips por etapa) | Sem acento; Enter seleciona |
| Dialogs, drawers, accordions | `JsonDialog`, `Disclosure`, painel lateral sticky (vira bloco abaixo em telas < 1100 px) | — |
| Estados de tela | `StateView` (`loading`, `empty`, `error`, `no-permission`, `stale`, `unavailable`) + selo "Dados de governança de N min atrás" | Usados no Mapa, Board e dashboards |
| Componentes do DS existentes | `ds/index.tsx` (`Button`, `Card`, `Badge`, `Tabs`, `Callout`, `ErrorRecovery`…) | Reaproveitados; `PageHeader` ganhou divulgação progressiva |

Nenhuma biblioteca nova foi adicionada: React, lucide-react e CSS com tokens, como já era o padrão do projeto.

## 7. Estratégia de Progressive Disclosure

| Tela | Visível por padrão | Sob demanda |
|---|---|---|
| Todas as páginas do DS (`PageHeader`) | Área, título, ações | Descrição longa em "Sobre esta tela" |
| Mapa | KPIs, grafo com estado, avisos por nó, próximas ações | Painel do nó; tools completas, atividade, governança, evidências (accordions); JSON (diálogo) |
| Painel do nó | Tipo, saúde, exposição, **avisos críticos**, fatos, ações com efeito | Relações (aberta), tools, atividade, governança, evidências |
| Discovery Board | KPIs, colunas por etapa, cards com estado/data/fonte/responsável | Hipótese, evidência, próximo passo, progresso (painel) |
| Dashboard MCP | Saúde, KPIs, distribuição de tools, atividade 15 min, escopo | JSON; detalhes de execução nas abas Testar e Atividade; conteúdo anterior da aba logo abaixo |

**Nunca recolhido:** falha recente, credencial pendente, permissão insuficiente, tool de escrita bloqueada, capability invalidada ou suspensa, governança indisponível, dados desatualizados (≥ 10 min), gap de observabilidade e o efeito de cada ação (leitura × escrita).
