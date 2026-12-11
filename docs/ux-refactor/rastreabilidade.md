# 11. Matriz de rastreabilidade

Legenda de evidência: **U** = teste unitário (`tests/web/visual-first.test.ts`, `tests/web/evolucao-ux.test.ts`) · **E** = jornada e2e (`tests/e2e/evolucao-22-jornadas.spec.ts`) · **A** = axe WCAG 2.2 AA · **V** = inspeção visual com dados sintéticos interceptados (missão 24) · **C** = código inalterado (componente ou rota preservados sem edição).

## A. Requisitos do documento estratégico

| Item estratégico/funcional | Implementação/rota antes | Destino visual | Evidência de preservação | Riscos / a validar |
|---|---|---|---|---|
| Workbench de pesquisa, engenharia, experimentação, investigação e validação (§1) | Shell 2.2, 5 áreas | 9 áreas por jornada; Mapa como entrada | U (menu × páginas), E1 | Agrupamento a validar com o PO |
| Substituível; conhecimento durável fora da app (princípio central, §6, §11) | Pacotes portáveis, CLI `capability`, runbooks | Conhecimento; ação "Ver JSON"; próximo passo "publicação fora do Tesseract" | C (CLI, runbooks, package.ts intocados) | — |
| Repositório versionado como ativo (§7) | `docs/`, `capabilities/`, `skills/` | Conhecimento → Artefatos; gap de Necessidade aponta para o repositório | C | Onde registrar Necessidades (F8) |
| Workbench restrito × publicação governada (§2, ADR-001) | Homologação exporta candidato; não publica | Estado "Publicada" nunca atribuído localmente; efeito declarado nas ações | U (exposureOf), V | — |
| Valor de curto prazo + fundação em paralelo (§5) | — | KPI "Tempo economizado: Não medido" (gap explícito); roadmap F1–F9 | V | Medição antes/depois depende do piloto |
| Capability Registry (§5) | Store da Homologação | Nó "Capability Registry" no Mapa; KPI capabilities | U, V | Registry é local; registro corporativo é dependência externa |
| Contratos versionados e validação independente (§5, §7) | `contractDigest`, `validatePackage`, CLI | Ver JSON com contratos; avisos de contrato alterado (invalidada) | U (aviso), C | — |
| Allowlist determinística (§8) | Aprovação de tools por schema hash; política de tools | Tools com aprovação e efeito no nó/painel/dashboard | U (toolsOf), V | — |
| Revogação emergencial e suspensão (§5, §8) | `POST /governance/candidates/:id/suspend` | Estado Suspensa/Invalidada em vermelho/âmbar no Mapa, Board e Dashboard; ação leva à Homologação | U, V, C (rota) | Revogação corporativa (fora do Tesseract) é dependência externa |
| Continuidade operacional (§5, §8) | `docs/runbooks/continuidade-sem-tesseract.md` | Conhecimento | C | — |
| Identidade e menor privilégio (§8) | Credenciais, modos aplicação/delegado/token | Nós de identidade; relação "autentica"; KPI Credencial; aviso de credencial pendente | U, V | — |
| Leitura × escrita (§8, §9) | Escrita bloqueada por política | Selos Leitura / Escrita · bloqueada / Desconhecida · bloqueada; cada ação declara o efeito | U, V, A | — |
| Auditoria (§8) | Diagnóstico e atividade | Governança → Atividade e auditoria; seção Atividade do painel; timeline e heatmap | C, V | Retenção é da sessão (memória) |
| Promoção proporcional ao risco (§8) | Etapas da Homologação | Board Experimento → Validação → Decisão | U | — |
| Estados de exposição (§8) | Estados derivados SPEC-GOV | Mapeamento explícito (`exposureOf`) e selo de exposição | U (8 casos) | "Em descoberta" = descoberta sem capability |
| FinOps Explorer (§3) | `/investigacao/explorer` | Área própria; nó de capacidade nativa ligado ao ARM | E3, A | — |
| Cost Allocation Advisor (§3) | `/investigacao/alocacao` "Alocação de custos" | Capabilities → "Cost Allocation Advisor"; nó nativo | E4, A | Renomear o título deve ser validado |
| MCP Capability Governance (§3) | `/engenharia/homologacao` | Governança; nó nativo ligado ao Registry; Criar Tool e Abrir candidato chegam com a intenção aplicada | V, C | — |
| Discovery → avaliação → experimento → homologação → promoção (§4, §13) | Etapas na Homologação | Discovery Board com as 5 etapas | U, V, A | "Necessidade" sem persistência (gap) |
| Critérios de tela (§9): estado explícito; fonte e atualização; fato × hipótese; risco antes da execução; quem é responsável; contrato fora da UI | Parcial por página | Saúde + exposição em todo nó/card; "Governança atualizada às…" e alerta de dado velho; hipótese/evidência separadas no Board; efeito por ação; responsável no Board; Ver JSON | U, V, A | Páginas legadas ainda não seguem todos os critérios (F7) |
| MCPs, tools, resources, prompts (§9 Connections & Inspector) | Aba Testar (tools, prompts, resources via `inspect`) | Conexões & Inspector; dashboard + aba Testar intacta | C | Resources/prompts não aparecem no Mapa (só na aba Testar) |
| Agentes, workflows, integrações, serviços, dependências | Agentes, orquestração MCP, integrações | Nós de agente com relação "consome"; fontes de dados | U, V | Workflows (orquestração) não viram nós: não há relação declarada estável para desenhar |

## B. Inventário de páginas e funções existentes (todas preservadas)

| Página (id) | Rota | Área antes → depois | Evidência |
|---|---|---|---|
| home | `/` | Workspace → **Mapa** (agora o Flowchart) | E1, E2, E7, A |
| overview (Centro operacional, conteúdo do antigo `/`) | `/workspace/centro-operacional` (nova) | → Mapa | E1, A, C (componente `Overview` intocado) |
| discovery-board | `/discovery` (nova) | → Discovery Board | E1, A, U |
| investigations | `/investigacao/investigacoes` | Investigação → Discovery Board | U (ida e volta), C |
| integrations / integration / integration-new / catalog | `/engenharia/...` | Engenharia → Conexões & Inspector | U, C; aba Visão ganhou painel, outras abas intactas |
| accesses | `/configuracoes/credenciais` | Configurações → Conexões & Inspector | U, C |
| explorer, costs, tag-costs, forecast, budgets, benefits, multicloud, copilot-seats, hubs, finops-correlation | `/investigacao/...` | Investigação → FinOps Explorer | E2, E3, U, C |
| api-lab, agent-lab | `/engenharia/...` | Engenharia → Experimentos | U, C |
| capabilities, allocation, agents | `/workspace/capacidades`, `/investigacao/alocacao`, `/engenharia/agentes` | → Capabilities | E4, A, U |
| governance, diagnostics, new_features_ux | `/engenharia/homologacao`, `/configuracoes/{diagnostico,observabilidade}` | → Governança | A, U, C (+ prop opcional `intent`) |
| knowledge, chat, help | `/conhecimento/...` | Conhecimento (igual) | U, C |
| ai-settings, design-system | `/configuracoes/...` | Configurações (igual) | A, U |
| Aliases das missões 21 e 22 (`/conexoes/*`, `/finops/*`, `/ia/*`, `/operacao/*`, `/ajuda`, `/new_features_ux`) | — | Continuam reescrevendo para o canônico | U (UX-08), E1 |
| Ids legados de `onNavigate` (`mcps`, `mcp-analysis`, `discovery` → catálogo) | — | Preservados; o Board usa o id `discovery-board` para não colidir | U |

## C. Funções existentes pouco descritas no documento (também preservadas)

Login Microsoft em janela separada e credencial de aplicação (MSAL); seleção de fonte de dados API Azure × integração MCP; filtros de escopo (assinatura, grupo, período, base de custo); Laboratório de APIs ARM; Previsão, Orçamentos, Compromissos, Multicloud (AWS/GCP), Licenças Copilot, FinOps Hub (KQL/FOCUS), Custos por tag, Correlação MCP; Advisor quick start; seletor de escopo ARM; busca no MCP Registry; exportação `mcp.json` para o Copilot; orquestração MCP; Chat opcional com insights; Avaliação de agentes; Observabilidade global; Diagnóstico; catálogo do Design System; abertura animada e mascote Tess; Ctrl+K; migração da paleta antiga; atualização ao vivo a cada 15 s. **Nenhum desses arquivos foi alterado**, exceto o que está listado em `../relatorios/missao-24.md`.

## D. Conflitos registrados

| Conflito | Escolha (menor mudança) |
|---|---|
| Id `discovery` já significa "catálogo" para páginas legadas | Página nova com id `discovery-board`; alias legado mantido |
| "Criar Tool" da referência × Tesseract não cria tools em servidores | "Criar Tool" abre o formulário existente de capability governada a partir de um contrato descoberto; nada é escrito no MCP |
| Referência mostra "Tempo economizado" e "Progresso" com números | Tempo economizado = "Não medido" (gap); progresso = posição da etapa, declarado como não sendo métrica |
| `/` deixa de ser o painel anterior | Painel preservado em `/workspace/centro-operacional`; "Próximas ações" continua em `/` |
| Teste ADR-004 fixava `#ECECEC` | Atualizado para o marfim do ADR-007; paridade e contraste continuam testados |
