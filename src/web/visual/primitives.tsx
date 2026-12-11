/**
 * Primitivas Visual First (missão 24): KPI, saúde, divulgação progressiva,
 * visualizador de JSON e estados de tela. Complementam src/web/ds sem duplicá-lo:
 * botões, cartões, abas e recuperação de erro continuam vindo do design system.
 */
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, Check, ChevronDown, CircleDashed, CircleSlash, Clock, Copy, Lock, X, XCircle } from "lucide-react";
import type { Health } from "./ecosystem-model.js";

const healthIcon: Record<Health, typeof Check> = { ok: Check, attention: AlertTriangle, error: XCircle, idle: CircleDashed, unknown: CircleSlash };

/** Saúde = cor + ícone + texto (nunca só cor). */
export function HealthBadge({ health, label, size = "md" }: { health: Health; label: string; size?: "sm" | "md" }) {
  const Icon = healthIcon[health];
  return (
    <span className={`vf-health is-${health} is-${size}`}>
      <Icon size={size === "sm" ? 12 : 14} aria-hidden="true" />
      {label}
    </span>
  );
}

export function KpiCard({ icon, label, value, hint, tone = "neutral", onClick }: { icon: ReactNode; label: string; value: ReactNode; hint?: string; tone?: "neutral" | "ok" | "attention" | "error" | "gap"; onClick?: () => void }) {
  const body = (
    <>
      <span className="vf-kpi-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="vf-kpi-text">
        <span className="vf-kpi-label">{label}</span>
        <strong className="vf-kpi-value">{value}</strong>
        {hint && <span className="vf-kpi-hint">{hint}</span>}
      </span>
    </>
  );
  return onClick ? (
    <button type="button" className={`vf-kpi is-${tone} is-action`} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className={`vf-kpi is-${tone}`}>{body}</div>
  );
}

/** Accordion acessível: conteúdo aprofundado fica recolhido até ser pedido. */
export function Disclosure({ title, count, children, defaultOpen = false, icon }: { title: string; count?: number | string; children: ReactNode; defaultOpen?: boolean; icon?: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <section className={`vf-disclosure${open ? " is-open" : ""}`}>
      <h3>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
          {icon}
          <span>{title}</span>
          {count !== undefined && <span className="vf-count">{count}</span>}
          <ChevronDown size={16} aria-hidden="true" className="vf-chevron" />
        </button>
      </h3>
      <div id={id} hidden={!open} className="vf-disclosure-body">
        {open && children}
      </div>
    </section>
  );
}

/** Ponto de estado com rótulo acessível. */
export function Dot({ tone, label }: { tone: "ok" | "error" | "attention" | "idle"; label: string }) {
  return <span className={`vf-dot is-${tone}`} role="img" aria-label={label} title={label} />;
}

/** Estados de tela padronizados para operação real. */
export function StateView({ kind, title, children, action }: { kind: "loading" | "empty" | "error" | "no-permission" | "stale" | "unavailable"; title: string; children?: ReactNode; action?: ReactNode }) {
  const Icon = kind === "error" ? XCircle : kind === "no-permission" ? Lock : kind === "stale" ? Clock : kind === "unavailable" ? CircleSlash : CircleDashed;
  return (
    <div className={`vf-state is-${kind}`} role={kind === "error" ? "alert" : "status"}>
      <Icon size={22} aria-hidden="true" />
      <div>
        <strong>{title}</strong>
        {children && <div className="vf-state-body">{children}</div>}
        {action && <div className="vf-state-action">{action}</div>}
      </div>
    </div>
  );
}

/** Visualizador de JSON em diálogo: formatado, filtrável e copiável. Nunca executa nada. */
export function JsonDialog({ title, subtitle, value, onClose }: { title: string; subtitle?: string; value: unknown; onClose: () => void }) {
  const [filter, setFilter] = useState("");
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const prev = useRef<Element | null>(null);
  const text = useMemo(() => JSON.stringify(value, null, 2) ?? "null", [value]);
  const lines = useMemo(() => {
    const all = text.split("\n");
    const q = filter.trim().toLowerCase();
    return q ? all.map((l, i) => ({ l, n: i + 1 })).filter((x) => x.l.toLowerCase().includes(q)) : all.map((l, i) => ({ l, n: i + 1 }));
  }, [text, filter]);
  useEffect(() => {
    prev.current = document.activeElement;
    ref.current?.querySelector<HTMLElement>("input,button")?.focus();
    return () => (prev.current as HTMLElement | null)?.focus?.();
  }, []);
  return (
    <div className="vf-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        className="vf-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          if (e.key === "Tab") {
            const f = [...(ref.current?.querySelectorAll<HTMLElement>("button,input") || [])];
            if (!f.length) return;
            const first = f[0], last = f[f.length - 1];
            if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last.focus());
            else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first.focus());
          }
        }}
      >
        <header className="vf-modal-head">
          <div>
            <strong>{title}</strong>
            {subtitle && <span>{subtitle}</span>}
          </div>
          <button type="button" className="vf-icon-btn" aria-label="Fechar" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="vf-modal-tools">
          <label className="vf-search">
            <span className="sr-only">Filtrar linhas</span>
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrar linhas" />
          </label>
          <button
            type="button"
            className="vf-chip"
            onClick={() => {
              void navigator.clipboard?.writeText(text).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              });
            }}
          >
            <Copy size={14} aria-hidden="true" /> {copied ? "Copiado" : "Copiar JSON"}
          </button>
          <span className="vf-muted">{lines.length} linha(s)</span>
        </div>
        <pre className="vf-json" tabIndex={0} aria-label="Conteúdo JSON">
          {lines.map((x) => (
            <span key={x.n} className="vf-json-line">
              <span className="vf-json-n" aria-hidden="true">
                {x.n}
              </span>
              {x.l}
              {"\n"}
            </span>
          ))}
        </pre>
      </div>
    </div>
  );
}

/** Mini linha do tempo: pontos por evento, cor + forma + título. */
export function EventStrip({ events, now, minutes = 60 }: { events: { time: string; status: string; operation: string; failed: boolean }[]; now: number; minutes?: number }) {
  const span = minutes * 60_000;
  const visible = events.filter((e) => now - Date.parse(e.time) <= span);
  return (
    <div className="vf-strip" role="img" aria-label={`${visible.length} evento(s) nos últimos ${minutes} min, ${visible.filter((e) => e.failed).length} com falha`}>
      <span className="vf-strip-axis" />
      {visible.map((e, i) => {
        const left = 100 - ((now - Date.parse(e.time)) / span) * 100;
        return <span key={i} className={`vf-strip-dot${e.failed ? " is-error" : ""}`} style={{ left: `${Math.max(0, Math.min(100, left))}%` }} title={`${new Date(e.time).toLocaleTimeString("pt-BR")} · ${e.operation} · ${e.status}`} />;
      })}
      <span className="vf-strip-label is-start">−{minutes} min</span>
      <span className="vf-strip-label is-end">agora</span>
    </div>
  );
}
