# Missão 23 — Evolução integrada 2.2: workbench FinOps

## Identificação

- **Estado atual:** Implementação local concluída e verificada; publicada em branch, sem PR.
- **Conclusão:** 2026-12-09.
- **Repositório:** `poyato70/Tesseract` (público).
- **Branch:** `evolucao/workbench-2.2`.
- **Commit inicial (baseline):** `f011e0b` (manifesto `2.1.0-rc.1`, inalterado).
- **Pull Request:** não aberto (fora da autorização).
- **Release/versão:** não alterada.

## Objetivo e escopo

- **Problema:** a 2.1 tinha navegação por inventário de infraestrutura, dois temas concorrentes, descoberta de tools sem caminho até a homologação e nenhum artefato portável. Faltavam investigação contextualizada e simulação de alocação.
- **Resultado esperado:** evolução incremental com SDD. Os itens cobertos foram:
  - design system único;
  - navegação por intenção;
  - catálogo e Ctrl+K;
  - Capability Governance com pacote portável, CLI e consumidor de referência;
  - FinOps Explorer;
  - Cost Allocation Advisor;
  - fronteira de IA;
  - registro de pendências;
  - runbooks e arquitetura v2.
- **Restrições:** não mudar a versão, não criar release nem PR e não usar ambiente corporativo. O repositório é público, por isso:
  - nenhum nome interno foi copiado;
  - os anexos não foram incorporados;
  - os requisitos entraram de forma abstrata.
- **Critérios de aceitação:**
  - UX-01..18, TESS-01..10, EXPL-01..05, ALLOC-01..05, GOV-01..08, CONT e SEC;
  - matriz em `docs/specs/README.md`.

## Plano e acompanhamento

| Etapa | Estado | Evidência |
|---|---|---|
| A. Baseline, specs, ADRs, pendências | Concluída | ADR-001..006, `docs/specs/`, `pendencias-externas.md` |
| B. Design system e navegação | Concluída | `src/web/design/`, `src/web/ds/`, `src/web/shell/`, E2E e22 #1, #2, #7, #8 |
| C. Capability Governance | Concluída | `src/capabilities/`, `capabilities/`, `src/server/governance/`, GOV-01..08 |
| D. FinOps Explorer | Concluída (fonte real BLOCKED) | `src/server/explorer/`, EXPL-01..04 PASS, EXPL-05 BLOCKED |
| E. Cost Allocation Advisor | Concluída | `src/allocation/`, ALLOC-01..05 |
| F. Fronteira de IA, docs, continuidade | Concluída | `src/server/ai/`, runbooks, `arquitetura-alvo-v2.md` |
| G. Revisão final | Concluída | Seção Validação |

- **Progresso:** 7/7 etapas.
- **Tempo:** o tempo total da sessão não foi cronometrado de ponta a ponta. Os tempos de cada comando de validação, medidos, estão na tabela abaixo.

## Decisões

| ADR | Decisão |
|---|---|
| ADR-001 | O Tesseract é workbench. Publicação e execução corporativa ficam fora dele. Estados corporativos só existem como referência a evidência externa. |
| ADR-002 | Pacote portável v0.1 (JSON Schema 2020-12, digest SHA-256 canônico), provisório até DM-06. |
| ADR-003 | Evidência separada de aprovação. Estado do candidato derivado, não editável. Evidência sintética não satisfaz política que exige evidência real. |
| ADR-004 | Identidade visual única, neumórfica e clara (#ECECEC). Seletor Índigo/Grafite removido com migração. **Diverge da preferência anterior do usuário pelo Índigo escuro**; prevaleceu o pedido da gestão. |
| ADR-005 | Persistência local em JSON, sem banco novo. |
| ADR-006 | IA opcional atrás da fronteira `AiProvider`. Nenhum cliente de endpoint inventado. |

## Implementação

### Interface e navegação

- **Tokens:** `src/web/design/tokens.css` é a fonte de verdade. A partir dele, `docs/design-system/tokens.json` é gerado no formato W3C (`npm run ds:tokens`), e um teste falha se os dois divergirem.
- **Contraste:** medido por `npm run ds:contrast`.
- **Migração de cores:** feita uma única vez por `scripts/convert-theme-light.py`. A paleta Índigo foi removida: `styles-palette-indigo.css` e o gerador.
- **Componentes:** `src/web/ds/`, com:
  - Badge, Button, Card, PageHeader, LoadingBlock, EmptyState, Callout, Switch, Tabs e Toast;
  - ErrorRecovery com `classifyError`;
  - Money;
  - `Tess`, a mascote, portada do morph enviado;
  - `Opening`, a abertura com o hipercubo.
- **Loader:** maior, com anel de 24 marcas (`TesseractLoader`).
- **Rotas:** cinco áreas por intenção, com aliases para todos os endereços antigos (`src/web/shell/routes.ts`, `docs/specs/mapa-de-rotas.md`).
- **Ctrl+K:** busca agrupada que só navega e abre formulários (`commands.ts`).
- **Próximas ações:** exibidas na página inicial.
- **Novas páginas:**
  - Catálogo de capacidades (`/workspace/capacidades`), com escala sintética 100/500/50;
  - Homologação;
  - Explorer;
  - Alocação;
  - Assistência de IA;
  - Design system.

### Governança

- **Biblioteca:** `src/capabilities/`, com digest canônico, limites, schemas, pacote, ZIP determinístico, leitura e escrita, e a CLI `npm run capability`.
- **Serviço:** `src/server/governance/`. A descoberta é registrada ao listar as tools, nas rotas `/test`, `/connect` e `/tools`. Também cuida de candidatos, testes pelos gates existentes, decisão local e exportação.
- **Consumidor de referência (somente teste):** `capabilities/reference-consumer/`, com allowlist, validação de argumentos, exclusão por drift, rate limit, timeout, revogação persistida e eventos.
- **Exemplos:** `capabilities/examples/pacote-fixture` e as políticas de admissão de exemplo. O pacote é regerável com `build-example.ts`.
- **Fixture:** a fixture MCP de três tools ganhou modo HTTP para o E2E.

### Explorer, Alocação e IA

- **Explorer:** `src/shared/explorer.ts` e `src/server/explorer/`, com:
  - fonte sintética;
  - fonte Azure que reusa Inventory, Cost e Budgets;
  - `InvestigationStore`.
- **Alocação:**
  - motor puro: `src/allocation/engine.ts`;
  - leitura de CSV: `csv.ts`;
  - CLI: `npm run allocation`;
  - rotas: `src/server/allocation/`;
  - exemplos sintéticos: `examples/allocation/`.
- **IA:** `src/server/ai/`, com estados "indisponível" e "configuração pendente" e um stub rotulado usado só em teste.

### Correções encontradas durante a validação

Estes defeitos foram encontrados nesta evolução, todos com teste:

1. **Corrida no deep link:** as páginas novas consultavam a API antes de a sessão local existir, e o Explorer aberto por URL mostrava "Sessão expirada". Agora essas páginas aguardam o bootstrap.
2. **Descoberta não registrada:** o botão "Conectar e listar tools" usa a rota `/test`, que não registrava a descoberta. Por isso a Homologação ficava vazia.
3. **Consumidor de referência não encerrava** quando o cliente desconectava e deixava o servidor downstream órfão.
4. **Acessibilidade apontada pelo axe:**
   - combobox fora do padrão ARIA 1.2;
   - `aria-selected` inválido em botões;
   - contraste do selo "em execução" em 4,44:1, agora 5,56:1.
5. **Ctrl+K ignorava o limite** de resultados com a busca vazia.
6. **Faltava ação para abrir uma segunda investigação** no mesmo escopo.
7. **A abertura não podia ser interrompida.** Agora qualquer tecla ou clique a encerra.

## Validação

Ambiente: Linux, Node 22.23.5, 2 vCPU Xeon 2,3 GHz, Chromium 1243, sem credenciais reais e sem rede corporativa.

### Suítes executadas

| Comando/procedimento | Resultado | Tempo | Evidência e limitações |
|---|---|---|---|
| `tsc -p tsconfig.json` e `tsconfig.server.json` | Aprovado | 2 s / < 1 s | |
| `npx vitest run` (branch) | Aprovado: 319 passaram, 8 ignorados, 85 arquivos | 13 s | Baseline `f011e0b`: 253 passaram, 8 ignorados (uma execução da baseline teve 1 falha intermitente que não se repetiu). São 66 testes novos. |
| `npm run build` | Aprovado | 14 s | |
| E2E `playwright.e22.config.ts`, 8 jornadas | Aprovado 8/8 | 37 s | Contra a pré-visualização Linux com estado isolado. Inclui navegação, Ctrl+K, Explorer, Alocação, Homologação com a fixture HTTP, catálogo em escala, migração de tema e axe. |
| E2E `playwright.m22.config.ts` | Aprovado 6/6 | 8 s | Teste 6 reescrito: o seletor de paleta foi removido por decisão (ADR-004). |
| axe WCAG 2.0/2.1/2.2 A e AA, 7 páginas | Aprovado | (no E2E #8) | Sem violações críticas ou sérias. Não comprova conformidade integral; leitor de tela não foi executado. |
| `npm run ds:contrast` | Aprovado 19/19 pares | < 1 s | |
| `npm run ds:tokens -- --check` | Aprovado | < 1 s | |
| UX-15, catálogo com 509 itens | Aprovado | build 3,4–4,7 ms; 5 filtros 1,4–2,3 ms | 3 execuções em Node. Renderização no navegador não foi medida. |
| E2E legados, configuração padrão (`msedge` e servidor Windows) | Não aplicável neste ambiente | — | Rodados localmente com Chromium contra a pré-visualização: 13 de 14 falham **também na baseline `f011e0b`**, com as mesmas falhas na amostra comparada. Os specs são anteriores ao rebuild da missão 22, e o resultado não indica regressão desta evolução. Esses specs precisam ser revistos (dívida). |
| Explorer com fonte Azure real (EXPL-05) | Bloqueado | — | Sem credencial autorizada. Procedimento em `docs/runbooks/validacao-explorer-azure.md`. |
| Instalação e migração no Windows com dados reais, DPAPI | Não executado | — | Ambiente Linux. Procedimento em `docs/runbooks/migracao-e-rollback.md`. |

### Continuidade sem o Tesseract

Nenhum processo do Tesseract estava em execução durante estes comandos.

| Comando/procedimento | Resultado | Tempo |
|---|---|---|
| `capability validate` do pacote de exemplo | Aprovado | 411 ms |
| `capability verify` com a política de engenharia | Aprovado | 417 ms |
| `capability verify` com política que exige evidência real | Reprovado, como esperado: a evidência é sintética | 426 ms |
| `allocation run` | Aprovado: conservação por moeda e período | 333 ms |
| `allocation compare` | Aprovado: CC-100 −20,00 e CC-200 +20,00 | 332 ms |

No consumidor de referência, um cliente MCP genérico produziu este resultado, em 7 s no total:

- `tools/list` retorna 2 tools;
- a chamada direta à 3ª tool é negada;
- após a revogação, um processo novo mantém o bloqueio;
- a reativação explícita restaura o acesso;
- os eventos ficam em `events.jsonl`.

Saídas brutas em `test-results/continuidade/`, que é ignorado pelo Git.

**Capturas de tela:** antes e depois em `test-results/depois/` (ignorado pelo Git). Foram revisadas a página inicial, o catálogo, o Explorer, a Alocação, a Homologação, a página de IA e o Design system.

## Problemas e riscos

- **Formato do pacote provisório:** pode mudar quando DM-06 for respondida. A versão `schemaVersion` e os vetores de conformidade reduzem o custo da mudança.
- **Itens de UX parciais:**
  - UX-01: o teste com usuário não foi feito;
  - UX-07 e UX-16: não revistos;
  - UX-09: as páginas de consulta legadas ainda não usam `ErrorRecovery`;
  - UX-10: o controle corporativo de revogação depende de DM-08.
- **Validação local:** a fonte Azure do Explorer só foi validada por teste de unidade com adaptadores simulados.
- **Alto contraste do sistema:** `forced-colors` ainda sem regras dedicadas.
- **Specs E2E legados:** desatualizados desde a missão 22, falham igualmente na baseline.

## Publicação

- **Branch publicada:** `evolucao/workbench-2.2` em `origin`, por autorização explícita do solicitante ("faça um branch e push").
- **Pull Request/CI:** não aberto.
- **Merge:** não realizado. A `main` continua em `f011e0b`.

## Pendências e evolução

Ver `docs/specs/pendencias-externas.md` (DM-01..08, IA-01) e `docs/arquitetura/arquitetura-alvo-v2.md` §8.

Homologação corporativa, integração com a plataforma de dados, o agente analítico e a IA corporativa, e produção do MCP FinOps **não** estão concluídos: dependem de validação externa.

Para executar:

```powershell
git fetch origin
git switch evolucao/workbench-2.2
.\update.ps1
.\start.ps1
```
