/**
 * Flowchart principal (missão 24): canvas explorável do ecossistema.
 * Nós são HTML (acessíveis por teclado e leitor de tela), relações são SVG.
 * Zoom (botões, Ctrl+roda), arraste do fundo, busca, filtros por tipo, legenda
 * discreta e colunas longas recolhidas. Selecionar um nó destaca as relações
 * imediatas sem sair do contexto. O mapa só navega: nunca executa tools.
 */
import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { Bot, Boxes, Braces, Database, KeyRound, Layers, Maximize2, Minus, Plus, Search, Server, Sparkles } from "lucide-react";
import { COLUMNS, COL_GAP, NODE_W, kindLabel, layout, matches, type EntityKind, type MapEdge, type MapNode } from "./ecosystem-model.js";
import { mapModes, modeFocus, type MapMode } from "./ecosystem-model.js";
import { Dot } from "./primitives.js";
import { HelpTip } from "../ds/Tip.js";
import { EntityGlyph, healthMark, shapeName } from "./EntityGlyph.js";

export const kindIcon: Record<EntityKind, typeof Server> = {
  identity: KeyRound,
  registry: Layers,
  mcp: Boxes,
  target: Database,
  capability: Sparkles,
  candidate: Server,
  agent: Bot,
};

const edgeLegend: { kind: MapEdge["kind"]; label: string }[] = [
  { kind: "auth", label: "autentica" },
  { kind: "data", label: "consulta dados" },
  { kind: "exposes", label: "expõe tools" },
  { kind: "governs", label: "governa" },
  { kind: "consumes", label: "consome" },
];

export function EcosystemMap({
  nodes,
  edges,
  selected,
  onSelect,
  onCreateTool,
  onViewJson,
  extra,
}: {
  extra?: ReactNode;
  nodes: MapNode[];
  edges: MapEdge[];
  selected?: string;
  onSelect: (id: string | undefined) => void;
  onCreateTool: (n: MapNode) => void;
  onViewJson: (n: MapNode) => void;
}) {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<MapMode>("estrutura");
  const [hiddenKinds, setHiddenKinds] = useState<Set<EntityKind>>(new Set());
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | undefined>(undefined);
  const viewport = useRef<HTMLDivElement>(null);

  const visibleNodes = useMemo(() => nodes.filter((n) => !hiddenKinds.has(n.kind)), [nodes, hiddenKinds]);
  const { pos, hidden, width, height } = useMemo(() => layout(visibleNodes, { expanded }), [visibleNodes, expanded]);
  const shownEdges = useMemo(() => edges.filter((e) => pos.has(e.from) && pos.has(e.to)), [edges, pos]);
  const modeView = useMemo(() => modeFocus(mode, visibleNodes, shownEdges, selected), [mode, visibleNodes, shownEdges, selected]);
  // Nós tocados por atividade real recente (chamadas observadas), para reagirem visualmente.
  const activeIds = useMemo(() => {
    const s = new Set<string>();
    for (const e of shownEdges) if (e.live === "run" || e.live === "recent") (s.add(e.from), s.add(e.to));
    return s;
  }, [shownEdges]);
  const focusIds = useMemo(() => {
    if (mode !== "estrutura") return modeView.ids;
    if (!selected) return undefined;
    const s = new Set([selected]);
    for (const e of shownEdges) if (e.from === selected || e.to === selected) s.add(e.from === selected ? e.to : e.from);
    return s;
  }, [selected, shownEdges, mode, modeView]);
  const hits = useMemo(() => (query.trim() ? new Set(visibleNodes.filter((n) => matches(n, query)).map((n) => n.id)) : undefined), [visibleNodes, query]);
  const kinds = useMemo(() => [...new Set(nodes.map((n) => n.kind))], [nodes]);

  // Ajuste inicial à largura disponível.
  const fit = () => {
    const w = viewport.current?.clientWidth || width;
    // Legibilidade primeiro: abaixo de 72% o texto fica pequeno; o resto se alcança arrastando.
    const s = Math.max(0.72, Math.min(1, (w - 16) / width));
    setScale(s);
    setOffset({ x: 0, y: 0 });
  };
  useEffect(fit, [width]);
  // Reajusta quando o espaço muda (painel contextual abre/fecha, janela redimensiona).
  useEffect(() => {
    const el = viewport.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let last = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (Math.abs(el.clientWidth - last) < 24) return;
      last = el.clientWidth;
      fit();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);

  const zoom = (factor: number) => setScale((s) => Math.max(0.4, Math.min(1.8, Math.round(s * factor * 100) / 100)));
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoom(e.deltaY < 0 ? 1.1 : 0.9);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = (e: RPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, a, input")) return;
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    setOffset({ x: drag.current.ox + e.clientX - drag.current.x, y: drag.current.oy + e.clientY - drag.current.y });
  };
  const onPointerUp = () => {
    drag.current = undefined;
  };

  // Relações ligam as formas (centro do glifo), não as bordas de cartões.
  const GLYPH_Y = 36, GLYPH_R = 30;
  const path = (e: MapEdge) => {
    const a = pos.get(e.from)!, b = pos.get(e.to)!;
    const ay = a.y + GLYPH_Y, by = b.y + GLYPH_Y;
    const ac = a.x + NODE_W / 2, bc = b.x + NODE_W / 2;
    if (a.x === b.x) {
      const x = ac + GLYPH_R, bend = 56;
      return `M ${x} ${ay} C ${x + bend} ${ay}, ${x + bend} ${by}, ${x} ${by}`;
    }
    const forward = ac <= bc;
    const x1 = forward ? ac + GLYPH_R : ac - GLYPH_R, x2 = forward ? bc - GLYPH_R : bc + GLYPH_R;
    const mid = (x1 + x2) / 2;
    return `M ${x1} ${ay} C ${mid} ${ay}, ${mid} ${by}, ${x2} ${by}`;
  };

  return (
    <section className="vf-map" aria-label="Mapa do ecossistema">
      <div className="vf-map-modes" role="radiogroup" aria-label="Modo do mapa">
        {mapModes.map((m) => (
          <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} className={`vf-chip${mode === m.id ? " is-on" : ""}`} onClick={() => setMode(m.id)}>
            {m.label}
          </button>
        ))}
        {modeView.note && <span className="vf-mode-note" role="status">{modeView.note}</span>}
        {extra && <span className="vf-map-extra">{extra}</span>}
      </div>
      <div className="vf-map-toolbar">
        <label className="vf-search">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Buscar no mapa</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar MCP, tool, agente, capability…"
            onKeyDown={(e) => {
              if (e.key === "Enter" && hits?.size) onSelect([...hits][0]);
              if (e.key === "Escape") setQuery("");
            }}
          />
        </label>
        <div className="vf-chips" role="group" aria-label="Filtrar por tipo">
          {kinds.map((k) => {
            const Icon = kindIcon[k];
            const on = !hiddenKinds.has(k);
            return (
              <button
                key={k}
                type="button"
                className={`vf-chip${on ? " is-on" : ""}`}
                aria-pressed={on}
                onClick={() =>
                  setHiddenKinds((s) => {
                    const n = new Set(s);
                    if (n.has(k)) n.delete(k);
                    else n.add(k);
                    return n;
                  })
                }
              >
                <Icon size={14} aria-hidden="true" /> {kindLabel[k]}
              </button>
            );
          })}
        </div>
        <div className="vf-zoom" role="group" aria-label="Zoom do mapa">
          <button type="button" className="vf-icon-btn" aria-label="Diminuir zoom" onClick={() => zoom(0.85)}>
            <Minus size={16} aria-hidden="true" />
          </button>
          <span aria-live="polite" className="vf-zoom-value">
            {Math.round(scale * 100)}%
          </span>
          <button type="button" className="vf-icon-btn" aria-label="Aumentar zoom" onClick={() => zoom(1.15)}>
            <Plus size={16} aria-hidden="true" />
          </button>
          <button type="button" className="vf-icon-btn" aria-label="Ajustar à tela" onClick={fit}>
            <Maximize2 size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      {hits && (
        <p className="vf-map-hint" role="status">
          {hits.size ? `${hits.size} resultado(s). Enter seleciona o primeiro.` : "Nenhuma entidade corresponde à busca."}
        </p>
      )}

      <div
        ref={viewport}
        className="vf-map-viewport"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={(e) => e.key === "Escape" && onSelect(undefined)}
      >
        <div className="vf-map-stage" style={{ width, height, transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` }}>
          {COLUMNS.map((c, i) => (
            <span key={c} className="vf-col-title" style={{ left: 24 + i * (NODE_W + COL_GAP), width: NODE_W }}>
              {c}
            </span>
          ))}
          <svg className="vf-edges" width={width} height={height} aria-hidden="true">
            {shownEdges.map((e) => {
              const dim = (focusIds && !(focusIds.has(e.from) && focusIds.has(e.to))) || (hits && !(hits.has(e.from) || hits.has(e.to)));
              return (
                <g key={e.id} className={`vf-edge is-${e.kind}${e.live ? ` is-live-${e.live}` : ""}${dim ? " is-dim" : ""}${focusIds && !dim ? " is-focus" : ""}`}>
                  <path d={path(e)} />
                  {(e.live === "run" || e.live === "recent") && (
                    <circle r={e.live === "run" ? 4.5 : 3} className={`vf-pulse${e.live === "recent" ? " is-slow" : ""}`}>
                      <animateMotion dur={e.live === "run" ? "1.2s" : "3.2s"} repeatCount="indefinite" path={path(e)} />
                    </circle>
                  )}
                </g>
              );
            })}
          </svg>
          {visibleNodes.map((n) => {
            const p = pos.get(n.id);
            if (!p) return null;
            const Icon = kindIcon[n.kind];
            const dim = (focusIds && !focusIds.has(n.id)) || (hits && !hits.has(n.id));
            const sel = selected === n.id;
            return (
              <article
                key={n.id}
                className={`vf-node vf-geo is-${n.kind} is-${n.health}${activeIds.has(n.id) ? " is-active" : ""}${sel ? " is-selected" : ""}${dim ? " is-dim" : ""}`}
                style={{ left: p.x, top: p.y, width: NODE_W, minHeight: p.h }}
                aria-label={`${kindLabel[n.kind]}: ${n.label}`}
              >
                <button
                  type="button"
                  className="vf-geo-main"
                  aria-pressed={sel}
                  title={n.sublabel ? `${n.label} — ${n.sublabel}` : n.label}
                  onClick={() => onSelect(sel ? undefined : n.id)}
                >
                  <EntityGlyph kind={n.kind} />
                  <strong className="vf-geo-label">{n.label}</strong>
                  <span className={`vf-geo-state is-${n.health}`}>
                    <span aria-hidden="true">{healthMark[n.health]}</span> {n.healthLabel}
                    {n.kind === "mcp" && n.tools?.length ? ` · ${n.tools.length} ferramentas` : ""}
                    {n.alerts.length > 0 ? ` · ${n.alerts.length} aviso(s)` : ""}
                  </span>
                  <span className="sr-only">{kindLabel[n.kind]}, forma: {shapeName[n.kind]}</span>
                </button>
              </article>
            );
          })}
          {[...hidden].map(([col, count]) => {
            const list = visibleNodes.filter((n) => n.column === col);
            const last = pos.get(list[list.length - count - 1]?.id || "");
            return (
              <button
                key={col}
                type="button"
                className="vf-more-btn"
                style={{ left: 24 + col * (NODE_W + COL_GAP), top: (last ? last.y + last.h : 56) + 20, width: NODE_W }}
                onClick={() => setExpanded((s) => new Set(s).add(col))}
              >
                Mostrar mais {count} em “{COLUMNS[col]}”
              </button>
            );
          })}
        </div>
      </div>
      <footer className="vf-legend" aria-label="Legenda">
        {(["mcp", "target", "capability", "agent", "identity"] as EntityKind[]).filter((k) => kinds.includes(k)).map((k) => (
          <span key={k} className="vf-legend-item">
            <EntityGlyph kind={k} size={18} /> {kindLabel[k]}
          </span>
        ))}
        <span className="vf-legend-item">
          <svg width="26" height="10" aria-hidden="true"><circle cx="13" cy="5" r="3.5" className="vf-pulse" /></svg> atividade real
        </span>
        <span className="vf-legend-item tone-error">⊘ falha</span>
        <span className="vf-legend-note">
          <HelpTip label="Como navegar no mapa" text="Arraste o fundo para mover, Ctrl + roda para zoom, Esc limpa a seleção. Linhas tracejadas em movimento mostram a direção do fluxo; partículas e brilho só aparecem com chamadas observadas nesta sessão." />
        </span>
      </footer>
    </section>
  );
}
