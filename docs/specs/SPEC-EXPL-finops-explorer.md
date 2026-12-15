# SPEC-EXPL — FinOps Explorer

- **Versão da spec:** 0.1 (2026-12-09). **Rota:** `/investigacao/explorer`.
- **Estado:** implementado com fonte sintética e fonte Azure (reuso dos adaptadores existentes). Teste com fonte real: **BLOQUEADO** neste ambiente (sem credencial autorizada); procedimento em `docs/runbooks/validacao-explorer-azure.md`.

## Objetivo

Investigação contextualizada de infraestrutura e finanças, inicialmente Azure, sem prometer integrações desconhecidas (plataforma de dados corporativa: DM-04).

## Fontes

| Fonte | Origem | Uso |
|---|---|---|
| `synthetic` | `src/server/explorer/synthetic-estate.ts` | Modo demonstração explícito e isolado (aba própria, aviso permanente). Nunca é fallback de fonte real. |
| `azure` | `AzureExplorerSource`: Inventory (ARM), Cost Management, Consumption Budgets já existentes | Exige sessão Microsoft; erro de uma consulta não apaga as outras |

A fonte é sempre explícita no parâmetro `source`; não há fallback silencioso.

## Modelo

- Hierarquia por id ARM: subscription → resource group → recurso (`parentOf`, `kindOf` em `src/shared/explorer.ts`).
- Overlay por nó: orçamento, realizado, previsão, tags obrigatórias, eventos. **Cada overlay tem disponibilidade própria** (`available | unavailable | not-applicable`) e origem.
- Ausência ≠ zero: overlay indisponível é exibido como "sem dado", nunca 0.
- Orçamentos de escopos diferentes são listados separados e **não são somados**; recurso não recebe orçamento deduzido do grupo.
- Moeda e período sempre exibidos; valores em Decimal.
- Relação técnica × financeira não é 1:1: centro de custo não é presumido a partir de tag.

## Investigação

Linha de itens tipados: `evidence`, `hypothesis`, `gap`, `note`, `event`. Uma hipótese só passa a "confirmada" apontando ids de evidências registradas; a exportação (Markdown/JSON) lista hipóteses e evidências separadas e não afirma causa sem evidência. Persistência local em `investigations.json` (ADR-005); exportação sem credenciais.

## API

`GET /api/explorer/children?source=&node=` · `GET /api/explorer/overlay?source=&node=&requiredTags=` · `GET|POST /api/explorer/investigations` · `POST /api/explorer/investigations/:id/items` · `POST .../items/:item` (resolver) · `DELETE .../:id` · `GET .../:id/export?format=md|json`. Somente leitura sobre as fontes.

## Critérios de aceitação

| ID | Critério | Teste | Estado |
|---|---|---|---|
| EXPL-01 | Árvore navegável com fixture | `tests/explorer/explorer.test.ts`, E2E `evolucao-22 #3` | PASS |
| EXPL-02 | Overlays e ausência de dados corretos | explorer.test.ts, E2E #3 | PASS |
| EXPL-03 | Investigação separa evidência de hipótese | explorer.test.ts, E2E #3 | PASS |
| EXPL-04 | Falha parcial não derruba a tela | explorer.test.ts (custo falha, orçamento responde) | PASS |
| EXPL-05 | Integração com fonte existente em ambiente autorizado, ou bloqueio explícito | explorer.test.ts verifica o reuso dos adaptadores; execução real | BLOCKED (sem credencial autorizada neste ambiente) |
