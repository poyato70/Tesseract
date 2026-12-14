import { subscribeActivity } from "../activity.js";
import { TesseractLoader } from "../flow/TesseractLoader.js";
import { readThemePreference, saveThemePreference, type ThemePreference } from "../lib/theme.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, ChevronRight, Search, ShieldCheck } from "lucide-react";
import "./palette.js";
import { commandResults } from "./commands.js";

type Hit = { id: string; group: string; label: string; hint: string; go: () => void };

/** Barra superior em pílula de vidro: caminho, busca rápida, alertas e sessão. */
export function Topbar({
  crumbs,
  onCrumb,
  integrations,
  onNavigate,
  onOpenIntegration,
  alerts,
  session,
}: {
  crumbs: { label: string; page?: string }[];
  onCrumb: (page: string) => void;
  integrations: { id: string; name: string }[];
  onNavigate: (page: string) => void;
  onOpenIntegration: (id: string, tab?: "visao" | "testar") => void;
  alerts: number;
  session: { label: string; online: boolean };
}) {
  const [busy, setBusy] = useState(0);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    return subscribeActivity((n) => {
      clearTimeout(timer);
      // pequeno atraso evita piscar em respostas instantâneas
      if (n > 0) timer = setTimeout(() => setBusy(n), 150);
      else setBusy(0);
    });
  }, []);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const hits = useMemo<Hit[]>(
    () =>
      commandResults(query, integrations).map((c) => ({
        id: c.id,
        group: c.group,
        label: c.label,
        hint: c.hint,
        go: () => ("page" in c.target ? onNavigate(c.target.page) : onOpenIntegration(c.target.integration, c.target.tab)),
      })),
    [query, integrations, onNavigate, onOpenIntegration],
  );

  const pick = (h?: Hit) => {
    if (!h) return;
    h.go();
    setQuery("");
    setOpen(false);
    input.current?.blur();
  };

  return (
    <header className="tb">
      <nav aria-label="Caminho de navegação" className="tb-crumbs">
        {crumbs.map((c, i) => (
          <span key={i}>
            {i > 0 && <ChevronRight size={13} aria-hidden="true" />}
            {c.page && i < crumbs.length - 1 ? (
              <button type="button" onClick={() => onCrumb(c.page!)}>
                {c.label}
              </button>
            ) : (
              <span aria-current={i === crumbs.length - 1 ? "page" : undefined}>{c.label}</span>
            )}
          </span>
        ))}
      </nav>

      <div className="tb-search">
        <Search size={15} aria-hidden="true" />
        <input
          ref={input}
          role="combobox"
          aria-expanded={open && hits.length > 0}
          aria-label="Buscar ou executar comando (abre páginas e formulários; não executa tools)"
          aria-activedescendant={open && hits[cursor] ? `cmd-${hits[cursor].id}` : undefined}
          aria-autocomplete="list"
          aria-controls={open && hits.length > 0 ? "tb-results" : undefined}
          placeholder="Buscar ou pedir uma ação…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setCursor(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setCursor((c) => Math.min(hits.length - 1, c + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setCursor((c) => Math.max(0, c - 1));
            } else if (e.key === "Enter") pick(hits[cursor]);
            else if (e.key === "Escape") {
              setQuery("");
              input.current?.blur();
            }
          }}
        />
        <kbd>Ctrl K</kbd>
        {open && hits.length > 0 && (
          <ul id="tb-results" role="listbox" className="tb-results">
            {hits.map((h, i) => [
              i === 0 || hits[i - 1].group !== h.group ? (
                <li key={`g-${h.group}`} role="presentation" className="cmdk-group">
                  {h.group}
                </li>
              ) : null,
              <li key={h.id} id={`cmd-${h.id}`} role="option" aria-selected={i === cursor} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(h)}>
                <strong>{h.label}</strong>
                <small>{h.hint}</small>
              </li>,
            ])}
          </ul>
        )}
      </div>

      <div className="tb-right">
        <ThemeSelect />
        {busy ? (
          <span className="tb-activity" aria-live="polite">
            <TesseractLoader size={20} label={busy > 1 ? `${busy} execuções` : "Executando"} />
          </span>
        ) : (
          <span className="tb-chip" title="O Tesseract só executa leituras aprovadas">
            <ShieldCheck size={14} aria-hidden="true" /> Somente leitura
          </span>
        )}
        <button type="button" className="tb-icon" aria-label={alerts ? `${alerts} falha(s) recentes — abrir Atividade` : "Atividade"} onClick={() => onNavigate("diagnostics")}>
          <Bell size={17} aria-hidden="true" />
          {alerts > 0 && <b>{alerts}</b>}
        </button>
        <button type="button" className={`tb-session${session.online ? " is-online" : ""}`} onClick={() => onNavigate("accesses")} title="Credencial Microsoft Entra ativa nesta sessão. Necessária para custos Azure e integrações Microsoft; GitHub, AWS e servidores com token próprio não dependem dela.">
          <i aria-hidden="true" />
          <span>{session.label}</span>
        </button>
      </div>
    </header>
  );
}

function ThemeSelect() {
  const [pref, setPref] = useState<ThemePreference>(() => readThemePreference());
  return (
    <select
      className="tb-theme"
      aria-label="Aparência"
      value={pref}
      onChange={(e) => {
        const next = e.target.value as ThemePreference;
        setPref(next);
        saveThemePreference(next);
      }}
    >
      <option value="auto">Automático</option>
      <option value="light">Claro</option>
      <option value="dark">Noturno</option>
    </select>
  );
}
