/**
 * FinOps Discovery Board (missão 24). Oportunidades por etapa, com KPIs no
 * topo e o detalhe da oportunidade selecionada num painel lateral. Ações levam
 * ao fluxo existente (Homologação, integração); nada é decidido aqui.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, BarChart3, CalendarDays, CheckCircle2, FlaskConical, Gauge, Plus, RefreshCw, Target, Timer, X } from "lucide-react";
import { manageRequest } from "../api.js";
import type { GovCandidate, GovSnapshot } from "./ecosystem-model.js";
import { boardKpis, buildBoard, exposureLabel, stageProgress, stages, type BoardCard, type Stage } from "./discovery-model.js";
import { Dot, KpiCard, StateView } from "./primitives.js";
import type { GovIntent } from "./MapPage.js";

const initials = (s?: string) => (s || "").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("") || "—";
const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

export function DiscoveryBoard({ onGovernance, onOpenIntegration, onNavigate }: { onGovernance: (i: GovIntent) => void; onOpenIntegration: (id: string, tab: "visao" | "testar") => void; onNavigate: (page: string) => void }) {
  const [data, setData] = useState<{ snapshots: GovSnapshot[]; candidates: GovCandidate[] }>();
  const [error, setError] = useState<{ status?: number; message?: string }>();
  const [filter, setFilter] = useState<Stage | "todos">("todos");
  const [selected, setSelected] = useState<string>();
  const load = useCallback(() => {
    setError(undefined);
    manageRequest("/governance").then((d) => setData({ snapshots: d?.snapshots || [], candidates: d?.candidates || [] }), setError);
  }, []);
  useEffect(load, [load]);
  const cards = useMemo(() => (data ? buildBoard(data.snapshots, data.candidates) : []), [data]);
  const kpi = boardKpis(cards);
  const current = cards.find((c) => c.id === selected);
  const columns = stages.filter((s) => filter === "todos" || s.id === filter);

  return (
    <div className="vf-page">
      <header className="vf-hero">
        <div>
          <span className="vf-eyebrow">Discovery Board</span>
          <h1>FinOps Discovery Board</h1>
          <p className="vf-lede">Oportunidades, evidências e decisões do ecossistema FinOps.</p>
        </div>
        <div className="vf-hero-meta">
          <button type="button" className="vf-btn is-primary" onClick={() => (data?.snapshots.length ? onGovernance({}) : onNavigate("catalog"))}>
            <Plus size={16} aria-hidden="true" /> Nova oportunidade
          </button>
          <button type="button" className="vf-chip" onClick={load}>
            <RefreshCw size={14} aria-hidden="true" /> Atualizar
          </button>
        </div>
      </header>

      <div className="vf-chips" role="group" aria-label="Filtrar por etapa">
        {[{ id: "todos" as const, label: "Todos" }, ...stages].map((s) => (
          <button key={s.id} type="button" className={`vf-chip${filter === s.id ? " is-on" : ""}`} aria-pressed={filter === s.id} onClick={() => setFilter(s.id)}>
            {s.label}
            {s.id !== "todos" && <span className="vf-count">{cards.filter((c) => c.stage === s.id).length}</span>}
          </button>
        ))}
      </div>

      <div className="vf-kpis" role="list" aria-label="Indicadores do board">
        <div role="listitem">
          <KpiCard icon={<Target size={20} />} label="Oportunidades ativas" value={data ? kpi.active : "—"} hint="antes da decisão" />
        </div>
        <div role="listitem">
          <KpiCard icon={<FlaskConical size={20} />} label="Em validação" value={data ? kpi.validating : "—"} hint="experimento + validação" />
        </div>
        <div role="listitem">
          <KpiCard icon={<CheckCircle2 size={20} />} label="Decisões registradas" value={data ? kpi.decided : "—"} tone={kpi.attention ? "attention" : "neutral"} hint={kpi.attention ? `${kpi.attention} pede(m) atenção` : "sem pendências críticas"} />
        </div>
        <div role="listitem">
          <KpiCard icon={<Timer size={20} />} label="Tempo economizado" value="Não medido" tone="gap" hint="gap: não há medição antes/depois" />
        </div>
      </div>

      {error && (
        <StateView kind={error.status === 401 || error.status === 403 ? "no-permission" : "error"} title="Não foi possível carregar o board" action={<button type="button" className="vf-chip" onClick={load}>Tentar de novo</button>}>
          {error.message}
        </StateView>
      )}
      {!data && !error && <StateView kind="loading" title="Carregando oportunidades…" />}

      {data && (
        <div className={`vf-board-layout${current ? " has-inspector" : ""}`}>
          <div className="vf-board" style={{ ["--cols" as any]: columns.length }}>
            {columns.map((s) => {
              const list = cards.filter((c) => c.stage === s.id);
              return (
                <section key={s.id} className="vf-board-col" aria-label={`${s.label}: ${list.length}`}>
                  <header>
                    <h2>{s.label}</h2>
                    <span className="vf-count">{list.length}</span>
                  </header>
                  <p className="vf-col-q">{s.question}</p>
                  {s.id === "necessidade" ? (
                    <StateView kind="unavailable" title="Sem registro de necessidades">
                      O Tesseract ainda não guarda necessidades. Registre-as no repositório (Specs/Discovery) e{" "}
                      <button type="button" className="vf-link" onClick={() => onNavigate("knowledge")}>
                        consulte em Conhecimento
                      </button>
                      .
                    </StateView>
                  ) : list.length ? (
                    <ul className="vf-cards">
                      {list.map((c) => (
                        <li key={c.id}>
                          <OpportunityCard card={c} selected={selected === c.id} onSelect={() => setSelected(selected === c.id ? undefined : c.id)} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="vf-col-empty">Nada nesta etapa.</p>
                  )}
                </section>
              );
            })}
          </div>
          {current && <OpportunityPanel card={current} onClose={() => setSelected(undefined)} onGovernance={onGovernance} onOpenIntegration={onOpenIntegration} />}
        </div>
      )}
    </div>
  );
}

function OpportunityCard({ card, selected, onSelect }: { card: BoardCard; selected: boolean; onSelect: () => void }) {
  return (
    <button type="button" className={`vf-card is-${card.tone}${selected ? " is-selected" : ""}`} aria-pressed={selected} onClick={onSelect}>
      <span className="vf-card-title">
        <Dot tone={card.tone} label={exposureLabel[card.exposure]} />
        <strong>{card.title}</strong>
      </span>
      <span className="vf-card-meta">
        <span className="vf-avatar" aria-label={card.owner ? `Responsável ${card.owner}` : "Sem responsável registrado"}>
          {initials(card.owner)}
        </span>
        <span>
          <CalendarDays size={13} aria-hidden="true" /> {fmtDay(card.updatedAt)}
        </span>
        <span className="vf-card-src" title={card.source}>
          Fonte: {card.source}
        </span>
      </span>
      <span className="vf-card-foot">
        <span className="vf-exposure is-sm">{exposureLabel[card.exposure]}</span>
        {card.evidence.total > 0 && (
          <span className="vf-muted">
            {card.evidence.pass}/{card.evidence.total} evidência(s)
          </span>
        )}
        {card.writeTools > 0 && <span className="vf-op is-write">escrita</span>}
      </span>
    </button>
  );
}

function OpportunityPanel({ card, onClose, onGovernance, onOpenIntegration }: { card: BoardCard; onClose: () => void; onGovernance: (i: GovIntent) => void; onOpenIntegration: (id: string, tab: "visao" | "testar") => void }) {
  const pct = Math.round(stageProgress(card.stage) * 100);
  return (
    <aside className="vf-inspector" aria-label={`Oportunidade: ${card.title}`}>
      <header className="vf-inspector-head">
        <div>
          <h2>{card.title}</h2>
          <span className={`vf-health is-${card.tone === "idle" ? "idle" : card.tone}`}>{exposureLabel[card.exposure]}</span>
        </div>
        <button type="button" className="vf-icon-btn" aria-label="Fechar detalhes" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <ul className="vf-insight">
        <li>
          <span className="vf-insight-icon" aria-hidden="true">
            <Gauge size={18} />
          </span>
          <div>
            <strong>Hipótese</strong>
            <p>{card.hypothesis}</p>
          </div>
        </li>
        <li>
          <span className="vf-insight-icon" aria-hidden="true">
            <BarChart3 size={18} />
          </span>
          <div>
            <strong>Evidência</strong>
            <p>{card.evidence.total ? `${card.evidence.pass} aprovada(s) de ${card.evidence.total} registrada(s); ${card.tools} tool(s).` : card.stage === "descoberta" ? `${card.tools} tool(s) anunciada(s); nenhum teste ainda.` : "Nenhuma evidência registrada."}</p>
            {card.reasons.length > 0 && (
              <ul className="vf-reasons">
                {card.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            )}
          </div>
        </li>
        <li>
          <span className="vf-insight-icon" aria-hidden="true">
            <ArrowRight size={18} />
          </span>
          <div>
            <strong>Próximo passo</strong>
            <p>{card.next}</p>
          </div>
        </li>
      </ul>
      <div className="vf-progress" role="progressbar" aria-label="Etapa no ciclo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <span className="vf-progress-label">
          Etapa no ciclo <strong>{pct}%</strong>
        </span>
        <span className="vf-progress-track">
          <span style={{ width: `${pct}%` }} />
        </span>
      </div>
      <dl className="vf-facts">
        <div>
          <dt>Responsável</dt>
          <dd>{card.owner || "não registrado"}</dd>
        </div>
        <div>
          <dt>Atualizado em</dt>
          <dd>{new Date(card.updatedAt).toLocaleString("pt-BR")}</dd>
        </div>
      </dl>
      <div className="vf-actions">
        <div className="vf-action">
          <button type="button" className="vf-btn is-primary" onClick={() => onGovernance(card.candidateId ? { candidateId: card.candidateId } : { connectionId: card.connectionId })}>
            {card.candidateId ? "Abrir na Homologação" : "Criar Tool a partir desta descoberta"}
          </button>
          <span className={`vf-effect is-${card.candidateId ? "read" : "write"}`}>{card.candidateId ? "decisão e exportação acontecem lá" : "registra capability local"}</span>
        </div>
        <div className="vf-action">
          <button type="button" className="vf-btn" onClick={() => onOpenIntegration(card.connectionId, "visao")}>
            Abrir integração
          </button>
          <span className="vf-effect is-read">somente leitura</span>
        </div>
      </div>
    </aside>
  );
}
