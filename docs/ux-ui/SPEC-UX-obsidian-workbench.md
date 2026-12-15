# SPEC-UX — Obsidian Workbench

- **Estado:** Proposta para aprovação (14/12/2026). Decisões abertas em [decisoes-propostas.md](decisoes-propostas.md).
- **Base:** `poyato70/tesseract`, missão 24 (`ff4ef5d`) + correções `fix/mcp-multiconexao-node-preflight`.
- **Protótipo:** [prototypes/workbench.html](prototypes/workbench.html). **Evidências:** [../relatorios/evidencias/missao-25/](../relatorios/evidencias/missao-25/).
- **Legenda:** ✅ comprovado · 🔶 hipótese · 🎨 preferência estética.

## 1. Assessment da versão atual

| # | Achado | Tipo | Impacto | Evidência / local | Recomendação | Critério de aceite |
|---|---|---|---|---|---|---|
| A1 | Conectar identidade derrubava todas as conexões MCP | ✅ | Alto | `connections/routes.ts`, `mcp/registry.ts` | **Corrigido** (ADR-009) | `tests/mcp/mcp-multi-connection.test.ts` |
| A2 | Preflight só aceitava Node 22/24 e aceitava 22.21.0 | ✅ | Médio | `preflight.ps1:178` | **Corrigido** (`[version] > 22.21.0`) | `tests/server/preflight-core.test.ts` |
| A3 | Splash suprimida com movimento reduzido e só 1×/sessão | ✅ código / 🔶 causa no host | Médio | `ds/Opening.tsx`; Windows `MinAnimate=0` | Variante estática com movimento reduzido (§10) | Splash visível em ambos os modos, ≤ 1,2 s, pulável |
| A4 | Não há About | ✅ | Médio | busca por "about/sobre" sem resultado | Spec §9 | Versões vindas de runtime/lockfile |
| A5 | Breadcrumb e rotas: `/` é o Mapa, não há Home | ✅ | Médio | `shell/routes.ts` | Home real em `/` (D5) | Breadcrumb `Home > Módulo > Funcionalidade`, segmentos clicáveis |
| A6 | 9 áreas de 1º nível + ~40 páginas | ✅ | Médio | `shell/routes.ts` `areas` | Rail com 5 grupos (D1) | Qualquer página em ≤ 2 cliques ou Ctrl+K |
| A7 | IA com finalidades fixas e sem contexto de tela | ✅ | Médio | `server/ai/provider.ts` | Tess + `WorkspaceContext` (ADR-008) | Contexto sem segredos (teste de redaction) |
| A8 | Easter egg depende do footer | ✅ | Baixo (risco de regressão) | `App.tsx:927` | Mover para Status Bar e About | Teste e2e clica "Viemos em paz" e abre a animação |
| A9 | Folhas CSS legadas com cores fixas | ✅ | Médio | ADR-007 Consequências | Migração para tokens (fatia DS-2) | `npm run ds:tokens` sem valores literais nos componentes |
| A10 | Nós do mapa carregam muito texto e ações | 🔶 (precisa screenshot do ambiente real) | Médio | ADR-007, missão 24 | Gramática geométrica + inspetor (§6) | Nó mostra só ícone, nome e 1 indicador |
| A11 | CI só valida Node 24 | ✅ | Baixo | `.github/workflows/ci.yml` | Matriz 22.22 + 24 | CI verde nas duas |

Screenshots da interface atual com dados reais não foram capturados: exigiriam a instância do usuário, o que a regra do projeto proíbe. A comparação usa os prints existentes em `D:\DEV\FinOps\prints` e o protótipo.

## 2. Arquitetura da informação (proposta D1)

```
Home (/)                         Nível 0: workspace, estado, atenção, recentes, Tess
├─ Explorar
│  ├─ Mapa do ecossistema (/mapa)        Arquitetura · Rastreamento · Impacto* · FinOps*
│  ├─ FinOps Explorer (/investigacao/explorer) + Custos, Tag, Previsão, Orçamentos, Compromissos, Multicloud, Licenças, Hub, Correlação
│  └─ Discovery Board (/discovery) + Investigações, Necessidades (D4)
├─ Construir
│  ├─ Conexões & Inspector (/engenharia/integracoes) + Catálogo, Nova integração, Credenciais
│  ├─ Capabilities + Alocação de custos (D2), Agentes
│  └─ Experimentos: Laboratório de APIs, Avaliação de agentes
├─ Governar: Governança, Conhecimento
└─ Configurações: Assistência de IA, Aparência (tema), Diagnóstico, Sobre
* dependem de dados disponíveis; ocultos quando indisponíveis
```

Nenhuma rota muda (exceto Mapa `/` → `/mapa`, com alias). `legacyPaths` continua.

## 3. Application Shell

| Elemento | Comportamento |
|---|---|
| Navigation Rail | 56 px compacto / 232 px expandido; fixável (`localStorage`); fixado **empurra** o conteúdo; flutuante sobrepõe só quando não fixado; setas ↑↓ e Enter; área ativa com barra + peso, não só cor |
| Top bar | Breadcrumb `Home > …`; busca Ctrl+K; estado operacional (identidade ativa, nº MCP conectados); botão Tess |
| Workspace | Conteúdo do módulo; composição própria por módulo |
| Contextual Inspector | Painel à direita, 360 px, abre ao selecionar entidade; abas Resumo · Relações · Atividade · Técnico (Níveis 1→3) |
| Tess | Painel à direita, redimensionável 320–640 px; convive com o inspetor (empilha em < 1280 px) |
| Activity Tray | Gaveta inferior com operações em andamento/recentes, aberta pela Status Bar |
| Status Bar | 24 px: versão, ambiente, Node efetivo, "Viemos em paz" (easter egg), atividades |

## 4. Navegação, breadcrumb e Command Palette

- Breadcrumb começa em **Home**; segmento intermediário é link só se for rota válida (grupo sem rota = texto).
- Ctrl+K: funcionalidades, workspaces, MCPs, tools, capabilities, docs, configurações, atividades e ações. Fonte = registro de rotas + listas já autorizadas pela API da sessão; ação executável passa pelo mesmo endpoint (autorização, confirmação e auditoria inalteradas). Resultado mostra tipo + caminho.
- Meta: qualquer página em ≤ 2 cliques a partir do rail ou 1 busca.

## 5. Linguagem visual e Design System

- Tokens semânticos (`--surface`, `--surface-elevated`, `--border`, `--text`, `--text-muted`, `--accent`, `--info`, `--ai`, `--warn`, `--critical`, `--focus`). Componentes usam só tokens (ADR-010).
- Tema Noturno (Obsidian) com a paleta de referência; Tema Claro = ADR-007; Automático segue `prefers-color-scheme`; preferência persistida.
- Contraste medido no protótipo (script `ds:contrast` a estender): texto primário/secundário ≥ 4.5:1, bordas de foco ≥ 3:1.
- Tipografia: sans do sistema (Segoe UI Variable/Inter) para interface; monoespaçada (Cascadia Code/JetBrains Mono) para IDs, JSON, versões.
- Glass moderado só em overlays (palette, Tess, inspetor): `backdrop-filter: blur(12px)` + borda 1 px. Sem neumorfismo no Noturno.
- Inventário a consolidar (evitar duplicatas): Button, IconButton, Input, Select, Tooltip, Menu, Dialog, Drawer, Inspector, Table, Tree, Graph, StatusBadge (forma + texto), Spinner/Skeleton, EmptyState, ErrorState, DisconnectedState, UnauthorizedState.

## 6. Ecosystem Explorer

- Gramática: Agente = estrela; LLM = círculo luminoso; Gateway MCP = hexágono duplo; Servidor MCP = hexágono; Tool = círculo pequeno subordinado; Capability = losango; Registry = retângulo com abas; Identidade = escudo-chave; Guardrail = escudo; Banco = cilindro; API = retângulo arredondado; Consumidor = janela; Provedor externo = grupo tracejado expansível (Azure/AWS/GCP).
- Estado por **forma + ícone + texto** (conectado ●, indisponível ⊘, não autenticado 🔒), nunca só cor. Legenda sempre acessível.
- Nó no estado inicial: ícone, nome, ≤ 1 indicador. Tools ficam recolhidas no servidor (badge "12 tools"). Zoom < 0,6 oculta rótulos de tools.
- Modos: **Arquitetura** (topologia declarada) e **Rastreamento** (execuções observadas) prioritários; **Impacto** e **FinOps Overlay** só aparecem com dados. Cada modo rotula a origem: declarado · observado · inferido · simulado.
- Alternativa acessível: aba "Lista" com a mesma árvore (Tree com aria-level), sincronizada com a seleção.

## 7. Investigação de atividades

- Entrada: lista de atividades (Activity Tray ou modo Rastreamento). Seleção abre a linha do tempo de etapas sobre o mapa: chamada síncrona (linha cheia), telemetria assíncrona (tracejada), publicação de dados (pontilhada).
- Zonas de confiança: Local (máquina do usuário) · Microsoft Entra · Azure / AWS / GCP (grupos expansíveis); fronteiras desenhadas como contornos.
- Inspetor da etapa: correlação interna (`requestId`) e externa (`x-ms-request-id` etc.), tentativas/retries, falha, política aplicada, modelo, tool, tokens in/out, custo **estimado** vs **confirmado** (rótulos distintos; ausente = "não disponível").
- Animação só para eventos reais ou **replay** explicitamente rotulado; controles Pausar/Retomar/Passo; desativada com movimento reduzido (passo a passo estático).
- Metadados mascarados por padrão; "Mostrar" respeita permissão e é auditado.

## 8. Tess — assistente contextual (ADR-008)

- Mesma configuração de *Configurações > Assistência de IA* (`AiProvider`); nenhuma nova configuração de provedor/modelo.
- Mascote: `Mascote_Tess_idle.png` em repouso; `Tess.gif` só durante processamento e na apresentação; movimento reduzido → sempre estática. Indisponível (`UnconfiguredAiProvider`) → mascote em cinza + "Assistência de IA não configurada" + link para configurar. Não redesenhar.
- Painel: histórico preservado entre rotas na sessão; chips de contexto visíveis e removíveis ("Usando: Mapa · MCP azure-full · filtro Assinatura X"); rótulo do tipo de resposta: Explicação · Recomendação · Sugestão de ação. Ação efetiva = botão que chama o fluxo existente com confirmação.
- Sem informação suficiente → resposta declara a lacuna.
- Exemplos por tela conforme pedido (Mapa, Conexões, Explorer, Governança) aparecem como sugestões iniciais derivadas de `WorkspaceContext.screen.purpose`.

## 9. About

- Acesso: logotipo (clique), Ajuda, Ctrl+K "Sobre", Status Bar.
- Nível 0: logotipo, Tess, definição, versão, build, commit, ambiente.
- Nível 1 (expansível): Node efetivo (`process.version`), npm (`npm_config_user_agent` ou `npm -v` no build), Next/React/Fastify/MCP SDK/MSAL/Recharts/Vite/Vitest/Playwright **lidos de `node_modules/*/package.json` instalados**, não do `package.json` raiz; persistência (ADR-005).
- Nível 2: inventário de licenças gerado no build (`dist/licenses.json`) com nome, versão, licença; avisos obrigatórios.
- Valor ausente = "não disponível". Endpoint novo `GET /api/about` (somente leitura, sem segredos).
- "Copiar informações do ambiente": texto com versões, SO, arquitetura e flags de diagnóstico; sem tokens, IDs de tenant/cliente, caminhos de usuário mascarados.

## 10. Splash Screen

- Mantém `ds/Opening.tsx` (hipercubo) e acrescenta: nome, versão efetiva e Tess idle.
- Movimento reduzido: **variante estática** (sem animação) por até 600 ms, em vez de suprimir.
- Duração máxima 1,2 s; desaparece quando o bootstrap termina **ou** no tempo máximo, o que vier antes; qualquer tecla/clique pula; não bloqueia a interface (pointer-events: none).
- Status mostrado apenas se real (ex.: "Carregando configuração" enquanto `api.bootstrap()` está pendente). Sem barra de progresso fictícia.
- Continua 1×/sessão; opção em Aparência: "Mostrar apresentação ao iniciar".

## 11. Instalador (implementado)

Mínima: > 22.21.0 (`Test-NodeVersionSupported`, `[version]`). Recomendada: LTS corporativa vigente. Testada: 24 na CI (A11 propõe 22.22 + 24). Incompatibilidade comprovada: nenhuma encontrada.

## 12. Backlog incremental

| Fatia | Entrega | Depende | Risco | Rollback |
|---|---|---|---|---|
| F0 | MCP multi-conexão + instalador | — | Baixo | **Feito** — branch `fix/mcp-multiconexao-node-preflight` |
| F1 | Tokens semânticos + tema Noturno/Automático (ADR-010) | — | Médio (CSS legado) | Desligar classe `theme-dark` |
| F2 | Shell: rail agrupado, breadcrumb Home, Status Bar com easter egg | F1 | Médio | Flag `shell=v2` |
| F3 | Home Nível 0 + Mapa em `/mapa` | F2 | Baixo | Alias reverso |
| F4 | Command Palette consolidada | F2 | Baixo | — |
| F5 | About + `/api/about` + licenças no build | F2 | Baixo | Remover rota |
| F6 | Splash com variante estática | F5 | Baixo | Reverter componente |
| F7 | Explorer: gramática + inspetor + vista em lista | F1 | Alto | Flag por modo |
| F8 | Tess painel + `WorkspaceContext` v1 + redaction | F2, ADR-008 | Alto (segurança) | Flag `tess` |
| F9 | Rastreamento de atividades com dados reais | F7, telemetria existente | Alto | Flag |
| F10 | Migração do CSS legado para tokens | F1 | Médio | Por folha |

## 13. Critérios de aceite transversais

- Easter egg "Viemos em paz" presente e funcional em todo commit (teste e2e).
- Axe sem violações sérias nas telas Home, Mapa, Conexões, About.
- Nenhum valor de cor literal em componentes novos.
- Nenhum dado sintético na aplicação real.
- `WorkspaceContext` nunca contém campos da lista proibida (teste de redaction).
- Toda animação tem caminho estático sob `prefers-reduced-motion`.
