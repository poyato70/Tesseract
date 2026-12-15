/**
 * Painel contextual do Mapa (missão 24). Mostra primeiro o resumo executivo
 * (tipo, estado, origem, versão, relações imediatas, avisos críticos) e deixa o
 * aprofundamento — tools, atividade, governança, evidências e JSON — em seções
 * recolhidas. Ações só navegam ou abrem o fluxo existente; cada uma diz se
 * apenas lê ou se pode alterar algo ao ser concluída no destino.
 */
import type { ReactNode } from "react";
import { Activity, ArrowRight, Braces, Eye, FileCheck2, Link2, PencilLine, Plus, ShieldAlert, Wrench, X } from "lucide-react";
import type { DiagnosticEvent } from "../../server/diagnostics/service.js";
import { connectionEvents, type IntegrationProfile } from "../integrations/model.js";
import { isOperationalFailure } from "../flow/operational.js";
import { exposureLabel, exposureOf, kindLabel, neighbors, type GovCandidate, type GovSnapshot, type MapEdge, type MapNode } from "./ecosystem-model.js";
import { kindIcon } from "./EcosystemMap.js";
import { Disclosure, Dot, HealthBadge, StateView } from "./primitives.js";

export type InspectorActions = {
  navigate: (page: string) => void;
  openIntegration: (id: string, tab: "visao" | "testar" | "configuracao" | "atividade") => void;
  createTool: (n: MapNode) => void;
  viewJson: (n: MapNode) => void;
  openCandidate: (id: string) => void;
};

type Act = { label: string; icon: ReactNode; effect: "read" | "write"; effectLabel: string; onClick: () => void; primary?: boolean; disabled?: string };

function actionsFor(n: MapNode, a: InspectorActions, snapshot?: GovSnapshot): Act[] {
  switch (n.kind) {
    case "mcp": {
      const readTools = snapshot?.tools.filter((t) => t.operation === "read").length || 0;
      return [
        { label: "Abrir dashboard", icon: <Eye size={15} />, effect: "read", effectLabel: "somente leitura", onClick: () => a.openIntegration(n.refId!, "visao"), primary: true },
        { label: "Testar tools", icon: <Wrench size={15} />, effect: "read", effectLabel: "executa só leituras aprovadas, no destino", onClick: () => a.openIntegration(n.refId!, "testar") },
        {
          label: "Criar Tool",
          icon: <Plus size={15} />,
          effect: "write",
          effectLabel: "registra capability local (Homologação)",
          onClick: () => a.createTool(n),
          disabled: !snapshot ? "Liste as tools primeiro (Testar tools): a capability nasce de um contrato descoberto." : !readTools ? "Nenhuma tool de leitura descoberta; escrita é bloqueada por política." : undefined,
        },
        { label: "Ver JSON", icon: <Braces size={15} />, effect: "read", effectLabel: "contrato e tools registrados", onClick: () => a.viewJson(n) },
        { label: "Configurar", icon: <PencilLine size={15} />, effect: "write", effectLabel: "altera o cadastro ao salvar", onClick: () => a.openIntegration(n.refId!, "configuracao") },
      ];
    }
    case "identity":
      return [{ label: "Abrir credenciais", icon: <ArrowRight size={15} />, effect: "read", effectLabel: "ativar/editar acontece lá", onClick: () => a.navigate("accesses"), primary: true }];
    case "registry":
      return [
        { label: "Abrir Homologação", icon: <FileCheck2 size={15} />, effect: "read", effectLabel: "decisões e exportação acontecem lá", onClick: () => a.navigate("governance"), primary: true },
        { label: "Ver JSON", icon: <Braces size={15} />, effect: "read", effectLabel: "estado do registry", onClick: () => a.viewJson(n) },
      ];
    case "capability":
      return [{ label: `Abrir ${n.label}`, icon: <ArrowRight size={15} />, effect: "read", effectLabel: "navega", onClick: () => a.navigate(n.refId!), primary: true }];
    case "candidate":
      return [
        { label: "Abrir na Homologação", icon: <FileCheck2 size={15} />, effect: "read", effectLabel: "testes, decisão, suspensão e exportação ficam lá", onClick: () => a.openCandidate(n.refId!), primary: true },
        { label: "Ver JSON", icon: <Braces size={15} />, effect: "read", effectLabel: "contrato e evidências", onClick: () => a.viewJson(n) },
      ];
    case "agent":
      return [
        { label: "Abrir agentes", icon: <ArrowRight size={15} />, effect: "read", effectLabel: "navega", onClick: () => a.navigate("agents"), primary: true },
        { label: "Avaliar agente", icon: <Activity size={15} />, effect: "read", effectLabel: "teste de modelo no destino", onClick: () => a.navigate("agent-lab") },
      ];
    default:
      return [];
  }
}

export function EntityInspector({
  node,
  nodes,
  edges,
  events,
  profiles,
  snapshots,
  candidates,
  actions,
  onSelect,
  onClose,
  notice,
  now,
}: {
  node: MapNode;
  nodes: MapNode[];
  edges: MapEdge[];
  events: DiagnosticEvent[];
  profiles: IntegrationProfile[];
  snapshots: GovSnapshot[];
  candidates: GovCandidate[];
  actions: InspectorActions;
  onSelect: (id: string) => void;
  onClose: () => void;
  notice?: string;
  now: number;
}) {
  const Icon = kindIcon[node.kind];
  const rel = neighbors(node.id, edges);
  const profile = node.kind === "mcp" ? profiles.find((p) => p.id === node.refId) : undefined;
  const snapshot = node.kind === "mcp" ? snapshots.find((s) => s.connectionId === node.refId) : undefined;
  const candidate = node.kind === "candidate" ? candidates.find((c) => c.id === node.refId) : undefined;
  const acts = actionsFor(node, actions, snapshot);
  const activity = profile ? connectionEvents(events, profile).slice(0, 20) : [];
  const mcpCandidates = profile ? candidates.filter((c) => c.connectionId === profile.id) : [];

  return (
    <aside className="vf-inspector" aria-label={`Detalhes: ${node.label}`}>
      <header className="vf-inspector-head">
        <span className={`vf-node-icon is-${node.kind}`} aria-hidden="true">
          <Icon size={20} />
        </span>
        <div>
          <span className="vf-node-kind">{kindLabel[node.kind]}</span>
          <h2>{node.label}</h2>
          <HealthBadge health={node.health} label={node.healthLabel} />
          {node.exposure && <span className="vf-exposure">{exposureLabel[node.exposure]}</span>}
        </div>
        <button type="button" className="vf-icon-btn" aria-label="Fechar detalhes" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      {node.alerts.length > 0 && (
        <ul className="vf-alerts" aria-label="Avisos críticos">
          {node.alerts.map((a) => (
            <li key={a}>
              <ShieldAlert size={15} aria-hidden="true" /> {a}
            </li>
          ))}
        </ul>
      )}
      {notice && <StateView kind="unavailable" title={notice} />}

      <dl className="vf-facts">
        {node.facts.map((f) => (
          <div key={f.label}>
            <dt>{f.label}</dt>
            <dd>{f.value}</dd>
          </div>
        ))}
      </dl>

      {acts.length > 0 && (
        <div className="vf-actions" aria-label="Ações">
          {acts.map((a) => (
            <div key={a.label} className="vf-action">
              <button type="button" className={`vf-btn${a.primary ? " is-primary" : ""}`} disabled={!!a.disabled} onClick={a.onClick} aria-describedby={`eff-${node.id}-${a.label}`}>
                {a.icon} {a.label}
              </button>
              <span id={`eff-${node.id}-${a.label}`} className={`vf-effect is-${a.effect}`}>
                {a.disabled || a.effectLabel}
              </span>
            </div>
          ))}
        </div>
      )}
      {node.kind === "target" && <p className="vf-muted">Fonte externa autoritativa. O Tesseract consulta, não administra.</p>}

      <Disclosure title="Relações imediatas" count={rel.length} icon={<Link2 size={15} aria-hidden="true" />} defaultOpen>
        {rel.length ? (
          <ul className="vf-rel">
            {rel.map(({ edge, other, outgoing }) => {
              const o = nodes.find((x) => x.id === other);
              if (!o) return null;
              return (
                <li key={edge.id}>
                  <span className="vf-rel-verb">{outgoing ? edge.label : `← ${edge.label}`}</span>
                  <button type="button" className="vf-link" onClick={() => onSelect(o.id)}>
                    {o.label}
                  </button>
                  <span className="vf-muted">{kindLabel[o.kind]}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="vf-muted">Sem relações declaradas no cadastro.</p>
        )}
      </Disclosure>

      {node.tools && (
        <Disclosure title="Tools" count={node.tools.length}>
          {node.tools.length ? (
            <ul className="vf-tool-list">
              {node.tools.map((t) => (
                <li key={t.name}>
                  <Dot tone={t.op === "write" ? "error" : t.approved ? "ok" : "idle"} label={t.op} />
                  <code>{t.name}</code>
                  <span className={`vf-op is-${t.op}`}>{t.op === "read" ? "Leitura" : t.op === "write" ? "Escrita · bloqueada" : "Desconhecida · bloqueada"}</span>
                  <span className="vf-muted">{t.approved ? "aprovada" : "não aprovada"}</span>
                  {t.candidate && <span className="vf-exposure is-sm">{t.candidate}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <StateView kind="empty" title="Nenhuma tool descoberta">Use “Testar tools” para listar o que o servidor anuncia; nada é executado na listagem.</StateView>
          )}
        </Disclosure>
      )}

      {profile && (
        <Disclosure title="Atividade da sessão" count={activity.length} icon={<Activity size={15} aria-hidden="true" />}>
          {activity.length ? (
            <ol className="vf-timeline">
              {activity.map((e, i) => (
                <li key={i} className={isOperationalFailure(e) ? "is-error" : ""}>
                  <time>{new Date(e.time).toLocaleTimeString("pt-BR")}</time>
                  <span>{e.operation.replace(`/api/mcp-connections/${profile.id}`, "…")}</span>
                  <strong>{e.status}</strong>
                </li>
              ))}
            </ol>
          ) : (
            <StateView kind="empty" title="Sem eventos nesta sessão">A atividade aparece após conectar ou executar uma tool.</StateView>
          )}
          <p className="vf-muted">Eventos em memória da sessão local, atualizados a cada 15 s ({new Date(now).toLocaleTimeString("pt-BR")}).</p>
        </Disclosure>
      )}

      {profile && (
        <Disclosure title="Governança" count={mcpCandidates.length}>
          {mcpCandidates.length ? (
            <ul className="vf-rel">
              {mcpCandidates.map((c) => (
                <li key={c.id}>
                  <button type="button" className="vf-link" onClick={() => actions.openCandidate(c.id)}>
                    {c.title}
                  </button>
                  <span className="vf-exposure is-sm">{exposureLabel[exposureOf(c.state)]}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="vf-muted">Nenhuma capability governada a partir desta integração.</p>
          )}
        </Disclosure>
      )}

      {candidate && (
        <Disclosure title="Evidências" count={candidate.evidence.length}>
          {candidate.evidence.length ? (
            <ol className="vf-timeline">
              {candidate.evidence.map((e, i) => (
                <li key={i} className={e.result === "pass" ? "" : "is-error"}>
                  <time>{e.observedAt ? new Date(e.observedAt).toLocaleString("pt-BR") : "—"}</time>
                  <span>{e.sourceName} · {e.environment === "real-authorized" ? "dados reais autorizados" : e.environment === "synthetic" ? "sintético" : "engenharia"}{e.durationMs !== undefined ? ` · ${e.durationMs} ms` : ""}</span>
                  <strong>{e.result === "pass" ? "aprovada" : e.result === "fail" ? "reprovada" : "erro"}</strong>
                </li>
              ))}
            </ol>
          ) : (
            <p className="vf-muted">Sem evidências registradas.</p>
          )}
          {candidate.reasons.length > 0 && (
            <ul className="vf-reasons">
              {candidate.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}
        </Disclosure>
      )}
    </aside>
  );
}
