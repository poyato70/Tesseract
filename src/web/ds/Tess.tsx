/**
 * Tess — mascote do Tesseract (assistente). Port do Tess_Morph fornecido:
 * balão (idle) → ampulheta girando (espera) → cubo → balão, em ciclo de 10 s.
 *
 * - `mode="idle"`: forma parada (avatar, estados vazios).
 * - `mode="cycle"`: animação completa (espera longa, abertura).
 * - `prefers-reduced-motion`: sempre a forma parada.
 * Na identidade clara, traço em tinta escura com halo azul discreto (sem glow, UX-12).
 */
import { useEffect, useRef } from "react";

type P = [number, number];
const idleBase: P[] = [
  [-30, -31], [-14, -48], [14, -48], [30, -31],
  [53, -8], [43, 29], [11, 39], [7, 41], [3, 49], [0, 52],
  [-3, 49], [-7, 41], [-11, 39], [-43, 29], [-53, -8], [-30, -31],
];
const idle: P[] = [...idleBase];
idle.splice(13, 3, [-27, 34], [-39, 21], [-42, 7], [-45, -9], [-40, -21], [-30, -31]);
const glass: P[] = [
  [-30, -40], [-10, -40], [10, -40], [30, -40],
  [28, -12], [6, -9], [6, 0], [6, 10], [28, 15], [30, 40],
  [10, 40], [-10, 40], [-30, 40], [-28, 15], [-6, 10], [-6, 0],
  [-6, -9], [-28, -12], [-30, -40],
];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const pm = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const ease = (t: number) => t * t * t * (10 + t * (-15 + 6 * t));
const fmt = (p: P) => p.map((n) => n.toFixed(2)).join(" ");
const move = (a: P, b: P) => `M ${fmt(a)} L ${fmt(b)}`;
const lineControls = (a: P, b: P): P[] => [pm(a, b, 1 / 3), pm(a, b, 2 / 3), b];

function cubeGeometry(tilt: number) {
  const outer: P[] = [[-37 + tilt, -34], [34 + tilt, -39], [37 - tilt, 34], [-34 - tilt, 39]];
  const inner: P[] = outer.map(([x, y]) => [x * 0.5 + tilt * 0.9, y * 0.5 - 4]);
  const corners: P[] = [outer[0], outer[1], pm(outer[1], outer[2], 0.5), outer[2], outer[3], pm(outer[3], outer[0], 0.5), outer[0]];
  const contour: P[] = [corners[0], ...corners.slice(1).flatMap((p, i) => lineControls(corners[i], p))];
  return { outer, inner, contour };
}
function face(t: number) {
  const eyes: [P, P][] = [[[-17, -10], [-17, 4]], [[17, -10], [17, 4]]];
  const sand: [P, P][] = [[[-15, -22], [15, -22]], [[-13, 29], [13, 29]]];
  return eyes.map((eye, i) => move(pm(eye[0], sand[i][0], t), pm(eye[1], sand[i][1], t))).join(" ");
}
function cubeLines(cube: ReturnType<typeof cubeGeometry>, t: number) {
  const { outer, inner } = cube;
  const square = inner.map((p, i) => {
    const next = inner[(i + 1) % 4];
    const mid = pm(p, next, 0.5);
    return move(pm(mid, p, t), pm(mid, next, t));
  });
  return square.concat(outer.map((p, i) => move(p, pm(p, inner[i], t)))).join(" ");
}
function shapeAt(ms: number): { d: string; detail: string; angle: number } {
  const draw = (a: P[], b: P[], t: number, detail: string, angle = 0) => {
    const p = a.map((pt, i) => pm(pt, b[i], t));
    const curves: string[] = [];
    for (let i = 1; i < p.length; i += 3) curves.push(`C ${p.slice(i, i + 3).map(fmt).join(" ")}`);
    return { d: `M ${fmt(p[0])} ${curves.join(" ")} Z`, detail, angle };
  };
  const cube = cubeGeometry(8);
  const t = ms % 10000;
  if (t < 1050 || t >= 9060) return draw(idle, idle, 0, face(0));
  if (t < 2180) {
    const p = ease((t - 1050) / 1130);
    return draw(idle, glass, p, face(p));
  }
  if (t < 5860) {
    const turns = (t - 2180) / 920;
    const angle = 360 * turns - (360 / (4 * Math.PI)) * Math.sin(4 * Math.PI * turns);
    return draw(glass, glass, 0, face(1), angle);
  }
  if (t < 7010) {
    const p = ease((t - 5860) / 1150);
    const sand: [P, P][] = [[[-15, -22], [15, -22]], [[-13, 29], [13, 29]]];
    const lines = sand.map(([a, b], i) => {
      const left = i ? cube.inner[3] : cube.inner[0];
      const right = i ? cube.inner[2] : cube.inner[1];
      return move(pm(a, left, p), pm(b, right, p));
    });
    for (const i of [1, 3]) lines.push(move(cube.inner[i], pm(cube.inner[i], cube.inner[(i + 1) % 4], p)));
    const currentOuter = [0, 3, 9, 12].map((j, i) => pm(glass[j], cube.outer[i], p));
    currentOuter.forEach((a, i) => lines.push(move(a, pm(a, cube.inner[i], p))));
    return draw(glass, cube.contour, p, lines.join(" "));
  }
  if (t < 7960) {
    const active = cubeGeometry(8 - 7 * Math.sin((Math.PI * (t - 7010)) / 950) ** 2);
    return draw(active.contour, active.contour, 0, cubeLines(active, 1));
  }
  const p = ease((t - 7960) / 1100);
  const corners = [0, 3, 9, 12].map((j, i) => pm(cube.outer[i], idle[j], p));
  const top = move(pm(cube.inner[0], [-17, -10], p), pm(cube.inner[1], [-17, 4], p));
  const bottom = move(pm(cube.inner[3], [17, -10], p), pm(cube.inner[2], [17, 4], p));
  const sides = [1, 3].map((i) => move(cube.inner[i], pm(cube.inner[(i + 1) % 4], cube.inner[i], p)));
  const joins = corners.map((a, i) => move(a, pm(cube.inner[i], a, p)));
  return draw(cube.contour, idle, p, [top, bottom, ...sides, ...joins].join(" "));
}

export function Tess({ size = 48, mode = "idle", label, className = "" }: { size?: number; mode?: "idle" | "cycle"; label?: string; className?: string }) {
  const outline = useRef<SVGPathElement>(null);
  const detail = useRef<SVGPathElement>(null);
  const group = useRef<SVGGElement>(null);
  useEffect(() => {
    const apply = (ms: number) => {
      const s = shapeAt(ms);
      outline.current?.setAttribute("d", s.d);
      detail.current?.setAttribute("d", s.detail);
      group.current?.setAttribute("transform", `rotate(${s.angle.toFixed(2)})`);
    };
    apply(0);
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (mode !== "cycle" || reduced) return;
    let raf = 0, elapsed = 0, prev: number | undefined;
    const tick = (now: number) => {
      if (prev !== undefined) elapsed += Math.min(100, now - prev);
      prev = now;
      apply(elapsed);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const onVis = () => (prev = undefined);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [mode]);
  return (
    <svg className={`tess ${className}`} width={size} height={size} viewBox="-60 -60 120 120" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <g ref={group}>
        <path ref={outline} className="tess-outline" />
        <path ref={detail} className="tess-detail" />
      </g>
    </svg>
  );
}
