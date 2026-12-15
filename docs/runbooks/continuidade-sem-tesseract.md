# Runbook — continuidade sem o Tesseract

Princípio: *Disposable Workbench, Durable Knowledge*. Os artefatos sobrevivem ao Tesseract. Tudo abaixo roda **sem** o servidor do Tesseract, sem sessão, sem interface e sem LLM. Requisito: Node.js 22 e `npm ci` no checkout (ou cópia de `src/capabilities`, `src/allocation`, `capabilities/` e `package.json`).

Execução registrada em 2026-12-09 (Linux, Node 22.23, nenhum processo do Tesseract em execução); tempos medidos no relatório da evolução.

## 1. Validar e admitir um pacote

```bash
npm run capability -- validate capabilities/examples/pacote-fixture
npm run capability -- verify   capabilities/examples/pacote-fixture --policy capabilities/examples/politica-admissao-engenharia.json
npm run capability -- verify   capabilities/examples/pacote-fixture --policy capabilities/examples/politica-admissao-producao.json
npm run capability -- digest   capabilities/examples/pacote-fixture/manifest.json
```

Resultado observado: `validate` APROVADO; `verify` com política de engenharia APROVADO; com política que exige evidência real **REPROVADO** ("Sem evidência aprovada, vigente e do contrato atual"), porque a evidência do exemplo é sintética. Esse é o comportamento esperado.

## 2. Consumir no runtime de referência (somente teste)

```bash
npm run reference-consumer -- serve \
  --package capabilities/examples/pacote-fixture \
  --policy  capabilities/examples/politica-admissao-engenharia.json \
  --state   <pasta-de-estado> \
  -- npx tsx tests/fixtures/gov-three-tools-server.ts
```

O consumidor fala MCP por stdio. Qualquer cliente MCP pode usá-lo. Resultado observado com um cliente genérico do SDK:

- `tools/list` → `finops_get_budget, finops_list_costs` (a tool destrutiva da fixture não aparece);
- `tools/call finops_list_costs` → sucesso;
- `tools/call fixture_delete_tag` (nome de origem, chamada direta) → negado: fora da allowlist;
- `tools/call finops_delete_tag` → negado.

O processo termina quando o cliente desconecta e encerra o servidor downstream.

## 3. Revogar, reiniciar, reativar

```bash
npm run reference-consumer -- revoke     --state <pasta-de-estado> finops_list_costs --reason "motivo"
npm run reference-consumer -- status     --state <pasta-de-estado>
npm run reference-consumer -- reactivate --state <pasta-de-estado> finops_list_costs --reason "motivo"
```

Observado: após `revoke`, um **novo processo** do consumidor lista só `finops_get_budget` e nega `finops_list_costs` ("capacidade revogada"); nada reativa sozinho; após `reactivate`, as duas voltam. Cada passo grava um evento em `<pasta-de-estado>/events.jsonl`.

Limites: a revogação vale para este consumidor de teste. Não revoga acesso direto ao provedor, não interrompe chamadas já em andamento e não desfaz efeitos anteriores. Produção depende de DM-08.

## 4. Reproduzir a alocação

```bash
npm run allocation -- run     --data examples/allocation/custos-sinteticos.csv --rules examples/allocation/regras-atuais.json
npm run allocation -- compare --data examples/allocation/custos-sinteticos.csv --current examples/allocation/regras-atuais.json --proposed examples/allocation/regras-propostas.json
```

Observado: conservação por moeda e período (`2026-11 BRL: entrada 1728.42 = alocado 1683.42 + não alocado 45.00`) e diferença atual × proposto (`CC-100: 1383.33 → 1363.33`, `CC-200: 300.09 → 320.09`).

## 5. Implementação em outra linguagem

O formato é JSON Schema 2020-12 (`capabilities/schemas/`) e o digest está especificado em SPEC-GOV §4, com vetores em `capabilities/examples/conformance/vectors.json`. Um validador em outra linguagem é conforme se reproduz os vetores e aceita/recusa os mesmos pacotes.
