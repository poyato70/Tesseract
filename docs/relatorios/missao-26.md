# Missão 26 — Análise de UX/UI do usuário (versão 2.1.0-rc.1)

## Identificação

- **Estado atual:** Implementado e validado em servidor isolado; aguardando revisão no PR.
- **Início:** 14/12/2026.
- **Repositório:** `poyato70/Tesseract`.
- **Branch:** `fix/mcp-multiconexao-node-preflight` (worktree isolado `ux/fases-restantes`).
- **Commit inicial:** f39742f.
- **Pull Request:** https://github.com/poyato70/Tesseract/pull/2.

## Objetivo e escopo

Responder à análise do usuário sobre instalação e interface: nome antigo do produto, `/_not-found`, Home, cabeçalho, notificações, barra lateral, mapa e a diretriz geral de priorizar comunicação visual e mover texto secundário para ajuda sob demanda.

Restrições mantidas: nenhum dado inventado, nenhuma atividade simulada no mapa, instância real (porta 4317) não usada.

## Entregas

| Ponto da análise | O que mudou | Onde |
|---|---|---|
| Nome "Azure Cost Local" na instalação | `package.json`/lock agora `tesseract` (o npm passa a exibir `tesseract@2.1.0-rc.1 build`); cliente MCP se identifica como `tesseract` com a versão real; `/api/health` responde `app: "Tesseract"`; `service.ps1` aceita `Tesseract*` (compatível com instâncias antigas) e mostra a versão ao iniciar | `package.json`, `package-lock.json`, `src/server/{app,mcp/registry,chat/copilot}.ts`, `service.ps1` |
| `/_not-found` | Explicação: é a página 404 que o Next.js gera automaticamente no build estático. Não é erro; o Tesseract resolve rotas no cliente e redireciona caminhos desconhecidos para a Home | — |
| Home | Título "Workbench", texto genérico e o rótulo "Próximas ações" removidos. Ambiente vazio: um único chamado dominante com a Tess. Com integrações: faixa de estado compacta (valores zerados esmaecidos), **um** próximo passo recomendado em destaque, atalhos compactos com descrição em tooltip, atividade relevante em linguagem simples. Termos em português ("ferramentas", "capacidades") | `src/web/shell/HomeView.tsx`, `NextActions.tsx` |
| Cabeçalho | "Governança atualizada às…" virou tooltip do botão Atualizar. "Somente leitura" virou ícone com explicação. Status "Azure · desconectado" saiu do cabeçalho global (fica no contexto das integrações e credenciais) | `Topbar.tsx`, `MapPage.tsx` |
| Notificações | O sino abre e fecha um painel de Notificações (fecha também com Esc e clique fora). Lista só o que não é rotina, em frases como "Descoberta de ferramentas · <integração> · conectado"; o texto técnico fica em tooltip e em Atividade e auditoria | `Topbar.tsx`, `src/web/trace/activity.ts` (`describeEvent`) |
| Diagnóstico | Leituras de rotina ocultas por padrão (filtro com contagem). Título de cada operação vem da etapa mais informativa. "Operação req-xx" virou "Identificador técnico" em monoespaçado; "custo/tokens: não disponível" saiu da tela (continua no rastro exportado). Log técnico recolhido, com aparência de console monoespaçado. "Aplicação local" passou a "Tesseract (local)", aceitando o nome antigo em logs exportados | `ActivityTrace.tsx`, `Diagnostics.tsx`, `src/shared/diagnostic-source.ts` |
| Breadcrumb | Home › Módulo › Página (a área funcional fica só no rótulo acima do título), sem quebra de linha; em telas estreitas mostra Home › Página | `App.tsx`, `shell-workbench.css` |
| Barra lateral | Não expande mais ao passar o mouse: expandir/recolher é explícito e empurra o conteúdo, nunca o cobre. Aberta por padrão em telas ≥ 1280 px. Removidos o bloco de perfil e o cartão "Próximo passo" (duplicavam a Home). Cores fixas do tema claro trocadas por tokens: texto legível nos dois temas | `Sidebar.tsx`, `shell-workbench.css` |
| Mapa | Conexões com fluxo tracejado em movimento (direção). Partículas e brilho **só** com atividade real observada: rápida (≤ 20 s), lenta (≤ 15 min), vermelha em falha. Nós ligados a atividade real pulsam. Cor própria por tipo além da forma; estado como selo colorido; espaçamento reduzido; legenda visual com ajuda em tooltip. Movimento desligado com `prefers-reduced-motion` | `EcosystemMap.tsx`, `ecosystem-model.ts`, `shell-workbench.css` |
| Diretriz geral | Componente `Tip`/`HelpTip` (hover e foco de teclado, ligado por `aria-describedby`) usado para mover textos secundários para ajuda sob demanda | `src/web/ds/Tip.tsx` |

## Validação observada

- vitest: 90 arquivos, 363 testes aprovados (novos: mensagens legíveis, eventos MCP, origem local compatível).
- `tsc --noEmit` e `npm run build` sem erros; o build exibe `tesseract@2.1.0-rc.1 build`.
- `scripts/ux-app-validate.mjs`: 17/17 no servidor isolado (porta 4399, dados sandbox).
- Capturas em `docs/relatorios/evidencias/missao-26/` (claro e noturno): Home vazia e com integração, mapa vazio e com integração, atividade, notificações, tooltip de somente leitura, menu recolhido. A integração usada nas capturas é a fixture sintética `tests/fixtures/gov-three-tools-server.ts`, criada só no sandbox.

## Sem validação

- Partículas de atividade com chamada real de ferramenta: a fixture usada só listou ferramentas (sem `tools/call`), então as capturas mostram o mapa sem partículas; a lógica de destaque está coberta por testes de unidade.
- Ambiente corporativo (azmcp real, credenciais reais).
