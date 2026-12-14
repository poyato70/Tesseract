/**
 * Mapa do ecossistema — entrada principal (missão 24). Compõe KPIs, próximas
 * ações, o Flowchart e o painel contextual. Dados: cadastro e eventos já
 * carregados pelo shell + GET /api/governance (descobertas e capabilities).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { DiagnosticEvent } from "../../server/diagnostics/service.js";
import type { PublicAccessProfile, PublicAgent } from "../../shared/connections.js";
import { manageRequest } from "../api.js";
import type { IntegrationProfile } from "../integrations/model.js";
import { HomeView } from "../shell/HomeView.js";
import { HelpTip, Tip } from "../ds/Tip.js";
import { buildEcosystem, recentFailures, type GovCandidate, type GovSnapshot, type MapNode } from "./ecosystem-model.js";
import { EcosystemMap } from "./EcosystemMap.js";
import { EntityInspector, type InspectorActions } from "./EntityInspector.js";
import { JsonDialog, StateView } from "./primitives.js";

export type GovIntent = { connectionId?: string; candidateId?: string };

export function MapPage({
  profiles,
  accesses,
  agents,
  events,
  loaded,
  authenticated,
  activeAccessId,
  principalKind,
  onNavigate,
  onOpenIntegration,
  onGovernance,
  onLogin,
  variant = "map",
  onSelectionChange,
}: {
  onSelectionChange?: (sel: { kind: string; label: string; state?: string } | undefined) => void;
  variant?: "home" | "map";
  profiles: IntegrationProfile[];
  accesses: PublicAccessProfile[];
  agents: PublicAgent[];
  events: DiagnosticEvent[];
  loaded: boolean;
  authenticated: boolean;
  activeAccessId?: string;
  principalKind?: string;
  onNavigate: (page: string) => void;
  onOpenIntegration: (id: string, tab: "visao" | "testar" | "configuracao" | "atividade") => void;
  onGovernance: (intent: GovIntent) => void;
  onLogin: () => void;
}) {
  const isHome = variant === "home";
  const [gov, setGov] = useState<{ snapshots: GovSnapshot[]; candidates: GovCandidate[]; at: number }>();
  const [govError, setGovError] = useState<{ status?: number; message?: string }>();
  const [selected, setSelected] = useState<string>();
  const [json, setJson] = useState<{ title: string; subtitle?: string; value: unknown }>();
  const [notice, setNotice] = useState<string>();
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(() => {
    setGovError(undefined);
    manageRequest("/governance").then(
      (d) => setGov({ snapshots: d?.snapshots || [], candidates: d?.candidates || [], at: Date.now() }),
      (e) => setGovError(e),
    );
  }, []);
  useEffect(load, [load, profiles.length]);
  useEffect(() => setNow(Date.now()), [events]);

  const model = useMemo(
    () =>
      buildEcosystem({
        profiles,
        accesses,
        agents,
        snapshots: gov?.snapshots || [],
        candidates: gov?.candidates || [],
        events,
        activeAccessId,
        principalKind,
        authenticated,
        now,
      }),
    [profiles, accesses, agents, gov, events, activeAccessId, principalKind, authenticated, now],
  );
  const node = model.nodes.find((n) => n.id === selected);
  useEffect(() => setNotice(undefined), [selected]);
  useEffect(() => onSelectionChange?.(node ? { kind: node.kind, label: node.label, state: node.healthLabel } : undefined), [node?.id, node?.healthLabel]);

  const integrations = profiles.filter((p) => p.id !== "default");
  const failing = integrations.filter((p) => recentFailures(events, p, now) > 0).length;
  const approved = integrations.reduce((n, p) => n + (p.approvedTools?.length || 0), 0);
  const active = integrations.filter((p) => p.connected).length;
  const staleMin = gov ? Math.floor((now - gov.at) / 60_000) : 0;

  const createTool = (n: MapNode) => {
    const snap = gov?.snapshots.find((s) => s.connectionId === n.refId);
    if (!snap) {
      setSelected(n.id);
      setNotice("Para criar uma tool governada, primeiro liste as tools desta integração em “Testar tools”.");
      return;
    }
    onGovernance({ connectionId: n.refId });
  };
  const viewJson = (n: MapNode) => {
    if (n.kind === "mcp") {
      const p = profiles.find((x) => x.id === n.refId);
      const snap = gov?.snapshots.find((s) => s.connectionId === n.refId);
      setJson({
        title: `${n.label} — contrato e tools`,
        subtitle: "Cadastro público (sem segredos) e contratos descobertos",
        value: { integracao: p, descoberta: snap ? { observadaEm: snap.observedAt, versaoServidor: snap.serverVersion, tools: snap.tools } : null, capabilities: gov?.candidates.filter((c) => c.connectionId === n.refId) },
      });
    } else if (n.kind === "candidate") {
      setJson({ title: `${n.label} — capability`, subtitle: "Estado derivado, tools expostas e evidências sanitizadas", value: gov?.candidates.find((c) => c.id === n.refId) });
    } else if (n.kind === "registry") {
      setJson({ title: "Capability Registry", subtitle: "Resumo local da Homologação", value: { descobertas: gov?.snapshots.map((s) => ({ integracao: s.connectionName, tools: s.tools.length, observadaEm: s.observedAt })), capabilities: gov?.candidates.map((c) => ({ id: c.id, titulo: c.title, estado: c.state })) } });
    }
  };
  const actions: InspectorActions = {
    navigate: onNavigate,
    openIntegration: onOpenIntegration,
    createTool,
    viewJson,
    openCandidate: (id) => onGovernance({ candidateId: id }),
  };

  const refreshTip = gov
    ? staleMin >= 10
      ? `Dados de governança de ${staleMin} min atrás. Clique para atualizar.`
      : `Governança atualizada às ${new Date(gov.at).toLocaleTimeString("pt-BR")}.`
    : govError
      ? "Governança indisponível nesta sessão."
      : "Carregando governança…";
  const refresh = (
    <Tip text={refreshTip}>
      <button type="button" className={`vf-chip${staleMin >= 10 ? " is-stale" : ""}`} onClick={load} aria-label="Atualizar">
        <RefreshCw size={14} aria-hidden="true" />
      </button>
    </Tip>
  );

  if (isHome)
    return (
      <HomeView
        loaded={loaded}
        authenticated={authenticated}
        integrations={integrations.length}
        active={active}
        approved={approved}
        capabilities={gov ? gov.candidates.length : undefined}
        snapshots={gov?.snapshots.length ?? 0}
        candidates={gov?.candidates ?? []}
        govBlocked={!!govError}
        failing={failing}
        events={events}
        refresh={refresh}
        onNavigate={onNavigate}
        onLogin={onLogin}
      />
    );

  return (
    <div className="vf-page">
      <h1 className="sr-only">Mapa do ecossistema</h1>

      {govError && (
        <p className="vf-inline-warn" role="status">
          <span aria-hidden="true">▲</span> {govError.status === 401 || govError.status === 403 ? "Sem permissão para ler a governança: capacidades e ferramentas descobertas ficam ocultas." : "Governança indisponível: o mapa mostra só o cadastro local."}
          <button type="button" className="vf-chip" onClick={load}>Tentar de novo</button>
        </p>
      )}

      {!loaded ? (
        <StateView kind="loading" title="Carregando integrações e credenciais…" />
      ) : (
        <div className={`vf-map-layout${node ? " has-inspector" : ""}`}>
          <EcosystemMap
            extra={
              <>
                <HelpTip label="Como ler o mapa" text="Cada forma é um tipo: hexágono = servidor MCP, cilindro = fonte de dados, losango = capacidade, estrela = agente, escudo = identidade. Linhas tracejadas em movimento indicam a direção do fluxo; partículas e brilho indicam atividade real observada nesta sessão." />
                {refresh}
              </>
            }
            nodes={model.nodes} edges={model.edges} selected={selected} onSelect={setSelected} onCreateTool={createTool} onViewJson={viewJson} />
          {node ? (
            <EntityInspector
              node={node}
              nodes={model.nodes}
              edges={model.edges}
              events={events}
              profiles={profiles}
              snapshots={gov?.snapshots || []}
              candidates={gov?.candidates || []}
              actions={actions}
              onSelect={setSelected}
              onClose={() => setSelected(undefined)}
              notice={notice}
              now={now}
            />
          ) : null}
        </div>
      )}
      {loaded && integrations.length === 0 && (
        <p className="vf-inline-empty">
          Nenhuma integração cadastrada. <button type="button" className="vf-btn is-primary" onClick={() => onNavigate("catalog")}>Adicionar integração</button>
        </p>
      )}
      {json && <JsonDialog title={json.title} subtitle={json.subtitle} value={json.value} onClose={() => setJson(undefined)} />}
    </div>
  );
}
