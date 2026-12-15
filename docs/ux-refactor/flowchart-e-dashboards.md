# Flowchart, dashboards de MCP e Discovery Board

## 3. Arquitetura visual e princípios do Flowchart

Implementação: `src/web/visual/ecosystem-model.ts` (modelo puro, testado), `EcosystemMap.tsx` (canvas), `EntityInspector.tsx` (painel), `MapPage.tsx` (página `/`).

### Princípios

1. **Só o que existe.** Um nó existe se a entidade existe; uma relação existe se o cadastro a declara (`accessId`, `mcpConnectionIds`, `connectionId` do candidato) ou se foi observada (execução recente). Referências órfãs são descartadas (teste).
2. **Mostrar estado antes de texto.** Cada nó tem tipo (ícone + rótulo), saúde (cor + ícone + texto) e contagem de avisos. Estados críticos (falha, credencial pendente, escrita bloqueada, capability invalidada) viram aviso visível no nó e no topo do painel.
3. **Contexto preservado.** Selecionar um nó abre o painel ao lado; o grafo fica, as relações imediatas ficam em destaque e o resto fica plano e tracejado (sem perder contraste de texto).
4. **O mapa navega, não executa.** Toda ação leva ao fluxo existente. Cada ação declara o efeito: *somente leitura*, *executa só leituras aprovadas, no destino*, *registra capability local*, *altera o cadastro ao salvar*.
5. **Escala.** Colunas com mais de 12 nós são recolhidas com "Mostrar mais N"; tools ficam dentro do nó MCP (3 visíveis + contagem); filtros por tipo e busca reduzem o grafo; layout determinístico por colunas (sem simulação de forças, custo linear).
6. **Navegação alternativa sempre disponível.** Menu, breadcrumb e Ctrl+K continuam; nenhuma tarefa exige o grafo.

### Colunas e tipos

| Coluna | Tipos de nó | Origem dos dados |
|---|---|---|
| Identidades e registro | Identidade · Capability Registry | `GET /api/accesses` (referenciadas por integração/agente/sessão) · `GET /api/governance` |
| Servidores MCP | Servidor MCP (com tools e ações embutidas) | `GET /api/mcp-connections` + descoberta da Homologação |
| Fontes de dados | Fonte externa (por destino) + Azure Resource Manager | `targetLabel()` do cadastro |
| Capacidades e consumidores | 3 capacidades nativas do documento · capabilities governadas · agentes | Constantes do produto · candidatos · `GET /api/agents` |

### Relações (legenda)

`autentica` (tracejada) · `consulta dados` (cinza; vermelha se a última execução falhou nos últimos 15 min; pulso menta se ocorreu há menos de 20 s) · `expõe tools` e `governa` (menta) · `consome` (verde-escuro).

### Interação

Busca sem acento por nome, tipo, sublabel e tools (Enter seleciona o primeiro). Filtros por tipo (chips com `aria-pressed`). Zoom por botões ou Ctrl + roda; arrastar o fundo move; "Ajustar" reenquadra; o enquadramento se refaz quando o painel abre ou a janela muda. Escape limpa a seleção. Nós são botões (teclado e leitor de tela); `prefers-reduced-motion` remove pulsos e transições.

### Painel contextual — resumo executivo e aprofundamento

Sempre visível: tipo, nome, saúde, estado de exposição, avisos críticos, fatos (transporte, endpoint, preset, versão do cadastro, versão do servidor, tools aprovadas/descobertas, última execução) e ações.
Sob demanda (accordions): Relações imediatas (aberta) · Tools com efeito (leitura/escrita/desconhecida) e aprovação · Atividade da sessão · Governança (capabilities da integração) · Evidências (capability) · JSON.

### Nó MCP com ações embutidas (referência "MCP Server")

- **Criar Tool** → abre a Homologação já com a descoberta daquela integração selecionada (o formulário existente define nome exposto, finalidade e tools). Sem descoberta, o mapa explica que é preciso listar as tools antes; sem leituras, informa que escrita é bloqueada. Não existe criação de tool no servidor remoto: o Tesseract não escreve em MCPs.
- **Ver JSON** → diálogo com o cadastro público (sem segredos), os contratos descobertos e as capabilities derivadas; filtrável, copiável, com número de linha; foco preso no diálogo e Escape fecha.

## 8. Dashboards de MCP

Implementação: `src/web/visual/McpDashboard.tsx`, no topo da aba **Visão** de cada integração (`/engenharia/integracoes/:id`). Todo o conteúdo anterior da aba (diagrama vivo, ciclo de vida, execução, explicação da conexão) continua abaixo, e as abas Testar, Configuração e Atividade foram mantidas.

O painel se adapta a cada MCP, conforme o que ele oferece:

| Bloco | Dado | Fonte | Quando não há dado |
|---|---|---|---|
| Cabeçalho | Provedor e preset nativo, saúde, transporte, endpoint | cadastro + `nativePreset()` | Preset personalizado mostra o id |
| Tools aprovadas | aprovadas / anunciadas | cadastro ∪ descoberta ∪ lista viva da sessão | "não descobertas" + atalho para listar |
| Execuções na sessão | total, sucesso, falha | `sessionMetrics()` dos eventos | "nenhuma ainda" |
| Última execução | sucesso/falha, horário, duração observada entre eventos | `lastExecution()` | "—" |
| Credencial | pronta/pendente + modo | `identityReady()` | atalho para Configuração |
| Capabilities | quantidade e estados de exposição | Homologação | "governança indisponível" se a leitura falhar |
| Tools por efeito | barra empilhada leitura/escrita/desconhecida + aviso de escrita bloqueada | descoberta | estado vazio |
| Atividade · 15 min | heatmap por minuto (eventos/falhas) + linha do tempo de 60 min | `activityBuckets()` + `connectionEvents()` | barras vazias |
| Escopo e exposição | chaves do contexto de recurso (sem valores), versão do cadastro, data da descoberta, capabilities | cadastro + Homologação | "não definido / não registrada" |
| Gap | p95, volume por tool e disponibilidade histórica | **não fornecidos pelo backend** | mensagem explícita de gap |

## 9. Discovery Board

Implementação: `src/web/visual/discovery-model.ts` (testado) e `DiscoveryBoard.tsx`, rota `/discovery`.

| Etapa (§4) | Cards | Regra |
|---|---|---|
| Necessidade | — | **Gap**: o Tesseract não guarda necessidades. A coluna explica isso e aponta para Conhecimento; nenhuma necessidade é inventada |
| Descoberta | Integração com tools descobertas e sem capability | Tom de atenção quando só há escrita |
| Experimento | Capability `em-avaliacao` | Faltam testes aprovados no contrato atual |
| Validação | Capability `validada` | Falta a avaliação humana local |
| Decisão | `candidata`, `exportada`, `rejeitada`, `suspensa`, `invalidada` | Suspensa/invalidada pedem atenção |

KPIs: oportunidades ativas (antes da decisão), em validação, decisões registradas (com quantas pedem atenção) e **tempo economizado = "Não medido"**, porque não existe medição antes/depois (o documento pede essa medição no piloto, §5).
O painel da oportunidade traz hipótese, evidência (aprovadas/total + motivos), próximo passo, etapa no ciclo (progresso pela posição da etapa, não é métrica de negócio), responsável (quem registrou a decisão local) e atualização. "Nova oportunidade" abre a Homologação se já houver descoberta; se não houver, abre o Catálogo de conectores.

Estados de exposição (§8) derivados dos estados da Homologação: em-avaliacao → Experimental · validada → Uso interno validado · candidata/exportada → Candidata à promoção · suspensa → Suspensa · invalidada → Invalidada · rejeitada → Rejeitada localmente. **"Publicada" nunca é atribuída localmente**: publicação acontece fora do Tesseract (PR/CI no repositório do MCP FinOps).
