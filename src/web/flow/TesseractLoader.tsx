/**
 * Loader do Tesseract: hipercubo 4D em arame (planos XW e YZ) projetado em 2D,
 * envolto por um anel de traços com rastro que gira (referência: loader.gif).
 * Abaixo de 32 px mostra só o hipercubo, com traço mais grosso, para caber em
 * botões. Sempre acompanhado de texto em `label` nos estados de página.
 * Movimento reduzido: gira devagar (é o único sinal de processamento), sem parar.
 */
import { useEffect, useRef } from "react";

const VERTS: number[][] = [];
for (let i = 0; i < 16; i++) VERTS.push([0, 1, 2, 3].map((b) => ((i >> b) & 1 ? 1 : -1)));
const EDGES: [number, number][] = [];
for (let i = 0; i < 16; i++) for (let b = 0; b < 4; b++) if (!(i & (1 << b))) EDGES.push([i, i | (1 << b)]);
const TICKS = 24;

function project(t: number, size: number, scale: number) {
  const a = t * 0.9, c = t * 0.55;
  return VERTS.map(([x, y, z, w]) => {
    const x1 = x * Math.cos(a) - w * Math.sin(a);
    const w1 = x * Math.sin(a) + w * Math.cos(a);
    const y1 = y * Math.cos(c) - z * Math.sin(c);
    const z1 = y * Math.sin(c) + z * Math.cos(c);
    const k4 = 2.6 / (3.2 - w1);
    const x2 = x1 * k4, y2 = y1 * k4, z2 = z1 * k4;
    const k3 = 2.4 / (3.6 - z2);
    const s = size * scale;
    return [size / 2 + x2 * k3 * s, size / 2 + y2 * k3 * s];
  });
}

export function TesseractLoader({ size = 22, label, className = "" }: { size?: number; label?: string; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const ring = size >= 32;
  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const lines = Array.from(svg.querySelectorAll<SVGLineElement>("line.tl-edge"));
    const ticks = Array.from(svg.querySelectorAll<SVGLineElement>("line.tl-tick"));
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const secs = ((now - start) / 1000) * (reduced ? 0.35 : 1);
      const p = project(secs, size, ring ? 0.13 : 0.2);
      EDGES.forEach(([i, j], k) => {
        const l = lines[k];
        l.setAttribute("x1", p[i][0].toFixed(2));
        l.setAttribute("y1", p[i][1].toFixed(2));
        l.setAttribute("x2", p[j][0].toFixed(2));
        l.setAttribute("y2", p[j][1].toFixed(2));
      });
      if (ticks.length) {
        const head = Math.floor(secs * 20) % TICKS;
        ticks.forEach((t, i) => {
          const age = (head - i + TICKS) % TICKS;
          t.style.opacity = String(Math.max(0.08, 1 - age / (TICKS * 0.55)));
        });
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [size, ring]);
  const r1 = size * 0.4, r2 = size * 0.48, c = size / 2;
  return (
    <span className={`tl${ring ? " tl--ring" : ""} ${className}`} role={label ? "status" : undefined} aria-live={label ? "polite" : undefined}>
      <svg ref={ref} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        {ring &&
          Array.from({ length: TICKS }, (_, i) => {
            const a = (i / TICKS) * Math.PI * 2 - Math.PI / 2;
            return <line key={`t${i}`} className="tl-tick" x1={c + Math.cos(a) * r1} y1={c + Math.sin(a) * r1} x2={c + Math.cos(a) * r2} y2={c + Math.sin(a) * r2} />;
          })}
        {EDGES.map((_, k) => (
          <line key={k} className={`tl-edge${k % 4 === 3 ? " tl-w" : ""}`} />
        ))}
      </svg>
      {label && <span className="tl-label">{label}</span>}
    </span>
  );
}
