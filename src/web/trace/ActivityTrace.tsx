import { useMemo, useState } from "react";
import type { DiagnosticEvent } from "../../server/diagnostics/service.js";
import { buildTraces, isFailure, traceExport, zoneLabel, zoneOf } from "./activity.js";

export function ActivityTrace({ events }: { events: DiagnosticEvent[] }) {
  const traces = useMemo(() => buildTraces(events), [events]);
  const [open, setOpen] = useState<string>();
  const [onlyFail, setOnlyFail] = useState(false);
  const [copied, setCopied] = useState<string>();
  const shown = traces.filter((t) => !onlyFail || t.failed);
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
        <div>
          <h2 id="tr-h">Investigação de atividades</h2>
          <p>Operações desta sessão agrupadas por identificador, com a zona de confiança de cada etapa. Custo e tokens só aparecem quando a origem informa.</p>
        </div>
        <label className="tr-filter"><input type="checkbox" checked={onlyFail} onChange={(e) => setOnlyFail(e.target.checked)} /> Só falhas</label>
      </header>
      {shown.length === 0 ? (
        <p className="tr-empty">{traces.length ? "Nenhuma operação com falha nesta sessão." : "Nenhuma atividade registrada nesta sessão ainda."}</p>
      ) : (
        <ol className="tr-list">
          {shown.slice(0, 50).map((t) => {
            const key = t.id + t.start;
            const exp = open === key;
            return (
              <li key={key} className={`tr-item${t.failed ? " is-fail" : ""}`}>
                <button type="button" className="tr-row" aria-expanded={exp} onClick={() => setOpen(exp ? undefined : key)}>
                  <span aria-hidden="true">{t.failed ? "⊘" : "●"}</span>
                  <strong>{t.events[t.events.length - 1].operation}</strong>
                  <span className="tr-meta">{new Date(t.end).toLocaleTimeString("pt-BR")} · {t.events.length} etapa(s) · {t.durationMs} ms{t.retries ? ` · ${t.retries} retentativa(s)` : ""}</span>
                  <span className="tr-zones">{t.zones.map((z) => <span key={z} className={`tr-zone is-${z}`}>{zoneLabel[z]}</span>)}</span>
                </button>
                {exp && (
                  <div className="tr-detail">
                    <p className="tr-meta">{t.identified ? `Operação ${t.id}` : "Evento sem identificador de operação (não correlacionável)"} · custo: não disponível · tokens: não disponível</p>
                    <ol className="tr-steps">
                      {t.events.map((e, i) => (
                        <li key={i} className={isFailure(e) ? "is-fail" : ""}>
                          <span className={`tr-zone is-${zoneOf(e.source)}`}>{zoneLabel[zoneOf(e.source)]}</span>
                          <span>{new Date(e.time).toLocaleTimeString("pt-BR")}{e.attempt && e.attempt > 1 ? ` · tentativa ${e.attempt}` : ""} · {e.source} · {e.operation} · <b>{e.status}</b></span>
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
