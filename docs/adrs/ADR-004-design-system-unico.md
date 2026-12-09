# ADR-004 — Identidade visual única neumórfica clara

- **Estado:** Aceita.
- **Data:** 2026-12-09.

## Contexto

A auditoria de UX (UX-13) apontou sensação de múltiplos produtos: havia o tema grafite/ciano e o índigo/pêssego, com um seletor na barra superior. A gestão definiu um único layout, inspirado num modelo de interface neumórfica suave e clara. A preferência pessoal anterior por fundo escuro (Índigo) **diverge** dessa decisão; a divergência está registrada e a decisão da gestão prevalece pela precedência definida para a missão.

## Decisão

- Uma única identidade: superfície contínua `#ECECEC`, texto escuro, azul funcional para ações e foco, cores semânticas restritas a estado (sucesso, aviso, erro, em execução, informação).
- A proporção 2:3 da referência **não** é imposta ao desktop; tabelas densas continuam legíveis.
- Hierarquia por profundidade (raised, card, overlay, inset), **nunca só por sombra**: estados também usam texto, ícone e borda.
- Sem glow como sinal de prioridade.
- O seletor Grafite/Índigo foi removido. A preferência salva (`localStorage["tesseract-palette"]`) é apagada na primeira carga, e o atributo `data-palette` é retirado do documento. A migração tem teste.
- Tokens em `src/web/design/tokens.css` (fonte de verdade em runtime) e `docs/design-system/tokens.json` (formato W3C Design Tokens, para Figma Tokens Studio ou Style Dictionary). Um teste garante que os dois não divergem.
- Storybook **não** foi adotado: o catálogo de variantes em código vive numa página da aplicação (`/configuracoes/design-system`) usando os componentes reais. A estrutura dos tokens já está pronta para Storybook/Figma caso o benefício justifique a dependência.

## Consequências

- As folhas legadas tiveram as cores convertidas no lugar por `scripts/convert-theme-light.py` (migração única, registrada no relatório). As regras continuam com o seletor `html[data-theme="dark"]` por compatibilidade, embora o tema seja claro; renomear o seletor é dívida técnica registrada.
- Contraste medido por script (`npm run ds:contrast`) e por axe no E2E; conformidade integral WCAG 2.2 AA **não** é declarada apenas por axe.
