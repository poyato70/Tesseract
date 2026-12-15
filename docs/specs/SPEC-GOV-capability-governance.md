# SPEC-GOV — MCP Capability Governance

- **Versão da spec:** 0.1 (2026-12-09).
- **Formato do pacote:** v0.1.0, provisório (ADR-002) até o formato corporativo ser confirmado (DM-06).
- **Estado:** implementado no escopo local; integração corporativa pendente (DM-01, DM-06, DM-08).

## 1. Objetivo

Tornar descoberta, validação, curadoria e preparação de publicação reproduzíveis e portáveis. O Tesseract **prepara** candidatos; não aprova corporativamente, não publica e não ativa nada (ADR-001).

## 2. Jornada e onde ela está

| Etapa | Onde | Executa negócio? |
|---|---|---|
| Descobrir | Integração → Testar → "Conectar e listar tools" (`POST /api/mcp-connections/:id/test`), que registra a descoberta em `governance.json` | Não: só `tools/list` |
| Selecionar operações | Engenharia → Homologação → Novo candidato | Não |
| Inspecionar contrato e risco | Painel do candidato (schema original, anotações, classificação read/write/unknown) | Não |
| Testar | "Executar teste de leitura" no candidato (`POST /api/governance/candidates/:id/test`), pelos gates existentes de aprovação de tool | Sim, somente leitura aprovada |
| Avaliar localmente | Aceitar/Rejeitar com responsável e justificativa | Não |
| Gerar candidato | Exportar pacote (ZIP) | Não |
| Validação independente | `npm run capability -- validate|verify` sem Tesseract | Não |
| PR/CI/revisão corporativa | **Futuro** (DM-01) | — |
| Ativação por runtime | **Futuro**, fora do Tesseract (DM-06) | — |

Aprovação de chamada numa sessão (aprovação de tool da integração) **não** é homologação.

## 3. Estados

O estado do candidato é **derivado** de fatos registrados; não existe campo `status` editável. Precedência:

`invalidada` > `suspensa` > `rejeitada` > `em-avaliacao` > `validada` > `candidata` > `exportada`

- **invalidada:** o digest estável do contrato observado mudou depois da evidência (schema drift ou versão do servidor).
- **suspensa:** suspensão/revogação local registrada.
- **validada:** toda tool tem evidência aprovada do contrato atual.
- **candidata:** validada + decisão local "aceitar".
- **exportada:** pacote gerado a partir de uma candidata.

Estado corporativo e de runtime **não** são representados como estados locais: só existiriam por evidência externa verificável (DM-01/DM-06).

## 4. Digest canônico

`sha256:` + hex de SHA-256 sobre a serialização canônica UTF-8:

1. Objetos: chaves ordenadas por unidade de código UTF-16 (ordem de `Array.prototype.sort` padrão).
2. Sem espaços; strings e números escritos como em `JSON.stringify`.
3. Arrays preservam ordem.
4. `undefined` é omitido.

Implementação: `src/capabilities/canonical.ts`. Vetores de conformidade, gerados de forma independente em Python: `capabilities/examples/conformance/vectors.json`. Outra linguagem é conforme se reproduz todos os vetores.

`contractDigest` = digest do contrato da tool; `manifestDigest` = digest do `manifest.json` parseado. **Digest não é assinatura nem aprovação.**

## 5. Estrutura do pacote

```
<pacote>/
  manifest.json            capability-package-0.1.schema.json
  contracts/<exposto>.json tool-contract-0.1 (inputSchema ORIGINAL preservado; outputSchema só se anunciado)
  policies/read-only.json  policy-0.1
  tests/<exposto>-N.json   casos de teste declarativos
  evidence/<id>.json       evidence-0.1 (sanitizada: forma e contagens, nunca resposta bruta)
  README.md                instruções de consumo
```

Schemas em `capabilities/schemas/` (JSON Schema 2020-12). O schema do manifesto não é o schema MCP da tool: o `inputSchema` original é guardado byte a byte no contrato.

## 6. Validação em três etapas

| Etapa | Verifica | Comando |
|---|---|---|
| Estrutura | Schemas, referências existentes, nomes expostos únicos, `operationMode` coerente | `capability validate` |
| Integridade | `contractDigest` confere; evidência pertence ao contrato | `capability validate` |
| Segurança | Limites (profundidade 32, 1 MiB/arquivo, 200 arquivos, 10 MiB), sem `$ref` remoto, sem path traversal/links, sem executáveis, sem segredos/caminhos privados detectáveis | `capability validate` |
| Admissão | Política: evidência aprovada, vigente (`maxEvidenceAgeDays`), do contrato atual, de ambiente permitido, e real quando `requireRealEvidence` | `capability verify --policy` |

Evidência `synthetic` nunca satisfaz `requireRealEvidence: true` (validado com `capabilities/examples/politica-admissao-producao.json`).

## 7. Consumidor de referência (somente teste)

`capabilities/reference-consumer/`. Não é gateway de produção. Depende só do pacote, da política de admissão do runtime de teste e do próprio diretório de estado:

- `tools/list` expõe apenas a allowlist do pacote admitido; `tools/call` nega qualquer outro nome, inclusive o nome de origem chamado diretamente.
- Valida argumentos contra o `inputSchema` do contrato (draft-07 ou 2020-12 conforme `$schema`).
- Exclui tools cujo schema downstream divergiu do contrato (drift), sem retry, com timeout e limite de chamadas.
- Revogação persistida em `revocations.json`; eventos em `events.jsonl`; reativação só por comando explícito. Não revoga acesso direto ao provedor nem desfaz efeitos anteriores.

## 8. Proposta de interface do loader no MCP FinOps (pendente DM-06)

Proposta, não implementação corporativa:

```ts
interface CapabilityLoader {
  /** Lê pacotes de um diretório versionado (checkout do repositório corporativo). */
  load(dir: string): Promise<LoadedPackage[]>;
  /** Executa as mesmas três etapas + admissão com a política do runtime (não a do pacote). */
  admit(pkg: LoadedPackage, policy: AdmissionPolicy, now: Date): AdmissionResult;
  /** Allowlist efetiva = tools admitidas − revogadas. Recalculada a cada requisição. */
  exposed(): ExposedTool[];
  revoke(key: string, reason: string, actor: string): void;   // auditado, sem reativação automática
  reactivate(key: string, reason: string, actor: string): void; // exige ator distinto (segregação)
}
```

Requisitos para o loader real: política de admissão confiável do runtime; controle de revogação independente do Tesseract; auditoria reconciliável com Git; prazo de propagação definido; tratamento de chamadas em andamento.

## 9. Critérios de aceitação

| ID | Critério | Teste | Estado |
|---|---|---|---|
| GOV-01 | Fixture anuncia 3 tools; 2 viram candidatas e são exportadas; a 3ª fica fora | `tests/capabilities/governance.test.ts`, E2E `evolucao-22 #5` | PASS |
| GOV-02 | Consumidor lista só 2; chamada direta à 3ª é negada | governance.test.ts; demonstração CLI em `runbooks/continuidade-sem-tesseract.md` | PASS |
| GOV-03 | Pacote candidato não equivale a aprovação nem ativa produção | governance.test.ts (`decision.scope = local`, `lifecycle = candidate`) | PASS |
| GOV-04 | Mudança de contrato/versão, evidência inconsistente ou pacote inválido bloqueia admissão | governance.test.ts, governance-service.test.ts | PASS |
| GOV-05 | Validação e montagem manual reproduzíveis com Tesseract desligado | governance.test.ts (CLI) + execução registrada no relatório | PASS |
| GOV-06 | Revogação bloqueia listagem e execução sem recompilar; reativação explícita | governance.test.ts + execução CLI | PASS |
| GOV-07 | Exportação sem credenciais, dados reais, headers, tokens, paths privados ou respostas brutas | governance.test.ts, E2E #5 (marcador sintético ausente do ZIP) | PASS |
| GOV-08 | Runbook de transferência e consumidor documentados; integração real marcada pendente | `docs/runbooks/esteira-manual-de-capacidades.md` | PASS |
