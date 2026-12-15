/**
 * Tess contextual (ADR-008). Mostra exatamente o contexto que seria enviado,
 * já reduzido; o servidor refaz a redação. Sem provedor configurado, informa
 * indisponibilidade em vez de simular resposta.
 */
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { manageRequest } from "../api.js";

export type TessContext = {
  version: 1;
  route: { page: string; title: string; crumbs: string[] };
  selection?: { kind: string; label: string; state?: string };
  recent?: { source: string; operation: string; status: string }[];
};
type Turn = { q: string; a?: string; error?: string };

export function TessPanel({ context, turns, setTurns }: { context: TessContext; turns: Turn[]; setTurns: (f: (t: Turn[]) => Turn[]) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => setReduced(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false), []);

  const ask = async (question: string) => {
    if (!question.trim() || busy) return;
    setBusy(true);
    setQ("");
    try {
      const r = await manageRequest("/ai/explain", "POST", { context: { ...context, question } });
      setTurns((t) => [...t, { q: question, a: r.text }]);
    } catch (e: any) {
      setTurns((t) => [...t, { q: question, error: e?.status === 503 ? "Assistência de IA indisponível: nenhuma rota corporativa foi configurada (Configurações → Assistência de IA). O Tesseract funciona sem IA." : e?.message || "Falha ao consultar a Tess." }]);
    } finally {
      setBusy(false);
    }
  };
  const mascot = busy && !reduced ? "/tess/tess.gif" : "/tess/tess-idle.png";

  return (
    <>
      <button type="button" className="tess-fab" aria-expanded={open} aria-controls="tess-panel" onClick={() => setOpen((o) => !o)} title="Tess — assistente contextual">
        <img src="/tess/tess-idle.png" alt="" width={40} height={40} />
        <span className="sr-only">Abrir Tess</span>
      </button>
      {open && (
        <aside id="tess-panel" className="tess-panel" aria-label="Tess, assistente contextual">
          <header>
            <img src={mascot} alt="" width={48} height={48} />
            <div>
              <strong>Tess</strong>
              <small>Explica a tela atual. Não executa, não aprova.</small>
            </div>
            <button type="button" className="vf-chip" onClick={() => setOpen(false)} aria-label="Fechar Tess"><X size={14} /></button>
          </header>
          <details className="tess-ctx">
            <summary>Contexto enviado: {context.route.crumbs.join(" › ")}{context.selection ? ` · ${context.selection.label}` : ""}</summary>
            <pre>{JSON.stringify(context, null, 2)}</pre>
          </details>
          <ol className="tess-turns" aria-live="polite">
            {turns.map((t, i) => (
              <li key={i}>
                <p className="tess-q">{t.q}</p>
                {t.a && <p className="tess-a">{t.a}<small> · resposta de IA, não confiável</small></p>}
                {t.error && <p className="tess-err" role="status">{t.error}</p>}
              </li>
            ))}
          </ol>
          <div className="tess-sugg">
            <button type="button" className="vf-chip" disabled={busy} onClick={() => ask(context.selection ? `O que é ${context.selection.label} e qual o estado dela?` : "O que esta tela mostra?")}>{context.selection ? "Explicar seleção" : "O que esta tela mostra?"}</button>
            <button type="button" className="vf-chip" disabled={busy} onClick={() => ask("O que fazer a seguir aqui?")}>O que fazer a seguir?</button>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); ask(q); }}>
            <label className="sr-only" htmlFor="tess-q">Pergunta para a Tess</label>
            <input id="tess-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pergunte sobre esta tela" maxLength={500} />
            <button type="submit" className="vf-btn is-primary" disabled={busy || !q.trim()}>{busy ? "…" : "Perguntar"}</button>
          </form>
        </aside>
      )}
    </>
  );
}
