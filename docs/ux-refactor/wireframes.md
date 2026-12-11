# 6. Wireframes conceituais

Wireframes de baixa fidelidade das jornadas principais. As telas implementadas seguem estes esqueletos. Os nomes e números abaixo são ilustrativos e não são dados do produto.

## Mapa do ecossistema (`/`) — desktop

```
┌──────┬───────────────────────────────────────────────────────────────────────────────┐
│ ◎    │ Tesseract › Mapa do ecossistema          [ Buscar ou pedir ação… Ctrl K ] 🔔 │
│ ⊞    │ MAPA                                                                          │
│ 🔌   │ Mapa do ecossistema                          Governança atualizada 10:42 [↻]  │
│ 📊   │ ┌─KPI──────────┐┌─KPI──────────┐┌─KPI──────────────┐┌─KPI (vermelho se >0)─┐ │
│ ⚗    │ │ Servidores 3 ││ Tools apr. 5 ││ Capabilities 2   ││ Falhas 15 min 1      │ │
│ ≋    │ └──────────────┘└──────────────┘└──────────────────┘└──────────────────────┘ │
│ 🛡   │ ┌─Mapa─────────────────────────────────────────────┐┌─Painel do nó────────┐ │
│ 📖   │ │ [🔍 Buscar…] [Identidade][Registry][MCP][Fonte]… ││ SERVIDOR MCP      ✕ │ │
│ ⚙    │ │                                    [−] 95% [+][⤢]││ MCP FinOps          │ │
│      │ │ IDENTIDADES   SERVIDORES MCP   FONTES   CAPACID. ││ ⊗ Com falhas        │ │
│      │ │ ┌────────┐    ┌────────────┐   ┌─────┐  ┌──────┐ ││ ⚠ 1 falha · 1 escr. │ │
│      │ │ │App     │┄┄┄▶│ MCP FinOps │──▶│Fonte│  │Explo.│ ││ Transporte  HTTP    │ │
│      │ │ └────────┘    │ ⊗ falhas   │   └─────┘  └──────┘ ││ Tools       2 de 3  │ │
│      │ │ ┌────────┐    │ ● cost_q   │════════════▶┌─────┐ ││ [Abrir dashboard]◉  │ │
│      │ │ │Registry│═══▶│ ○ alloc_s  │             │Cap. │ ││ [Testar tools]   ◉  │ │
│      │ │ └────────┘    │[+Criar][{}]│────────────▶│Agen.│ ││ [Criar Tool]     ✎  │ │
│      │ │               └────────────┘             └─────┘ ││ [Ver JSON]       ◉  │ │
│      │ │ ┄ autentica ─ consulta ═ expõe/governa ─ consome ││ ▾ Relações (4)      │ │
│      │ └──────────────────────────────────────────────────┘│ ▸ Tools ▸ Atividade │ │
│      │ PRÓXIMAS AÇÕES  [Concluir 2 candidatos] [Investigar] └─────────────────────┘ │
└──────┴───────────────────────────────────────────────────────────────────────────────┘
◉ = somente leitura    ✎ = pode registrar/alterar algo no destino
```

## Discovery Board (`/discovery`)

```
 DISCOVERY BOARD
 FinOps Discovery Board                                [+ Nova oportunidade] [↻]
 [Todos] [Necessidade 0] [Descoberta 1] [Experimento 1] [Validação 0] [Decisão 2]
 ┌Oportunidades 2┐┌Em validação 1┐┌Decisões 2 (1 atenção)┐┌Tempo economizado: Não medido┐
 ┌Necessidade────┐┌Descoberta────┐┌Experimento─────┐┌Validação┐┌Decisão──────┐┌Painel──────────┐
 │ (gap) Sem     ││┌────────────┐││┌──────────────┐││ Nada    ││┌───────────┐││ Título         │
 │ registro de   │││● Fonte X:  ││││■ Consulta de │││ nesta   │││● Leitura  │││ [Experimental] │
 │ necessidades  │││ 3 tools    ││││ custos       │││ etapa   │││ orçamento │││ ◎ Hipótese     │
 │ → Conhecimento│││— 11 dez    ││││AP 11 dez     ││└─────────┘│││RF 10 dez  │││ ▥ Evidência    │
 └───────────────┘│└────────────┘│││1/2 evidências││           ││└───────────┘││ → Próximo passo│
                  └──────────────┘└┴──────────────┘┘           └─────────────┘│ ▓▓▓░░ 60%      │
                                                                             │ [Abrir na Hom.]│
                                                                             └────────────────┘
```

## Dashboard de MCP (`/engenharia/integracoes/:id`, aba Visão)

```
 [cabeçalho existente: nome · selo · Executar agora]   [Visão][Testar][Configuração][Atividade][Docs]
 PROVEDOR · PRESET
 ⊗ 2 falhas em 15 min · Streamable HTTP · https://…                          [{} Ver JSON]
 ┌Tools 2/3┐┌Execuções 3 (2✓ 1✗)┐┌Última: Falha 10:42┐┌Credencial: Pronta┐┌Capabilities 2┐
 ┌Tools por efeito──────────┐┌Atividade · 15 min───────────┐┌Escopo e exposição──────────┐
 │▓▓▓▓▓▓▓▓▓▓▓▓▓█████░░      ││ ▁▁▁▁▁█▁▁█▁▁▁█▁▁ (vermelho=falha)│ Contexto: subscription     │
 │● 2 leitura ● 1 escrita   ││ •——•——■  −60 min … agora     ││ Versão do cadastro v3      │
 │⚠ escrita não executável  ││                              ││ ✓ Consulta de custos [Exp.]│
 └──────────────────────────┘└──────────────────────────────┘└────────────────────────────┘
 ⓘ Gap: p95, volume por tool e disponibilidade histórica não são fornecidos pelo backend.
 [conteúdo anterior da aba: diagrama vivo, ciclo de vida, execução, explicação]
```

## Celular (390 px)

```
 ┌───────────────────────┐
 │ Tesseract › Mapa      │
 │ [Buscar… Ctrl K]      │
 │ Mapa do ecossistema   │
 │ ┌KPI 3┐ ┌KPI 5┐       │  KPIs em 2 colunas
 │ ┌KPI 2┐ ┌KPI 1┐       │
 │ [🔍 Buscar no mapa ]  │
 │ [chips por tipo ↵]    │
 │ ┌mapa: arrastar/zoom┐ │  ≥ 72% de escala; o resto por arraste
 │ └───────────────────┘ │
 │ painel do nó (abaixo) │  painel deixa de ser lateral < 1100 px
 │ [◎][⊞][🔌][📊][☰]      │  dock; item ativo em menta
 └───────────────────────┘
```
