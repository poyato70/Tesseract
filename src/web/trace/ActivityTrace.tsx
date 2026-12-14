import { useMemo, useState } from "react";
import type { DiagnosticEvent } from "../../server/diagnostics/service.js";
import { buildTraces, describeEvent, isFailure, traceExport, zoneLabel, zoneOf } from "./activity.js";
import { HelpTip } from "../ds/Tip.js";

export function ActivityTrace({ events }: { events: DiagnosticEvent[] }) {
  const traces = useMemo(() => buildTraces(events), [events]);
  const [open, setOpen] = useState<string>();
  const [onlyFail, setOnlyFail] = useState(false);
  const [showRoutine, setShowRoutine] = useState(false);
  const [copied, setCopied] = useState<string>();
  const routine = (t: (typeof traces)[number]) => t.events.every((e) => describeEvent(e).routine);
  const shown = traces.filter((t) => (!onlyFail || t.failed) && (showRoutine || !routine(t)));
  const hiddenRoutine = traces.filter(routine).length;
  const copy = async (id: string, value: unknown) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(value, null, 2));
      setCopied(id);
    } catch {
      setCopied(undefined);
    }
  };
  return (
    <section className="tr" aria-labelledby="tr-h">
      <header className="tr-head">
        <h2 id="tr-h">
          Atividade da sessão{" "}
          <HelpTip label="Sobre a atividade" text="Cada linha é uma operação. Etapas com o mesmo identificador técnico são agrupadas; o selo mostra onde a etapa aconteceu (Tesseract local, nuvem Microsoft, servidor MCP externo, IA). Custo e tokens só aparecem quando a origem informa." />
        </h2>
        <div className="tr-filters">
          <button type="button" className={`vf-chip${onlyFail ? " is-on" : ""}`} aria-pressed={onlyFail} onClick={() => setOnlyFail(!onlyFail)}>Só falhas</button>
          <button type="button" className={`vf-chip${showRoutine ? " is-on" : ""}`} aria-pressed={showRoutine} onClick={() => setShowRoutine(!showRoutine)}>Leituras de rotina ({hiddenRoutine})</button>
        </div>
      </header>
      {shown.length === 0 ? (
        <p className="tr-empty">{traces.length ? (onlyFail ? "Nenhuma falha nesta sessão." : "Só leituras de rotina até agora.") : "Nenhuma atividade nesta sessão ainda."}</p>
      ) : (
        <ol className="tr-list">
          {shown.slice(0, 50).map((t) => {
            const key = t.id + t.start;
            const exp = open === key;
            // Título: a etapa mais informativa (falha, depois etapa externa), não a rota local que a disparou.
            const views = t.events.map((e) => ({ e, v: describeEvent(e) }));
            const pick = views.find((x) => x.v.tone !== "ok") || views.find((x) => zoneOf(x.e.source) !== "local") || views[views.length - 1];
            const v = pick.v;
            return (
              <li key={key} className={`tr-item${t.failed ? " is-fail" : ""}`}>
                <button type="button" className="tr-row" aria-expanded={exp} onClick={() => setOpen(exp ? undefined : key)}>
                  <span className={`tone-${v.tone}`} aria-hidden="true">{v.tone === "ok" ? "●" : v.tone === "warn" ? "▲" : "⊘"}</span>
                  <strong>{v.title}</strong>
                  <span className={`tone-${v.tone}`}>{v.outcome}</span>
                  <span className="tr-meta">{new Date(t.end).toLocaleTimeString("pt-BR")}{t.events.length > 1 ? ` · ${t.events.length} etapas` : ""}{t.durationMs ? ` · ${t.durationMs} ms` : ""}{t.retries ? ` · ${t.retries} retentativa(s)` : ""}</span>
                  <span className="tr-zones">{t.zones.map((z) => <span key={z} className={`tr-zone is-${z}`}>{zoneLabel[z]}</span>)}</span>
                </button>
                {exp && (
                  <div className="tr-detail">
                    <p className="tr-meta">{t.identified ? <>Identificador técnico <code className="tr-tech">{t.id}</code></> : "Sem identificador técnico (não é possível correlacionar com outras etapas)."}</p>
                    <ol className="tr-steps">
                      {t.events.map((e, i) => (
                        <li key={i} className={isFailure(e) ? "is-fail" : ""}>
                          <span className={`tr-zone is-${zoneOf(e.source)}`}>{zoneLabel[zoneOf(e.source)]}</span>
                          <span>{new Date(e.time).toLocaleTimeString("pt-BR")}{e.attempt && e.attempt > 1 ? ` · tentativa ${e.attempt}` : ""}  {e.operation}  →  <b>{e.status}</b></span>
                          {e.detail && <small>{e.detail}</small>}
                        </li>
                      ))}
                    </ol>
                    <button type="button" className="vf-chip" onClick={() => copy(key, traceExport(t))}>
                      {copied === key ? "Rastro copiado" : "Copiar rastro para reprodução"}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
