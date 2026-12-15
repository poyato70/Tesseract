/**
 * Mede o contraste (WCAG 2.2, fórmula de luminância relativa) dos pares de tokens
 * texto × fundo usados pelo design system. Lê src/web/design/tokens.css; não usa
 * valores copiados. Sai com código 1 se algum par ficar abaixo do mínimo exigido.
 *   npm run ds:contrast            → tabela
 *   npm run ds:contrast -- --json  → JSON (para relatório)
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export function readTokens(css = readFileSync(join(root, "src/web/design/tokens.css"), "utf8")) {
  const out: Record<string, string> = {};
  for (const m of css.matchAll(/--(ds-[a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) if (!(m[1] in out)) out[m[1]] = m[2].toLowerCase();
  return out;
}

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
export const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/** Pares realmente usados nos componentes (texto normal = 4.5; elementos gráficos/foco = 3). */
export const PAIRS: Array<[string, string, number, string]> = [
  ["ds-text", "ds-surface", 4.5, "texto principal"],
  ["ds-text-secondary", "ds-surface", 4.5, "texto secundário"],
  ["ds-text-tertiary", "ds-surface", 4.5, "texto terciário/legendas"],
  ["ds-text", "ds-surface-raised", 4.5, "texto em cartão"],
  ["ds-text-secondary", "ds-surface-raised", 4.5, "secundário em cartão"],
  ["ds-text-secondary", "ds-surface-sunken", 4.5, "secundário em campo"],
  ["ds-accent", "ds-surface", 4.5, "links e ações"],
  ["ds-accent", "ds-surface-raised", 4.5, "ação em cartão"],
  ["ds-text-on-accent", "ds-accent", 4.5, "botão primário"],
  ["ds-info", "ds-info-soft", 4.5, "selo informativo"],
  ["ds-success", "ds-success-soft", 4.5, "selo sucesso"],
  ["ds-warning", "ds-warning-soft", 4.5, "selo atenção"],
  ["ds-danger", "ds-danger-soft", 4.5, "selo erro"],
  ["ds-running", "ds-running-soft", 4.5, "selo em execução"],
  ["ds-synthetic", "ds-synthetic-soft", 4.5, "selo sintético"],
  ["ds-success", "ds-surface", 4.5, "texto sucesso"],
  ["ds-warning", "ds-surface", 4.5, "texto atenção"],
  ["ds-danger", "ds-surface", 4.5, "texto erro"],
  ["ds-focus", "ds-surface", 3, "anel de foco (não texto)"],
  ["ds-on-mint", "ds-mint", 4.5, "botão primário menta"],
  ["ds-on-mint", "ds-mint-soft", 4.5, "seleção e chip ativo"],
  ["ds-accent", "ds-mint-soft", 4.5, "ação em seleção"],
  ["ds-mint-strong", "ds-surface", 3, "indicador de estado ativo (não texto)"],
  ["ds-danger", "ds-surface-raised", 4.5, "erro em cartão"],
];

export function measure(tokens = readTokens()) {
  return PAIRS.map(([fg, bg, min, use]) => {
    const a = tokens[fg], b = tokens[bg];
    if (!a || !b) return { fg, bg, use, min, ratio: NaN, ok: false, missing: true };
    const r = Math.round(ratio(a, b) * 100) / 100;
    return { fg, bg, use, min, ratio: r, ok: r >= min, fgHex: a, bgHex: b };
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const rows = measure();
  if (process.argv.includes("--json")) console.log(JSON.stringify(rows, null, 2));
  else for (const r of rows) console.log(`${r.ok ? "PASS" : "FAIL"}  ${String(r.ratio).padStart(5)} ≥ ${r.min}  ${r.fg} sobre ${r.bg}  (${r.use})${(r as any).missing ? "  [token ausente]" : ""}`);
  process.exit(rows.every((r) => r.ok) ? 0 : 1);
}
