# SPEC-ALLOC — Cost Allocation Advisor

- **Versão da spec:** 0.1 (2026-12-09). **Rota:** `/investigacao/alocacao`. **Biblioteca:** `src/allocation/` (sem dependência de UI, servidor ou LLM).
- **Estado:** implementado para simulação local. Não é motor oficial de contabilização, chargeback ou rateio; nenhuma escrita externa. Integração com serviço oficial pendente (DM-04).

## Entradas

- Despesas: CSV ou JSON com `id`, `period` (AAAA-MM), `currency`, `amount` (decimal) e dimensões livres. Separador `;` e vírgula decimal aceitos. Erro aponta a linha.
- Conjunto de regras (JSON, validado por zod): `schemaVersion`, `name`, `version`, `official: false` (literal; regra marcada como oficial é recusada), `precision` (padrão 2), `mappings` (tabelas versionadas), `rules`.

## Regras declarativas

| Tipo | Efeito |
|---|---|
| `direct` | Linha que casa o filtro vai inteira para um destino |
| `mapping` | Destino buscado numa tabela de mapeamento pela dimensão indicada; sem entrada → **não alocado** com motivo |
| `weights` | Rateio por pesos que somam exatamente 1 |
| `driver` | Rateio proporcional a um driver explícito informado |

Sem `eval`, scripts, fórmulas ou SQL. Prioridade + id definem a ordem; conflito de mesma prioridade é sinalizado e resolvido de forma determinística.

## Cálculo

- Aritmética decimal (`decimal.js`). Rateio pelo método do maior resto, desempate pelo nome do destino.
- Conservação por moeda e período: `entrada = alocado + não alocado`, com `roundingResidual` explícito; o destino `__nao_alocado__` nunca some do total.
- Resultado inclui, por linha, regra aplicada e explicação.

## Comparação e decisão

`compareScenarios(atual, proposto)` devolve diferenças por destino/moeda/período. A decisão humana (aceitar/rejeitar, responsável, justificativa) é registrada **localmente** (`allocation-decisions.json`, ADR-005) e entra no artefato exportado (`kind: tesseract.allocation-simulation`) junto com entradas sanitizadas, regras, versões e resultado.

## Exemplo sintético

`examples/allocation/` — despesas e regras fictícias, rotuladas. Regras sintéticas não são regras oficiais de nenhuma organização.

## Critérios de aceitação

| ID | Critério | Teste | Estado |
|---|---|---|---|
| ALLOC-01 | Mesmos inputs e regras → resultado reproduzível | `tests/allocation/allocation.test.ts` | PASS |
| ALLOC-02 | Soma conciliada e resíduos explícitos | allocation.test.ts, E2E `evolucao-22 #4` | PASS |
| ALLOC-03 | Mapeamento faltante fica não alocado | allocation.test.ts, E2E #4 | PASS |
| ALLOC-04 | Simulação e exportação não escrevem em fonte | allocation.test.ts, E2E #4 | PASS |
| ALLOC-05 | Regras e testes executáveis sem Tesseract/LLM | allocation.test.ts (CLI) + execução com Tesseract desligado (relatório) | PASS |
