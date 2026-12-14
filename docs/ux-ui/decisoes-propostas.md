# Decisões de design propostas (revisáveis)

O proprietário autorizou seguir sem novas perguntas. Cada item abaixo é a opção recomendada, adotada **só no protótipo e nas specs**. Nada foi alterado na aplicação. Para mudar, edite a linha e o protótipo/spec segue a nova escolha.

| # | Decisão pendente | Opção adotada (proposta) | Alternativas | Por quê |
|---|---|---|---|---|
| D1 | Agrupamento das áreas da navegação | **5 grupos no rail**: Home · Explorar (Mapa, FinOps Explorer, Discovery Board) · Construir (Conexões & Inspector, Capabilities, Experimentos) · Governar (Governança, Conhecimento) · Configurações | Manter 9 áreas planas (ADR-007) | 9 itens de 1º nível excedem a varredura rápida; rotas continuam idênticas, só o agrupamento muda |
| D2 | Título "Cost Allocation Advisor" | **"Alocação de custos"** no menu, com subtítulo "Cost Allocation Advisor" na página | Manter em inglês | Restante do menu está em português; o nome técnico fica visível no Nível 1 |
| D3 | Paleta do ADR-007 (marfim/menta) × Obsidian | **ADR-007 vira o tema Claro**; Obsidian vira o tema Noturno; padrão = Automático | Substituir o marfim | Preserva a identidade clara atual (requisito §6) e entrega o noturno pedido |
| D4 | Onde guardar as "Necessidades" do Discovery Board | **Persistência local existente** (`ConfigStore`, ADR-005), entidade `need` versionada, com exportação JSON | Arquivo separado; serviço externo | Sem nova infraestrutura; mesma trilha de auditoria e backup |
| D5 | Home | **Home = orientação (Nível 0)** em `/`; o Mapa vai para `/mapa` e é a 1ª entrada da Home | Mapa como Home (ADR-007 §2) | Breadcrumb pede "Home" como rota real; Home mostra estado, atenção, recentes e Tess |
| D6 | Superfície da Tess | **Painel lateral nativo, redimensionável e recolhível** (não iframe) | Janela flutuante, modal | Mantém o workspace visível e recebe contexto estruturado do estado da aplicação |
| D7 | Base oficial do código | **`poyato70/tesseract`** (checkout `Tesseract-visual-first`) | `azure-cost-local` | É a linha com a missão 24; confirmar e atualizar `D:\DEV\AGENTS.md` |
