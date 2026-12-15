/**
 * Gera docs/design-system/tokens.json (formato W3C Design Tokens Community Group,
 * importável por Tokens Studio/Figma e Style Dictionary) a partir de
 * src/web/design/tokens.css, que é a fonte de verdade.
 *   npm run ds:tokens          → escreve o arquivo
 *   npm run ds:tokens -- --check → falha se o arquivo versionado divergir
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const CSS = join(root, "src/web/design/tokens.css");
export const JSON_FILE = join(root, "docs/design-system/tokens.json");

const groups: Array<[RegExp, string, string]> = [
  [/^ds-(surface|line|text$|text-secondary|text-tertiary|text-on-accent|accent|focus|mint|on-mint|success|warning|danger|running|info|synthetic)/, "color", "color"],
  [/^ds-(elev|inset)/, "elevation", "shadow"],
  [/^ds-(radius|border-width)/, "shape", "dimension"],
  [/^ds-space/, "space", "dimension"],
  [/^ds-font/, "typography", "fontFamily"],
  [/^ds-text-(xs|sm|md|lg|xl|2xl)$/, "typography", "dimension"],
  [/^ds-(target|control-h|icon)/, "size", "dimension"],
  [/^ds-motion/, "motion", "duration"],
  [/^ds-ease/, "motion", "cubicBezier"],
];

/** Somente o bloco :root principal; a ponte legada (--lx-*, --nm-*) não é token. */
export function cssTokens(css = readFileSync(CSS, "utf8")): Record<string, string> {
  const block = css.slice(css.indexOf(":root"), css.indexOf("}", css.indexOf(":root")));
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/--(ds-[a-z0-9-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim().replace(/\s+/g, " ");
  return out;
}

export function buildTokens(tokens = cssTokens()) {
  const doc: Record<string, any> = {
    $description: "Tesseract — identidade única clara neumórfica (ADR-004; paleta Visual First ADR-007). Gerado de src/web/design/tokens.css por scripts/ds-tokens.ts; não edite à mão.",
  };
  for (const [name, value] of Object.entries(tokens)) {
    const g = groups.find(([re]) => re.test(name));
    if (!g) throw new Error(`Token sem grupo: --${name}`);
    const [, group, type] = g;
    doc[group] ??= {};
    let v: unknown = value;
    if (type === "cubicBezier") v = value.replace(/^cubic-bezier\(|\)$/g, "").split(",").map(Number);
    if (type === "fontFamily") v = value.split(",").map((f) => f.trim().replace(/^"|"$/g, ""));
    doc[group][name.replace(/^ds-/, "")] = { $type: type, $value: v, "x-css": `--${name}` };
  }
  return doc;
}

export const render = () => JSON.stringify(buildTokens(), null, 2) + "\n";

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes("--check")) {
    const same = readFileSync(JSON_FILE, "utf8") === render();
    console.log(same ? "tokens.json em dia com tokens.css" : "tokens.json DIVERGE de tokens.css: rode npm run ds:tokens");
    process.exit(same ? 0 : 1);
  }
  writeFileSync(JSON_FILE, render());
  console.log("escrito", JSON_FILE);
}
