/**
 * Componentes do design system (ADR-004). Estados sempre com texto e ícone — nunca
 * só cor ou só sombra. Usados pelas páginas novas e pelo catálogo de variantes
 * (Configurações → Design system).
 */
import { useEffect, useId, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, CircleDashed, Info, Loader2, OctagonAlert, RotateCcw, ShieldAlert, X } from "lucide-react";
import { TesseractLoader } from "../flow/TesseractLoader.js";
import { Tess } from "./Tess.js";

export { Tess };

export type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "running" | "synthetic";

const toneIcon: Record<Tone, typeof Info> = {
  neutral: CircleDashed,
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: OctagonAlert,
  running: Loader2,
  synthetic: ShieldAlert,
};

export function Badge({ tone = "neutral", children, title }: { tone?: Tone; children: ReactNode; title?: string }) {
  const Icon = toneIcon[tone];
  return (
    <span className={`ds-badge ds-badge--${tone}`} title={title}>
      <Icon size={13} aria-hidden="true" />
      {children}
    </span>
  );
}

export function Button({
  variant = "secondary",
  busy,
  children,
  ...rest
}: { variant?: "primary" | "secondary" | "ghost" | "danger"; busy?: boolean; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} className={`ds-btn ds-btn--${variant} ${rest.className || ""}`} disabled={rest.disabled || busy} aria-busy={busy || undefined}>
      {busy && <TesseractLoader size={18} />}
      {children}
    </button>
  );
}

export function Card({ title, actions, children, className = "", as: As = "section" }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; as?: "section" | "article" | "div" }) {
  return (
    <As className={`ds-card ${className}`}>
      {(title || actions) && (
        <header className="ds-card-head">
          {title && <h3>{title}</h3>}
          {actions && <div className="ds-card-actions">{actions}</div>}
        </header>
      )}
      <div className="ds-card-body">{children}</div>
    </As>
  );
}

/**
 * Cabeçalho de página. Visual First (missão 24): a descrição longa fica recolhida
 * em "Sobre esta tela" — leitura sob demanda, sem sair do contexto. Avisos de
 * risco não usam este campo: continuam visíveis como Callout na própria tela.
 */
export function PageHeader({ area, title, description, actions }: { area: string; title: string; description?: ReactNode; actions?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <header className="ds-page-head">
      <div>
        <p className="ds-eyebrow">{area}</p>
        <h1>{title}</h1>
        {description && (
          <>
            <button type="button" className="ds-about" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
              <Info size={14} aria-hidden="true" /> {open ? "Ocultar explicação" : "Sobre esta tela"}
            </button>
            <p id={id} className="ds-lead" hidden={!open}>
              {description}
            </p>
          </>
        )}
      </div>
      {actions && <div className="ds-page-actions">{actions}</div>}
    </header>
  );
}

/** Estado de carregamento de uma área: loader grande + texto; não bloqueia o resto da tela. */
export function LoadingBlock({ label, onCancel }: { label: string; onCancel?: () => void }) {
  return (
    <div className="ds-loading" role="status" aria-live="polite">
      <TesseractLoader size={64} />
      <p>{label}</p>
      {onCancel && (
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="ds-empty">
      <Tess size={56} />
      <div>
        <strong>{title}</strong>
        {children && <p>{children}</p>}
        {action}
      </div>
    </div>
  );
}

export function Callout({ tone = "info", title, children }: { tone?: Tone; title?: string; children: ReactNode }) {
  const Icon = toneIcon[tone];
  return (
    <div className={`ds-callout ds-callout--${tone}`} role={tone === "danger" ? "alert" : "note"}>
      <Icon size={18} aria-hidden="true" />
      <div>
        {title && <strong>{title}</strong>}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <label className="ds-switch">
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="ds-switch-track" aria-hidden="true">
        <span className="ds-switch-thumb" />
      </span>
      <span>{label}</span>
    </label>
  );
}

export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { id: T; label: string }[]; label: string }) {
  return (
    <div className="ds-tabs" role="tablist" aria-label={label}>
      {items.map((i) => (
        <button
          key={i.id}
          type="button"
          role="tab"
          aria-selected={value === i.id}
          tabIndex={value === i.id ? 0 : -1}
          onClick={() => onChange(i.id)}
          onKeyDown={(e) => {
            const idx = items.findIndex((x) => x.id === value);
            if (e.key === "ArrowRight") onChange(items[(idx + 1) % items.length].id);
            if (e.key === "ArrowLeft") onChange(items[(idx - 1 + items.length) % items.length].id);
          }}
        >
          {i.label}
        </button>
      ))}
    </div>
  );
}

/** Toast efêmero com ícone, mensagem e ação opcional. */
export function Toast({ tone = "success", message, onClose }: { tone?: Tone; message: string; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 6000);
    return () => clearTimeout(t);
  }, [onClose]);
  const Icon = toneIcon[tone];
  return (
    <div className={`ds-toast ds-toast--${tone}`} role="status">
      <Icon size={18} aria-hidden="true" />
      <span>{message}</span>
      <button type="button" className="ds-icon-btn" aria-label="Fechar aviso" onClick={onClose}>
        <X size={16} />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Recuperação de erro (UX-09)

export type RecoveryKind = "expired-session" | "invalid-credential" | "disconnected" | "timeout" | "throttled" | "tool-not-approved" | "forbidden" | "invalid-input" | "unknown";

export function classifyError(e: { code?: string; status?: number; message?: string } | undefined): RecoveryKind {
  const msg = (e?.message || "").toLowerCase();
  if (e?.status === 429 || e?.code === "throttled" || /429|limitou/.test(msg)) return "throttled";
  if (/aprova|approved|não aprovada/.test(msg) && (e?.status === 403 || e?.code === "forbidden")) return "tool-not-approved";
  if (e?.code === "unauthenticated" || e?.status === 401 || /expir|entre com/.test(msg)) return "expired-session";
  if (/credencial|secret|client_secret|invalid_client|aadsts7000/.test(msg)) return "invalid-credential";
  if (/timeout|tempo esgotado|timed out|aborted/.test(msg)) return "timeout";
  if (/desconect|econnrefused|não conectad|closed|fetch failed/.test(msg)) return "disconnected";
  if (e?.status === 403 || e?.code === "forbidden") return "forbidden";
  if (e?.status === 400 || e?.code === "invalid_request") return "invalid-input";
  return "unknown";
}

const recoveryText: Record<RecoveryKind, { title: string; what: string; action?: string }> = {
  "expired-session": { title: "Sessão expirada", what: "Entre novamente. Nada foi repetido automaticamente.", action: "Entrar novamente" },
  "invalid-credential": { title: "Credencial recusada", what: "Revise o segredo ou a identidade em Configurações → Credenciais. O valor não é exibido aqui.", action: "Revisar credencial" },
  disconnected: { title: "Integração desconectada", what: "O servidor não respondeu. Reconecte e tente a leitura de novo.", action: "Reconectar" },
  timeout: { title: "Tempo esgotado", what: "A leitura demorou além do limite. Tente de novo ou reduza o período/escopo.", action: "Tentar de novo" },
  throttled: { title: "Limite de consultas (HTTP 429)", what: "O provedor pediu uma pausa. Aguarde antes de consultar o mesmo escopo.", action: "Tentar depois da pausa" },
  "tool-not-approved": { title: "Tool sem aprovação", what: "Aprove a leitura desta tool na integração antes de executar.", action: "Revisar aprovações" },
  forbidden: { title: "Sem permissão", what: "Sua identidade não tem acesso a este escopo. Peça o acesso ao responsável." },
  "invalid-input": { title: "Entrada inválida", what: "Corrija os campos destacados e tente de novo." },
  unknown: { title: "Algo falhou", what: "Veja os detalhes técnicos e o Diagnóstico." },
};

/**
 * Painel de erro com recuperação. Nunca repete escrita automaticamente: `onRetry`
 * só deve ser passado para leituras.
 */
export function ErrorRecovery({ error, onRetry, onAction, retryAfterSeconds }: { error: { code?: string; status?: number; message?: string }; onRetry?: () => void; onAction?: (kind: RecoveryKind) => void; retryAfterSeconds?: number }) {
  const kind = classifyError(error);
  const t = recoveryText[kind];
  const [wait, setWait] = useState(kind === "throttled" ? retryAfterSeconds ?? Number(/(\d+)\s*segundo/.exec(error.message || "")?.[1] ?? 30) : 0);
  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);
  return (
    <div className="ds-error" role="alert">
      <OctagonAlert size={20} aria-hidden="true" />
      <div>
        <strong>{t.title}</strong>
        <p>{t.what}</p>
        <details>
          <summary>Detalhes técnicos</summary>
          <p className="ds-mono">{error.message || "Sem mensagem."}</p>
        </details>
        <div className="ds-row">
          {onRetry && (
            <Button variant="secondary" onClick={onRetry} disabled={wait > 0}>
              <RotateCcw size={15} aria-hidden="true" /> {wait > 0 ? `Tentar em ${wait}s` : "Tentar de novo"}
            </Button>
          )}
          {t.action && onAction && !["timeout", "throttled"].includes(kind) && (
            <Button variant="primary" onClick={() => onAction(kind)}>
              {t.action}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function Money({ value, currency }: { value?: string; currency?: string }) {
  if (value === undefined) return <span className="ds-absent">sem dado</span>;
  const n = Number(value);
  return (
    <span className="ds-money">
      {Number.isFinite(n) ? n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : value} <small>{currency}</small>
    </span>
  );
}
