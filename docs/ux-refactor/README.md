# Refactoring Visual First do Tesseract (missão 24)

> **Mostrar primeiro. Explicar apenas quando solicitado.**

Base: `evolucao/workbench-2.2` (commit `1e50956`). Fonte de verdade de estratégia e limites: *Tesseract — Definição Estratégica, Funcional e Arquitetural* v0.1 (10/12/2026). Referências visuais: Discovery Board, nó "MCP Server" com ações embutidas e UI kit Soft UI (marfim, menta, vermelho semântico).

| Documento | Conteúdo |
|---|---|
| Este arquivo | Visão geral, plano, arquitetura de navegação e roadmap (entregáveis 1, 2 e 10) |
| [flowchart-e-dashboards.md](flowchart-e-dashboards.md) | Arquitetura visual e princípios do Flowchart; dashboards de MCP; Discovery Board (3, 8 e 9) |
| [design-system-e-componentes.md](design-system-e-componentes.md) | Tokens, regras de uso, componentes e Progressive Disclosure (4, 5 e 7) |
| [wireframes.md](wireframes.md) | Wireframes conceituais das jornadas e telas principais (6) |
| [rastreabilidade.md](rastreabilidade.md) | Matriz requisito/função → rota atual → destino visual → evidência (11) |
| [`../adrs/ADR-007-visual-first.md`](../adrs/ADR-007-visual-first.md) | Decisão de paleta e de navegação |
| [`../relatorios/missao-24.md`](../relatorios/missao-24.md) | Execução, verificações e limitações |

## 1. Plano de refactoring

| Etapa | Dependência | Risco principal | Mitigação aplicada |
|---|---|---|---|
| 1. Inventário e linha de base | — | Mudar algo sem saber o estado anterior | Typecheck, 319 testes unitários, jornadas e22 e axe medidos **antes** de editar |
| 2. Tokens (marfim, menta, vermelho semântico) | 1 | Perder contraste ou divergir de `tokens.json` | `ds:contrast` (24 pares) e teste de paridade `tokens.css` × `tokens.json` |
| 3. Navegação por jornada | 1 | Quebrar deep links e aliases | Só o agrupamento muda; todos os caminhos da 2.2 continuam canônicos; teste de ida e volta para 18 caminhos |
| 4. Flowchart como entrada (`/`) | 2, 3 | Grafo decorativo ou com dados inventados | Modelo puro (`ecosystem-model.ts`) com testes; cada nó e relação vem do cadastro ou da Homologação |
| 5. Discovery Board (`/discovery`) | 4 | Inventar oportunidades | Projeção dos estados derivados da Homologação; "Necessidade" exibida como gap |
| 6. Dashboards de MCP | 4 | Métricas simuladas | Só eventos da sessão; p95/volume/disponibilidade aparecem como gap |
| 7. Progressive Disclosure transversal | 2 | Esconder risco | Descrição de página recolhida; avisos, permissões e efeitos continuam visíveis |
| 8. Verificação | todas | Regressão | Typecheck, unitários, build, e22, axe com e sem dados, telas inspecionadas em 1440 e 390 px |

## 2. Arquitetura de navegação

A navegação segue o §9 do documento. **Nenhuma rota foi removida ou renomeada**; o que mudou foi a área a que cada página pertence (menu, breadcrumb, Ctrl+K). Rotas novas: `/` passa a ser o Mapa; o painel anterior está em `/workspace/centro-operacional`; o Board em `/discovery` (alias `/discovery-board`); `/mapa` é alias de `/`.

| Área | Pergunta (§9) | Páginas (rota canônica) |
|---|---|---|
| **Mapa** | Como o ecossistema está ligado agora? | Mapa do ecossistema `/` · Centro operacional `/workspace/centro-operacional` |
| **Discovery Board** | O que estamos aprendendo ou priorizando? | Oportunidades e decisões `/discovery` · Investigações `/investigacao/investigacoes` |
| **Conexões & Inspector** | Quais fontes e interfaces estão disponíveis e o que oferecem? | Integrações e MCPs `/engenharia/integracoes` (+ `/:id/{visao,testar,configuracao,atividade}`) · Catálogo `/engenharia/catalogo` · Nova integração · Credenciais `/configuracoes/credenciais` |
| **FinOps Explorer** | O que está acontecendo e quais relações importam? | Explorer · Custos · Previsão · Orçamentos · Compromissos · Multicloud · Licenças · FinOps Hub · Custos por tag · Correlação MCP (todas em `/investigacao/...`) |
| **Experimentos** | O que está em validação e sob quais limites? | Laboratório de APIs `/engenharia/laboratorio-apis` · Avaliação de agentes `/engenharia/avaliacao-agentes` · (testes de tools ao vivo: aba *Testar* de cada integração; evidências: Homologação) |
| **Capabilities** | Como combinamos entradas, saídas e regras numa capacidade? | Catálogo e composição `/workspace/capacidades` · Cost Allocation Advisor `/investigacao/alocacao` · Agentes `/engenharia/agentes` |
| **Governança** | O que precisa ser revisado, aprovado, publicado ou revogado? | Homologação e revogação `/engenharia/homologacao` · Atividade e auditoria `/configuracoes/diagnostico` · Observabilidade `/configuracoes/observabilidade` |
| **Conhecimento** | Quais contratos e decisões sustentam o comportamento? | Artefatos e skills · Assistente (opcional) · Guia |
| **Configurações** | — | Assistência de IA · Design system |

O Mapa é a entrada principal, mas não a única: menu lateral (recolhível, com dock móvel), breadcrumb e Ctrl+K continuam como acesso previsível. O Ctrl+K só navega, nunca executa.

**Decisões de agrupamento que precisam de validação do proprietário do produto:** *Credenciais* foi para Conexões & Inspector (é identidade de acesso às fontes), embora a rota continue em `/configuracoes/...`. *Atividade* e *Observabilidade* foram para Governança (trilha de auditoria). *Agentes* ficou em Capabilities (composição de consumidores). O título de `/investigacao/alocacao` passou a "Cost Allocation Advisor", o nome do documento.

## 10. Roadmap por fatias entregáveis

Cada fatia mantém a aplicação executável e as rotas válidas.

| Fatia | Estado | Conteúdo |
|---|---|---|
| F1 · Fundação visual | **Entregue** | Tokens ADR-007, camada `visual-first.css`, selos legados com contraste corrigido |
| F2 · Navegação por jornada | **Entregue** | 9 áreas, aliases, breadcrumbs, testes de rota e menu |
| F3 · Mapa | **Entregue** | Flowchart com dados reais, painel contextual, JSON, Criar Tool → Homologação |
| F4 · Discovery Board | **Entregue** | 5 etapas, KPIs, painel de oportunidade, gap "Necessidade" |
| F5 · Dashboards de MCP | **Entregue** | Painel no topo da aba Visão de cada integração |
| F6 · Progressive Disclosure | **Parcial** | `PageHeader` recolhe a descrição em todas as páginas do DS; páginas legadas (Custos, Hub, Multicloud…) ainda têm textos longos inline |
| F7 · Migração visual das páginas legadas | Próxima | Converter `lx-*`/`idt-*` restantes para componentes `ds-*`/`vf-*`; remover CSS legado só depois de cada página migrar |
| F8 · Persistência de Necessidades | Depende de decisão | Exige definir onde vivem (repositório versionado, §7) antes de qualquer tela de cadastro |
| F9 · Observabilidade de MCP | Depende de backend | p95, volume por tool e disponibilidade histórica precisam ser expostos pelo serviço antes de virar KPI |
