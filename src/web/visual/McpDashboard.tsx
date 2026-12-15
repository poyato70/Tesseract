/**
 * Dashboard operacional de um servidor MCP (missão 24). Fica no topo da aba
 * "Visão" de cada integração e se adapta ao que ela realmente oferece: preset,
 * transporte, autenticação, tools descobertas/aprovadas, execuções e falhas da
 * sessão, e o estado de exposição das capabilities derivadas. Métricas que o
 * backend não fornece (p95, volume por tool, disponibilidade histórica) são
 * mostradas como gap de observabilidade, nunca simuladas.
 */
import { useEffect, useMemo, useState } from "react";
import { Activity, Braces, CheckCircle2, Clock3, Gauge, KeyRound, Layers, ShieldAlert, Wrench } from "lucide-react";
import type { DiagnosticEvent } from "../../server/diagnostics/service.js";
import { nativePreset } from "../../shared/mcp-catalog.js";
import { manageRequest } from "../api.js";
import { activityBuckets, isOperationalFailure } from "../flow/operational.js";
import { connectionEvents, identityReady, lastExecution, sessionMetrics, type IntegrationProfile, type ListedTool } from "../integrations/model.js";
import { exposureLabel, exposureOf, recentFailures, toolsOf, type GovCandidate, type GovSnapshot } from "./ecosystem-model.js";
import { Dot, EventStrip, HealthBadge, JsonDialog, KpiCard, StateView } from "./primitives.js";

export function McpDashboard({
  profile,
  events,
  tools,
  identityActive,
  onTab,
}: {
  profile: IntegrationProfile;
  events: DiagnosticEvent[];
  tools?: ListedTool[];
  identityActive: boolean;
  onTab: (tab: "testar" | "configuracao" | "atividade") => void;
}) {
  const [gov, setGov] = useState<{ snapshots: GovSnapshot[]; candidates: GovCandidate[] }>();
  const [govFailed, setGovFailed] = useState(false);
  const [json, setJson] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    manageRequest("/governance").then((d) => setGov({ snapshots: d?.snapshots || [], candidates: d?.candidates || [] }), () => setGovFailed(true));
  }, [profile.id]);
  useEffect(() => setNow(Date.now()), [events]);

  const snapshot = gov?.snapshots.find((s) => s.connectionId === profile.id);
  const candidates = (gov?.candidates || []).filter((c) => c.connectionId === profile.id);
  const mapTools = useMemo(() => {
    const base = toolsOf(profile, snapshot, gov?.candidates || []);
    // A lista viva da sessão (se conectada) complementa a descoberta registrada.
    for (const t of tools || []) if (!base.some((b) => b.name === t.name)) base.push({ name: t.name, op: "unknown", approved: !!t.approved });
    return base;
  }, [profile, snapshot, gov, tools]);
  const ready = identityReady(profile, identityActive);
  const failures = recentFailures(events, profile, now);
  const health = failures ? "error" : !ready ? "attention" : profile.connected ? "ok" : "idle";
  const healthLabel = failures ? `${failures} falha(s) em 15 min` : !ready ? "Credencial pendente" : profile.connected ? "Ativo" : "Desconectado";
  const metrics = sessionMetrics(events, profile.id);
  const exec = lastExecution(events, profile.id);
  const own = connectionEvents(events, profile);
  const buckets = activityBuckets(own, now, 15);
  const peak = Math.max(1, ...buckets.map((b) => b.total));
  const ops = { read: mapTools.filter((t) => t.op === "read").length, write: mapTools.filter((t) => t.op === "write").length, unknown: mapTools.filter((t) => t.op === "unknown").length };
  const approved = mapTools.filter((t) => t.approved).length;
  const preset = nativePreset(profile.preset);
  const scopeKeys = Object.keys(profile.resourceContext || {});

  return (
    <section className="vf-mcp-dash" aria-label="Painel operacional do MCP">
      <header className="vf-mcp-head">
        <div>
          <span className="vf-eyebrow">{preset ? `${preset.provider} · ${preset.label}` : `Preset ${profile.preset}`}</span>
          <div className="vf-mcp-title">
            <HealthBadge health={health} label={healthLabel} />
            <span className="vf-muted">
              {profile.transport === "stdio" ? "STDIO local" : "Streamable HTTP"}
              {profile.endpoint ? ` · ${profile.endpoint}` : ""}
            </span>
          </div>
        </div>
        <button type="button" className="vf-chip" onClick={() => setJson(true)}>
          <Braces size={14} aria-hidden="true" /> Ver JSON
        </button>
      </header>

      <div className="vf-kpis is-dense" role="list" aria-label="Indicadores do MCP">
        <div role="listitem">
          <KpiCard icon={<Wrench size={18} />} label="Tools aprovadas" value={mapTools.length ? `${approved}/${mapTools.length}` : "—"} hint={mapTools.length ? "aprovadas / anunciadas" : "não descobertas"} onClick={() => onTab("testar")} />
        </div>
        <div role="listitem">
          <KpiCard
            icon={<Activity size={18} />}
            label="Execuções na sessão"
            value={metrics.executions}
            tone={metrics.failures ? "attention" : "neutral"}
            hint={metrics.executions ? `${metrics.successes} sucesso · ${metrics.failures} falha` : "nenhuma ainda"}
            onClick={() => onTab("atividade")}
          />
        </div>
        <div role="listitem">
          <KpiCard
            icon={<Clock3 size={18} />}
            label="Última execução"
            value={exec ? (exec.ok ? "Sucesso" : exec.failed ? "Falha" : "Sem conclusão") : "—"}
            tone={exec?.failed ? "error" : exec?.ok ? "ok" : "neutral"}
            hint={exec ? `${new Date(exec.at).toLocaleTimeString("pt-BR")}${exec.spanMs !== undefined ? ` · ${exec.spanMs} ms observados` : ""}` : "nesta sessão"}
          />
        </div>
        <div role="listitem">
          <KpiCard icon={<KeyRound size={18} />} label="Credencial" value={ready ? "Pronta" : "Pendente"} tone={ready ? "ok" : "attention"} hint={authLabel(profile.authMode)} onClick={ready ? undefined : () => onTab("configuracao")} />
        </div>
        <div role="listitem">
          <KpiCard icon={<Layers size={18} />} label="Capabilities" value={gov ? candidates.length : govFailed ? "—" : "…"} hint={govFailed ? "governança indisponível" : candidates.length ? exposureSummary(candidates) : "nenhuma derivada"} />
        </div>
      </div>

      <div className="vf-mcp-grid">
        <section className="vf-panel" aria-label="Distribuição das tools">
          <h3>Tools por efeito</h3>
          {mapTools.length ? (
            <>
              <div className="vf-stack-bar" role="img" aria-label={`${ops.read} leitura, ${ops.write} escrita, ${ops.unknown} desconhecida`}>
                {ops.read > 0 && <span className="is-read" style={{ flex: ops.read }} />}
                {ops.write > 0 && <span className="is-write" style={{ flex: ops.write }} />}
                {ops.unknown > 0 && <span className="is-unknown" style={{ flex: ops.unknown }} />}
              </div>
              <ul className="vf-legend-inline">
                <li>
                  <Dot tone="ok" label="Leitura" /> {ops.read} leitura
                </li>
                <li>
                  <Dot tone="error" label="Escrita" /> {ops.write} escrita (bloqueada)
                </li>
                <li>
                  <Dot tone="idle" label="Desconhecida" /> {ops.unknown} sem classificação
                </li>
              </ul>
              {ops.write > 0 && (
                <p className="vf-warn">
                  <ShieldAlert size={14} aria-hidden="true" /> Operações de escrita não são executáveis neste workbench.
                </p>
              )}
            </>
          ) : (
            <StateView kind="empty" title="Tools ainda não descobertas" action={<button type="button" className="vf-chip" onClick={() => onTab("testar")}>Listar tools</button>} />
          )}
        </section>

        <section className="vf-panel" aria-label="Atividade dos últimos 15 minutos">
          <h3>Atividade · 15 min</h3>
          <div className="vf-heat" role="img" aria-label={`${buckets.reduce((n, b) => n + b.total, 0)} eventos, ${buckets.reduce((n, b) => n + b.errors, 0)} falhas`}>
            {buckets.map((b, i) => (
              <span key={i} className={`vf-heat-cell${b.errors ? " is-error" : ""}`} style={{ ["--h" as any]: b.total / peak }} title={`${new Date(b.start).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}: ${b.total} evento(s), ${b.errors} falha(s)`} />
            ))}
          </div>
          <EventStrip events={own.map((e) => ({ time: e.time, status: e.status, operation: e.operation, failed: isOperationalFailure(e) }))} now={now} />
        </section>

        <section className="vf-panel" aria-label="Escopo e exposição">
          <h3>Escopo e exposição</h3>
          <dl className="vf-facts is-compact">
            <div>
              <dt>Contexto de recurso</dt>
              <dd>{scopeKeys.length ? scopeKeys.join(", ") : "não definido"}</dd>
            </div>
            <div>
              <dt>Versão do cadastro</dt>
              <dd>{profile.configurationVersion ? `v${profile.configurationVersion}` : "não informada"}</dd>
            </div>
            <div>
              <dt>Descoberta</dt>
              <dd>{snapshot ? `${new Date(snapshot.observedAt).toLocaleString("pt-BR")}${snapshot.serverVersion ? ` · servidor ${snapshot.serverVersion}` : ""}` : "não registrada"}</dd>
            </div>
          </dl>
          {candidates.length > 0 && (
            <ul className="vf-rel">
              {candidates.map((c) => (
                <li key={c.id}>
                  <CheckCircle2 size={14} aria-hidden="true" /> {c.title} <span className="vf-exposure is-sm">{exposureLabel[exposureOf(c.state)]}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className="vf-gap">
        <Gauge size={14} aria-hidden="true" /> Gap de observabilidade: latência p95, volume por tool e disponibilidade histórica não são fornecidos pelo backend; os números acima vêm só dos eventos desta sessão.
      </p>

      {json && (
        <JsonDialog
          title={`${profile.name} — contrato e tools`}
          subtitle="Cadastro público (sem segredos), tools descobertas e capabilities"
          value={{ integracao: profile, descoberta: snapshot || null, toolsDaSessao: tools || null, capabilities: candidates }}
          onClose={() => setJson(false)}
        />
      )}
    </section>
  );
}

function exposureSummary(list: GovCandidate[]) {
  const counts = new Map<string, number>();
  for (const c of list) counts.set(exposureLabel[exposureOf(c.state)], (counts.get(exposureLabel[exposureOf(c.state)]) || 0) + 1);
  return [...counts].map(([k, n]) => `${n} ${k.toLowerCase()}`).join(" · ");
}

function authLabel(mode: string) {
  return (
    {
      none: "Sem autenticação",
      bearer: "Token próprio do endpoint",
      env: "Variáveis no cofre local",
      serviceAccount: "Conta de serviço",
      application: "Entra ID · aplicação",
      delegated: "Entra ID · delegado",
    }[mode] || mode
  );
}
