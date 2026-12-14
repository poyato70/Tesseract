/**
 * Gramática geométrica do Ecosystem Explorer (SPEC-UX §6). A forma identifica o
 * tipo; o estado vem por ícone + texto (nunca só cor).
 */
import type { EntityKind, Health } from "./ecosystem-model.js";

const hex = (r: number, cx = 28, cy = 28) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
const star = () =>
  Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 10 : 24, a = (Math.PI / 5) * i - Math.PI / 2;
    return `${(28 + r * Math.cos(a)).toFixed(1)},${(28 + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");

export const shapeName: Record<EntityKind, string> = {
  identity: "símbolo de identidade",
  registry: "símbolo de registro",
  mcp: "hexágono",
  target: "cilindro",
  capability: "losango",
  candidate: "losango duplo",
  agent: "estrela",
};

export function EntityGlyph({ kind, size = 56 }: { kind: EntityKind; size?: number }) {
  return (
    <svg className={`eg eg-${kind}`} width={size} height={size} viewBox="0 0 56 56" aria-hidden="true" focusable="false">
      {kind === "mcp" && <polygon className="eg-shape" points={hex(22)} />}
      {kind === "target" && (
        <>
          <path className="eg-shape" d="M10 14v28c0 4 8 7 18 7s18-3 18-7V14" />
          <ellipse className="eg-shape" cx="28" cy="14" rx="18" ry="7" />
        </>
      )}
      {kind === "capability" && <polygon className="eg-shape" points="28,5 51,28 28,51 5,28" />}
      {kind === "candidate" && (
        <>
          <polygon className="eg-shape" points="28,4 52,28 28,52 4,28" />
          <polygon className="eg-inner" points="28,13 43,28 28,43 13,28" />
        </>
      )}
      {kind === "agent" && <polygon className="eg-shape" points={star()} />}
      {kind === "identity" && (
        <>
          <path className="eg-shape" d="M28 4l20 7v13c0 13-9 23-20 28C17 47 8 37 8 24V11z" />
          <circle className="eg-inner" cx="28" cy="22" r="5" />
          <path className="eg-inner" d="M28 27v12M28 34h5" />
        </>
      )}
      {kind === "registry" && (
        <>
          <rect className="eg-shape" x="8" y="12" width="40" height="34" rx="4" />
          <path className="eg-shape" d="M8 18h14l3-6h-13a4 4 0 0 0-4 4z" />
          <path className="eg-inner" d="M15 26h26M15 33h26M15 40h16" />
        </>
      )}
    </svg>
  );
}

export const healthMark: Record<Health, string> = { ok: "●", attention: "▲", error: "⊘", idle: "○", unknown: "◌" };
