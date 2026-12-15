# ADR-010 — Temas Claro, Noturno (Obsidian) e Automático por tokens semânticos

- **Estado:** Proposta. **Data:** 2026-12-14. **Estende:** ADR-004 e ADR-007 (não revoga).

## Decisão
- A paleta do ADR-007 passa a ser o tema **Claro**. Novo tema **Noturno** com a paleta Obsidian (Background `#080B10`, Surface `#101620`, Elevated `#171F2B`, Border `#273343`, Text `#E6EDF5`, Muted `#94A3B8`, Accent `#34D399`, Info `#38BDF8`, AI `#A78BFA`, Warn `#FBBF24`, Critical `#F87171`).
- **Automático** (padrão) segue `prefers-color-scheme`. Preferência em `localStorage` (`tesseract-theme`), aplicada antes da primeira pintura para evitar flash.
- Componentes referenciam só tokens semânticos; `tokens.css` define os dois conjuntos em `:root[data-theme=light|dark]`.

## Consequências
Fatias F1 e F10. `ds:contrast` passa a medir os dois temas; reprovação bloqueia o merge.
