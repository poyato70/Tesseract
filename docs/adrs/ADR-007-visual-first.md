# ADR-007 — Visual First: paleta marfim/menta e navegação por jornada

- **Estado:** Proposta (aguarda validação do proprietário do produto).
- **Data:** 2026-12-11.
- **Estende:** ADR-004 (identidade única). Não o revoga: continua havendo uma única identidade clara neumórfica.

## Contexto

O documento *Definição Estratégica, Funcional e Arquitetural* v0.1 (§9) propõe organizar a aplicação por jornadas (Discovery Board, Connections & Inspector, FinOps Explorer, Experimentos, Capabilities/Composition, Governance, Knowledge). A missão 24 pediu uma experiência *Visual First* com referências Soft UI: fundo marfim, menta como ação/seleção e vermelho como acento semântico.

## Decisão

1. **Paleta.** Superfície `#F3F0EA` (marfim), cartões `#F8F6F1`, campos `#E9E5DD`; texto `#1D2420`. Ação primária em menta (`--ds-mint #BFEAD4` com texto `--ds-on-mint #0B3324`); seleção em `--ds-mint-soft`; indicador gráfico `--ds-mint-strong`; links e foco em verde escuro (`--ds-accent #0B6B47`, `--ds-focus #0A7D52`). Vermelho (`--ds-danger`) restrito a erro, risco, indisponibilidade e ação crítica. Sombras com tom quente. Todos os 24 pares medidos atendem WCAG 2.2 AA.
2. **Navegação.** Nove áreas (as oito do documento + Configurações). Nenhuma rota muda; só o agrupamento. `/` passa a ser o Mapa do ecossistema; o painel anterior vai para `/workspace/centro-operacional`.
3. **Mapa como entrada principal**, sem obrigatoriedade: menu, breadcrumb e Ctrl+K continuam.
4. **Divulgação progressiva** no `PageHeader`: a descrição vira "Sobre esta tela". Avisos de risco não usam esse campo.
5. Camada `src/web/design/visual-first.css`, carregada por último, usando apenas tokens. Sem biblioteca nova.

## Consequências

- `tests/web/evolucao-ux.test.ts` passa a esperar `#F3F0EA` e o token menta; a jornada e2e 7 espera `rgb(243, 240, 234)`; a jornada 1 espera as nove áreas.
- As folhas legadas ainda têm cores fixas; a camada nova corrige os pontos visíveis (botão primário, sidebar, dock, selos `idt-pill`). A migração completa é a fatia F7 do roadmap.
- Se o PO preferir manter `#ECECEC`, basta reverter os valores de superfície em `tokens.css` e rodar `npm run ds:tokens`; a camada Visual First só usa tokens.
