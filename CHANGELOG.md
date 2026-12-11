# Changelog

## Missão 24 — Visual First (não publicado)

- Mapa do ecossistema (`/`) como entrada principal: Flowchart com dados reais (identidades, Capability Registry, servidores MCP com tools, fontes, capacidades nativas, capabilities governadas, agentes), busca, filtros, zoom, legenda e painel contextual com resumo executivo, avisos críticos e ações com efeito declarado. "Criar Tool" abre a Homologação com a descoberta selecionada; "Ver JSON" mostra cadastro público e contratos.
- FinOps Discovery Board (`/discovery`): Necessidade (gap explícito) → Descoberta → Experimento → Validação → Decisão, a partir dos estados reais da Homologação.
- Painel operacional em cada integração MCP (aba Visão), com métricas só dos eventos da sessão e gaps de observabilidade explícitos.
- Navegação em nove áreas por jornada (documento estratégico §9), sem mudar rotas; painel anterior em `/workspace/centro-operacional`.
- Paleta Visual First (ADR-007): marfim, menta para ação/seleção, vermelho só semântico; 24/24 pares de contraste AA; descrições de página recolhidas em "Sobre esta tela".
- Documentação: `docs/ux-refactor/`; relatório `docs/relatorios/missao-24.md`.

## Evolução 2.2 — workbench FinOps (branch `evolucao/workbench-2.2`, não publicado como release)

- Identidade visual única neumórfica clara; seletor Índigo/Grafite removido com migração automática da preferência (ADR-004). Tokens exportáveis (`docs/design-system/tokens.json`) e contraste medido (`npm run ds:contrast`).
- Navegação por intenção em cinco áreas (Workspace, Engenharia, Investigação, Conhecimento, Configurações); endereços antigos continuam válidos (`docs/specs/mapa-de-rotas.md`).
- Catálogo "O que posso fazer", Próximas ações, Ctrl+K que só navega, recuperação de erros, loader maior, abertura com hipercubo e mascote Tess.
- Capability Governance: descoberta → candidato → evidência → pacote portável v0.1; CLI `npm run capability` independente do Tesseract; consumidor de referência de teste com allowlist e revogação.
- FinOps Explorer (fonte sintética e Azure) com investigação que separa evidência de hipótese.
- Cost Allocation Advisor: regras declarativas, decimal, conservação por moeda/período, CLI `npm run allocation`.
- Fronteira de IA opcional sem provedor inventado; registro de pendências externas; runbooks; arquitetura-alvo v2 com diagramas Graphviz.
- Detalhes: `docs/relatorios/missao-23.md`.

## Missão 22 — rebuild da experiência (não publicado)

- Navegação reordenada: Início → Integrações → FinOps → Agentes e IA → Operação, em sidebar de vidro recolhível.
- Integrar e testar na mesma página: `/integracoes/:id` com Mapa vivo, Testar, Configuração e Atividade. Endereços `/conexoes/*` redirecionam.
- Catálogo único (serviços prontos, MCP Registry, por provedor e manifesto) substitui Integração/Descoberta/Análise.
- Iteração 3: catálogo nativo (Azure FinOps/observabilidade, GitHub e GitHub Enterprise, Copilot via GitHub Models e Copilot local, AWS Billing/Pricing, Google BigQuery, OpenShift, Microsoft Learn, AWS Knowledge, servidores internos Hive/Db2/Teams/SMTP/LDAP); modo de credencial por variáveis de ambiente para conectores locais; exportação `mcp.json` para o Copilot; "Como funciona esta conexão"; loader tesseract em toda execução; interface compacta; skills FinOps P0 em `skills/`; guia `docs/implantacao-outro-host.md`.
- Detalhes: `docs/relatorios/missao-22.md`.

## 2.1.0-rc.1 — candidato de avaliação, não release estável

- Adiciona identidade de versão compartilhada entre interface e endpoint de health, mantendo compatibilidade com o campo legado `app`.
- Prepara preflight Windows sanitizado para ambiente, conectividade, proxy/TLS, políticas e pré-requisitos nativos.
- Revisa instalação para respeitar lockfile e políticas locais, validar artefatos e não instalar MCPs automaticamente.
- Revisa inicialização e atualização para observar o proxy do Node quando configurado pelo ambiente, preservar processos alheios e reconstruir após fast-forward.
- Adiciona material de avaliação corporativa e procedimentos Windows.
- O advisory transitivo `GHSA-fc5q-39xc-vjpf` foi retirado pelo GitHub em 18/11/2026; auditorias npm local integral e de produção passaram sem vulnerabilidades reportadas. O candidato permanece RC, sem aprovação de release estável, enquanto CI remota, instalação corporativa, proxy e dependência da PR #16 aguardam validação/revisão.
