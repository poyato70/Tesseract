/**
 * Abertura: construção rápida de um hipercubo (quadrado → cubo → tesseract) em
 * SVG/CSS puro, ~1,7 s, uma vez por sessão do navegador. Não atrasa a aplicação:
 * a interface carrega por baixo e a camada não recebe cliques. Movimento reduzido:
 * variante estática (sem animação, ~0,6 s) em vez de suprimir (SPEC-UX §10).
 */
import { useEffect, useState } from "react";
import { APP_VERSION } from "../../shared/version.js";

const S = 120; // cubo externo
const s = 56; // cubo interno
const o = 34; // deslocamento de perspectiva
const C = 160;

function cube(size: number, off: number): [number, number][] {
  const h = size / 2;
  const f: [number, number][] = [[-h, -h], [h, -h], [h, h], [-h, h]];
  return [...f.map(([x, y]) => [C + x, C + y] as [number, number]), ...f.map(([x, y]) => [C + x + off, C + y - off] as [number, number])];
}
const outer = cube(S, o);
const inner = cube(s, o * 0.45);
const sq: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 0]];
const cubeEdges = (p: [number, number][]) => [...sq, ...sq.map(([a, b]) => [a + 4, b + 4] as [number, number]), [0, 4], [1, 5], [2, 6], [3, 7]] as [number, number][];

type Line = { a: [number, number]; b: [number, number]; delay: number; w?: boolean };
const lines: Line[] = [
  ...cubeEdges(outer).map(([a, b], i) => ({ a: outer[a], b: outer[b], delay: i < 4 ? i * 70 : 300 + (i - 4) * 45 })),
  ...cubeEdges(inner).map(([a, b], i) => ({ a: inner[a], b: inner[b], delay: 700 + i * 22 })),
  ...outer.map((p, i) => ({ a: p, b: inner[i], delay: 1000 + i * 30, w: true })),
];

export function shouldShowOpening(storage: Pick<Storage, "getItem" | "setItem"> | undefined, _reduced?: boolean) {
  try {
    if (storage?.getItem("tesseract-opening") === "1") return false;
    storage?.setItem("tesseract-opening", "1");
  } catch {
    /* sem armazenamento: mostra uma vez nesta carga */
  }
  return true;
}

export function Opening() {
  const [reduced] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const [show, setShow] = useState(() => {
    if (typeof window === "undefined") return false;
    let store: Storage | undefined;
    try {
      store = window.sessionStorage;
    } catch {
      store = undefined;
    }
    return shouldShowOpening(store, !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  });
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => setShow(false), reduced ? 650 : 1800);
    // Qualquer tecla ou clique encerra a abertura: ela nunca bloqueia o trabalho.
    const skip = () => setShow(false);
    window.addEventListener("keydown", skip, { once: true });
    window.addEventListener("pointerdown", skip, { once: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
    };
  }, [show, reduced]);
  if (!show) return null;
  return (
    <div className={`ds-opening${reduced ? " is-static" : ""}`} aria-hidden="true" data-testid="opening">
      <div>
        <svg width="320" height="320" viewBox="0 0 320 320">
          {lines.map((l, i) => (
            <line key={i} className={l.w ? "w" : undefined} pathLength={1} x1={l.a[0]} y1={l.a[1]} x2={l.b[0]} y2={l.b[1]} style={{ animationDelay: `${l.delay}ms` }} />
          ))}
        </svg>
        <p>TESSERACT</p>
        <small className="ds-opening-version">v{APP_VERSION}</small>
      </div>
    </div>
  );
}
