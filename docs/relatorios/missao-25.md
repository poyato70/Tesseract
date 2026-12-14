# Missão 25 — Engineering & Research Workbench: diagnóstico, correções funcionais e proposta UX

## Identificação

- **Estado atual:** Fases 1–5 concluídas (Discovery, Assessment, Especificação, Protótipo, Validação do protótipo). Fase 6 (implementação visual na aplicação) aguarda aprovação.
- **Início:** 2026-12-14 10:37 (America/Sao_Paulo).
- **Repositório:** `poyato70/tesseract`.
- **Branch:** `fix/mcp-multiconexao-node-preflight`.
- **Commit inicial:** `ff4ef5d`.
- **Pull Request:** Não aberto.

## Objetivo e escopo

- **Problema:** conexões MCP simultâneas com o mesmo Service Principal; validação Node restrita às linhas 22/24; Splash ausente; necessidade de evolução UX (shell, navegação, Explorer, Tess, About, Splash).
- **Restrições:** sem reescrita; sem alterar o frontend antes de aprovação; nenhum teste contra a instância real; preservar o easter egg "Viemos em paz".

## Plano e acompanhamento

| Etapa | Estado | Evidência/critério |
|---|---|---|
| 1. Discovery e causa raiz | Aprovado | Documento de diagnóstico; ADR-009 |
| 2. Correção MCP multi-conexão | Aprovado | `tests/mcp/mcp-multi-connection.test.ts` falha sem a correção e passa com ela |
| 3. Correção do preflight Node | Aprovado | `tests/server/preflight-core.test.ts` (11 versões) |
| 4. Specs, ADRs e decisões propostas | Aprovado | `docs/ux-ui/`, ADR-008/009/010 |
| 5. Protótipo e validação | Aprovado | `scripts/ux-prototype-shots.mjs`: 23/23; `evidencias/missao-25/` |
| 6. Implementação visual | Não executado | Aguarda aprovação das decisões D1–D7 |

- **Progresso:** 5/6 etapas.
- **Tempo decorrido:** 30 min medidos entre a solicitação (10:37) e a publicação (11:07).

## Validação

| Comando/procedimento | Ambiente | Resultado | Evidência e limitações |
|---|---|---|---|
| `npx vitest run` | Windows, Node v24.20.0 | Aprovado | 87 arquivos, 349 testes |
| `npx tsc --noEmit -p tsconfig.server.json` | idem | Aprovado | sem erros |
| `node scripts/ux-prototype-shots.mjs` | Chromium/Playwright 1.64.1 | Aprovado | 23/23 (temas, breadcrumb, inspetor, WorkspaceContext sem segredos, Ctrl+K, rastreamento, easter egg, menu fixado, axe, splash com e sem movimento reduzido, 1024 px) |
| MCP com azmcp real | — | Não executado | Exige credenciais e a instância do usuário (proibido) |
| Screenshots da aplicação atual | — | Não executado | Exigiria a instância real; comparação feita com prints existentes |

## Problemas e riscos

- Splash ausente: causa provável é movimento reduzido no Windows (`MinAnimate=0`); confirmar na máquina do usuário.
- Legenda do mapa sobrepõe nós em canvas pequeno (rastreamento); ajustar na fatia F7.
