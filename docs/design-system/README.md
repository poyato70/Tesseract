# Design system Tesseract

Identidade única neumórfica clara (ADR-004), com a paleta Visual First do ADR-007 (marfim, menta como ação/seleção, vermelho só semântico). Componentes e regras da missão 24: `docs/ux-refactor/design-system-e-componentes.md`. Catálogo vivo de variantes: **Configurações → Design system** (`/configuracoes/design-system`, `src/web/pages/DesignSystem.tsx`).

| Artefato | Papel |
|---|---|
| `src/web/design/tokens.css` | Fonte de verdade em runtime (`--ds-*`) e ponte para as variáveis legadas (`--lx-*`, `--nm-*`, `--neo-*`) |
| `docs/design-system/tokens.json` | Os mesmos tokens no formato W3C Design Tokens (DTCG), gerado por `npm run ds:tokens`; importável pelo Tokens Studio (Figma) e pelo Style Dictionary. `tests/web/evolucao-ux.test.ts` falha se divergirem |
| `src/web/design/components.css` | Estilos `ds-*` dos componentes |
| `src/web/ds/` | Componentes React: `Badge`, `Button`, `Card`, `PageHeader`, `LoadingBlock`, `EmptyState`, `Callout`, `Switch`, `Tabs`, `Toast`, `ErrorRecovery`, `Money`, `Tess`, `Opening` |
| `scripts/ds-contrast.ts` | Mede contraste WCAG de todos os pares texto × fundo usados (`npm run ds:contrast`) |

Nenhum arquivo Figma foi criado. Storybook não foi adotado: o catálogo em código cobre as variantes sem nova dependência, instalação e manutenção; a estrutura de componentes isolados com props explícitas permite adotá-lo depois sem reescrita.

## Princípios

1. **Superfície contínua.** Um só fundo marfim `#F3F0EA` (ADR-007); hierarquia por elevação (raised/inset).
2. **Profundidade nunca é o único sinal.** Todo estado tem texto e, quando cabe, ícone ou borda. Modo de alto contraste do sistema (`forced-colors`) ainda não tem regras dedicadas: dívida registrada.
3. **60/30/10.** Superfícies marfim / texto escuro / menta funcional (`mint`, `on-mint`, `accent`). Vermelho e demais cores semânticas só para estado.
4. **Sem glow.** Prioridade é posição, tamanho e texto, não brilho.
5. **Densidade utilizável.** Tabelas não herdam raios e paddings grandes da referência estética.

## Tokens

| Grupo | Tokens | Notas |
|---|---|---|
| Superfície | `surface #f3f0ea`, `surface-raised #f8f6f1`, `surface-sunken #e9e5dd`, `surface-overlay #fbfaf7`, `line`, `line-strong` | `sunken` para campos (inset) |
| Texto | `text #1d2420`, `text-secondary #47504b`, `text-tertiary #565f5a`, `text-on-accent #fff` | |
| Ação | `mint #bfead4` + `on-mint #0b3324` (primário), `mint-soft` (seleção), `mint-strong #278f63` (indicador), `accent #0b6b47` (links), `focus #0a7d52` | Menta funcional (ADR-007) |
| Semântica | `success`, `warning`, `danger`, `running`, `info`, `synthetic` (+ `-soft`) | `synthetic` (roxo) marca dados de demonstração |
| Elevação | `elev-0..3`, `inset` | Duas sombras (escura + clara) |
| Forma | `radius-sm 12`, `md 20`, `lg 28`, `pill`; `border-width 1` | |
| Espaço | `space-1..7` = 4, 8, 16, 24, 32, 48, 64 px | Escala 4/8 |
| Tipografia | `font` Inter/Segoe UI/system-ui; `font-mono`; `text-xs..2xl` = 12, 13, 14, 16, 20, 26 px | Corpo 14 px |
| Controles | `target 44`, `control-h 40`, `icon-sm/md/lg` 16/20/24 | 44 px é a meta de conforto; campos e botões de formulário usam 40 px por densidade (exceção justificada; acima do mínimo de 24 px do WCAG 2.2 AA) |
| Movimento | `motion-fast 120ms`, `base 180ms`, `slow 320ms`, `ease` | Zerados com `prefers-reduced-motion` |

## Contraste medido (WCAG 2.2)

`npm run ds:contrast` — 24 de 24 pares atendem (missão 24; tabela em `docs/ux-refactor/design-system-e-componentes.md`). Histórico 2.2: 19 de 19 pares atendiam: texto normal ≥ 4,5:1, foco/elementos gráficos ≥ 3:1. Menores margens: foco 4,38:1 (mínimo 3), texto terciário 5,12:1, erro sobre fundo de erro 5,13:1. O selo "em execução" foi escurecido para `#9a3f06` (era 4,44:1, agora 5,56:1) após o axe apontar a falha.

## Layout

- Desktop-first: sidebar estável (recolhida 72 px, fixável), barra superior com breadcrumb, busca (Ctrl+K), estado de sessão e atividade; área principal fluida com `max-width` de leitura para textos.
- Grade: `ds-grid` (auto-fill, mínimo 280 px) para cartões; `ds-split` (lista + painel de detalhe) no Explorer e na Homologação.
- Larguras menores: `ds-split` vira uma coluna abaixo de 980 px e as grades se reorganizam; a lista de integrações usa layout vertical em tela estreita (E2E m22 #5). Sem overflow horizontal a 1280 px (E2E e22 #1). Layout mobile completo não foi verificado.

## Componentes, variantes e estados

| Componente | Variantes | Estados |
|---|---|---|
| Button | primary, secondary, ghost, danger; ícone opcional | default, hover, pressed (inset), focus (anel 2 px `focus`), disabled, busy (loader + texto) |
| Badge | neutral, info, success, warning, danger, running, synthetic | Sempre ícone + texto |
| Card | com/sem título e ações | raised; `as` semântico (`section`, `article`) |
| Callout | as mesmas tonalidades | Barra lateral + ícone + título |
| Campo (`ds-field`) | input, select, textarea | sunken; focus; erro por texto associado |
| Switch | — | on/off/disabled; `role="switch"` |
| Tabs | — | selecionada (raised + cor), setas do teclado |
| Toast | success, danger | `role="status"`; fecha por botão |
| LoadingBlock | com/sem cancelar | `role="status"`, texto obrigatório |
| EmptyState | com Tess | Diz o que fazer a seguir |
| ErrorRecovery | 9 tipos (`classifyError`) | Ação de recuperação; contagem regressiva em 429; retry só para leitura |
| Money | — | Moeda sempre visível; ausência exibida como "sem dado" (`ds-absent`), nunca 0 |
| Árvore/lista (`xp-node`) | — | `aria-current` no selecionado |
| Command palette | grupos Ações/Integrações/Páginas | combobox ARIA 1.2, `aria-activedescendant` |

## Movimento

- Loader: hipercubo SVG; anel de 24 marcas a partir de 32 px. Sem progresso falso.
- Abertura: hipercubo se constrói em ~1,8 s, uma vez por sessão, não bloqueia nem atrasa a carga; tecla ou clique encerram.
- Tess: morph idle → ampulheta → cubo (ciclo 10 s) só onde há espera; estático com movimento reduzido.

## Heurísticas de UX aplicadas

Visibilidade do estado (origem e atualização em todo dado), correspondência com a tarefa (áreas por intenção), controle do usuário (nada executa a partir da busca; escrita nunca repete), consistência (um só conjunto de componentes), prevenção de erro (validação antes de enviar), reconhecimento em vez de memória (Próximas ações, Ctrl+K), eficiência (atalhos, filtros), estética mínima (sem glow), recuperação de erro (UX-09), ajuda contextual (descrição em cada página).

## Uso em outras pilhas

- **CSS/Tailwind:** os tokens são variáveis CSS; no Tailwind, mapear `theme.extend.colors.ds = { surface: 'var(--ds-surface)', ... }`, ou gerar via Style Dictionary a partir de `tokens.json`.
- **React:** usar `src/web/ds`. **Vue/Angular:** não adotados (ADR-004); para outro front-end, consumir `tokens.json` e reproduzir os estados da tabela acima. Não há componentes Vue/Angular neste repositório.

## Acessibilidade

Ver SPEC-UX §Acessibilidade. axe sem violações críticas/sérias em 7 páginas; foco sempre visível; alvo de 44 px; `prefers-reduced-motion` respeitado. Verificação com leitor de tela: não executada.
