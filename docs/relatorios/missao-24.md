# Missão 24 — Refactoring Visual First

## Identificação

- **Estado atual:** Implementada e verificada localmente; não publicada.
- **Início:** 2026-12-11 (America/Sao_Paulo).
- **Conclusão:** 2026-12-11.
- **Repositório:** `poyato70/Tesseract`.
- **Branch base:** `evolucao/workbench-2.2`.
- **Commit inicial:** `1e5095661bdbd55463bd384f95894eae7c89447f`.
- **Commit de implementação:** Pendente (alterações entregues como árvore de trabalho em `D:\DEV\FinOps\Tesseract-missao-24`, sem commit).
- **Pull Request:** Não aberto.
- **Commit de integração:** Pendente.

## Objetivo e escopo

- **Problema:** A experiência dependia de leitura: páginas com explicações longas e nenhuma visão relacional do ecossistema, além de uma organização que não seguia as jornadas do documento estratégico.
- **Resultado esperado:** Experiência Visual First, com o Flowchart como entrada, o Discovery Board, dashboards de MCP, Design System a partir das referências e Progressive Disclosure, preservando estratégia, rotas, contratos e funções.
- **Requisitos e restrições:** Não alterar APIs, schemas, regras de negócio ou permissões; não inventar dados; manter rotas e aliases; ações só navegam ou abrem o fluxo existente.
- **Critérios de aceitação:** Os do prompt da missão; a rastreabilidade está em `docs/ux-refactor/rastreabilidade.md`.

## Plano e acompanhamento

| Etapa | Estado | Evidência/critério |
|---|---|---|
| 1. Inspeção e contexto | Concluída | Documento estratégico lido por inteiro (extração `pandoc`, 2.611 palavras); inventário de 34 páginas; linha de base medida |
| 2. Implementação | Concluída | Arquivos abaixo |
| 3. Validação e revisão | Concluída | Tabela de validação |
| 4. Publicação | Não executada | Fora do escopo: nada foi publicado, enviado ou commitado |

- **Progresso:** 3/4 (75%; publicação intencionalmente fora do escopo).
- **Tempo decorrido:** cerca de 40 min medidos desde a instalação de dependências até a verificação final, sem contar a entrega dos arquivos.
- **Dependências/bloqueios:** Linux sem DPAPI (detalhes em Problemas e riscos).

## Implementação

Novos:
- `src/web/visual/ecosystem-model.ts`: modelo puro do Mapa (nós, relações, saúde, avisos, exposição, layout, busca).
- `src/web/visual/EcosystemMap.tsx`: canvas do Flowchart.
- `src/web/visual/EntityInspector.tsx`: painel contextual.
- `src/web/visual/MapPage.tsx`: página `/`.
- `src/web/visual/discovery-model.ts` e `src/web/visual/DiscoveryBoard.tsx`: Discovery Board (`/discovery`).
- `src/web/visual/McpDashboard.tsx`: painel operacional de cada MCP.
- `src/web/visual/primitives.tsx`: KPI, saúde, Disclosure, JsonDialog, StateView, EventStrip.
- `src/web/design/visual-first.css`: camada visual com tokens.
- `tests/web/visual-first.test.ts`: 17 testes.
- `docs/ux-refactor/*.md`, `docs/adrs/ADR-007-visual-first.md`.

Alterados:
- `src/web/design/tokens.css`, `docs/design-system/tokens.json` (gerado), `scripts/ds-contrast.ts` (5 pares novos), `scripts/ds-tokens.ts` (grupo menta).
- `src/web/shell/routes.ts`: 9 áreas e 2 páginas novas; nenhuma rota alterada.
- `src/web/shell/Sidebar.tsx`: menu.
- `src/web/App.tsx`: Mapa em `/`, Board, Centro operacional, intenção para a Homologação, breadcrumb sem repetição.
- `src/web/pages/Governance.tsx`: prop opcional `intent`.
- `src/web/integrations/IntegrationDetail.tsx`: painel no topo da aba Visão.
- `src/web/ds/index.tsx`: `PageHeader` com "Sobre esta tela".
- `src/web/pages/{Allocation,Capabilities,Explorer,Governance}.tsx`: só o rótulo de área.
- `app/layout.tsx` e `src/web/main.tsx`: importação da camada CSS.
- `tests/web/evolucao-ux.test.ts` e `tests/e2e/evolucao-22-jornadas.spec.ts`: expectativas de paleta e de áreas.
- `docs/specs/mapa-de-rotas.md`, `docs/design-system/README.md`, `docs/adrs/README.md`, `CHANGELOG.md`.

Nenhum arquivo de `src/server/`, `src/shared/`, `src/capabilities/` ou `src/allocation/` foi alterado.

## Validação

| Comando/procedimento | Ambiente | Resultado | Evidência e limitações |
|---|---|---|---|
| `npx tsc --noEmit` | Linux, Node 22.23.5 | Aprovado | Antes e depois: sem erros |
| `npx vitest run` | Linux | Aprovado | Antes: 319 passaram, 8 skipped. Depois: 338 passaram (+19), 8 skipped |
| `npm run ds:contrast` | Linux | Aprovado | 24/24 pares AA |
| `npm run build` | Linux | Aprovado | Next.js + tsc server |
| e2e `evolucao-22-jornadas` 1, 2, 3, 4, 7, 8 (axe) | Linux, Chrome do sistema (`PW_CHROME`, `CI=1`) | Aprovado | 6/6 antes (com as expectativas antigas) e 6/6 depois; o axe agora cobre também `/discovery` e `/workspace/centro-operacional` |
| e2e `evolucao-22-jornadas` 5 e 6 | Linux | Bloqueado | Já falhavam na linha de base: o servidor recusa gravar integrações fora do Windows ("O cofre protegido requer Windows"), e a 6 depende da 5. Rodar no Windows |
| axe com dados sintéticos interceptados (mapa, mapa com painel, JSON, board com painel, dashboard MCP) | Linux, Chrome | Aprovado | Primeira rodada achou contraste em nós esmaecidos (opacidade) e no selo legado `.idt-pill`; corrigido; segunda rodada sem violações críticas ou sérias |
| Overflow horizontal em 390 px (`/`, `/discovery`, `/workspace/centro-operacional`) | Linux, Chrome | Aprovado | 0 px |
| Inspeção visual 1440 e 390 px | Linux, Chrome | Aprovado | Capturas com dados sintéticos interceptados apenas no navegador; não versionadas |
| e2e `evolucao-22-jornadas` 1–8 | **Windows** (Edge), instância isolada `scripts/playwright-server.ts` + fixture `gov-three-tools-server --http` | **Aprovado** | 8/8 em 49 s (11/12/2026), incluindo 5 (Homologação: descobrir 3, selecionar 2, testar, aceitar, exportar) e 6 (Catálogo), que não rodavam no Linux. Antes foi preciso apagar o `tsconfig.server.tsbuildinfo` copiado da Evolution: o cache impedia o `tsc` de recriar `dist/server/main.js` |
| `npx vitest run` | **Windows** | Aprovado com 1 correção fora do escopo | 336 passaram e 10 falharam em execução paralela; 9 eram timeouts de testes com processos filhos sob carga. Sem paralelismo, os 8 arquivos afetados passam na Evolution e na missão 24. A falha restante (ALLOC-05) já existia no commit-base: `URL.pathname` gerava `D:\D:\...` no Windows. Corrigida com `fileURLToPath` em `tests/allocation/allocation.test.ts` (commit separado) |
| Suíte e2e padrão (`playwright.config.ts`) | Linux, Chrome | Não aplicável | Na linha de base, 51 de 64 já falhavam (suíte anterior à 2.2 e dependente de Windows/Edge). Não foi usada como critério |

## Problemas e riscos

- **Linux sem DPAPI.** O cofre exige Windows. No Linux, as telas com conteúdo foram verificadas com respostas de API sintéticas interceptadas no navegador. **Resolvido no Windows:** e22 8/8. Ainda falta abrir `/` com integrações reais do usuário.
- **Agrupamento das áreas** (Credenciais em Conexões; Atividade e Observabilidade em Governança; Agentes em Capabilities) e o título "Cost Allocation Advisor": precisam da validação do PO.
- **Necessidades** do Discovery Board não têm armazenamento (gap explícito). Decidir onde vivem antes de criar uma tela de cadastro.
- **Observabilidade de MCP:** p95, volume por tool e disponibilidade histórica não são expostos pelo backend; aparecem como gap.
- **Páginas legadas** (Custos, Hub, Multicloud, Agentes…) seguem com textos longos inline e CSS com cores fixas. A camada nova cobre o shell e os botões primários; a migração completa é a fatia F7.
- **Paleta:** a mudança de `#ECECEC` para marfim reverte parte do ADR-004. O ADR-007 está como "Proposta" e a reversão é trivial (só tokens).
