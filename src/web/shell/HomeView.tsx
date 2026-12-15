/**
 * Home (missão 26): só o que decide o próximo passo.
 * Ambiente vazio → um único chamado dominante. Com integrações → faixa de
 * estado compacta, a ação recomendada em destaque, atalhos com ajuda sob
 * demanda e atividade relevante em linguagem simples.
 */
import type { ReactNode } from "react";
import { AlertTriangle, ArrowRight, Boxes, Layers, LogIn, Plus, Wrench } from "lucide-react";
import type { DiagnosticEvent } from "../../server/diagnostics/service.js";
import { Tip } from "../ds/Tip.js";
import { describeEvent } from "../trace/activity.js";
import { icons, nextActions } from "./NextActions.js";

type Props = {
  loaded: boolean;
  authenticated: boolean;
  integrations: number;
  active: number;
  approved: number;
  capabilities?: number;
  snapshots: number;
  candidates: { state: string }[];
  govBlocked: boolean;
  failing: number;
  events: DiagnosticEvent[];
  refresh: ReactNode;
  onNavigate: (page: string) => void;
  onLogin: () => void;
};

export function HomeView(p: Props) {
  const go = (target: string) => (target === "login" ? p.onLogin() : p.onNavigate(target));
  if (!p.loaded) return <div className="hm" aria-busy="true"><h1 className="sr-only">Home</h1></div>;

  if (p.integrations === 0)
    return (
      <div className="hm">
        <section className="hm-empty" aria-labelledby="hm-empty-h">
          <img src="/tess/tess-idle.png" alt="" />
          <div>
            <h1 id="hm-empty-h">Conecte sua primeira integração</h1>
            <p className="vf-lede">Um servidor MCP ou um conector pronto. Tudo começa em modo somente leitura.</p>
            <div className="hm-empty-actions">
              <button type="button" className="vf-btn is-primary" onClick={() => p.onNavigate("catalog")}>
                <Plus size={16} aria-hidden="true" /> Adicionar integração
              </button>
              {!p.authenticated && (
                <Tip text="Necessário para custos, orçamentos e o FinOps Explorer com dados reais do Azure.">
                  <button type="button" className="vf-chip" onClick={p.onLogin}>
                    <LogIn size={14} aria-hidden="true" /> Entrar com Microsoft
                  </button>
                </Tip>
              )}
              <Tip text="Explore com dados fictícios, claramente marcados como demonstração.">
                <button type="button" className="vf-chip" onClick={() => p.onNavigate("explorer")}>
                  Ver demonstração
                </button>
              </Tip>
            </div>
          </div>
        </section>
      </div>
    );

  const actions = nextActions({ authenticated: p.authenticated, integrations: p.integrations, snapshots: p.snapshots, candidates: p.candidates });
  const primary = actions.find((a) => a.primary);
  const rest = actions.filter((a) => a !== primary);
  const relevant = p.events
    .map((e) => ({ e, v: describeEvent(e) }))
    .filter(({ v }) => !v.routine)
    .slice(-5)
    .reverse();
  const stat = (label: string, value: number | undefined, Icon: typeof Boxes, target: string, tip: string, error = false) => (
    <Tip text={tip}>
      <button type="button" className={`hm-stat${!value ? " is-zero" : ""}${error && value ? " is-error" : ""}`} onClick={() => p.onNavigate(target)}>
        <Icon size={15} aria-hidden="true" />
        <strong>{value ?? "—"}</strong> {label}
      </button>
    </Tip>
  );

  return (
    <div className="hm">
      <h1 className="sr-only">Home</h1>
      <div className="hm-strip" role="group" aria-label="Estado do ambiente">
        {stat("servidores MCP", p.integrations, Boxes, "integrations", `${p.active} conectado(s) agora.`)}
        {stat("ferramentas aprovadas", p.approved, Wrench, "integrations", "Ferramentas de leitura liberadas para uso.")}
        {stat("capacidades governadas", p.capabilities, Layers, "discovery-board", p.govBlocked ? "Governança indisponível nesta sessão." : `${p.snapshots} descoberta(s) registrada(s).`)}
        {stat("com falha (15 min)", p.failing, AlertTriangle, "diagnostics", "Integrações com falha nos últimos 15 minutos.", true)}
        <span style={{ marginLeft: "auto" }}>{p.refresh}</span>
      </div>

      {primary && (
        <section className="hm-next" aria-label="Próximo passo recomendado">
          <ArrowRight size={18} aria-hidden="true" />
          <strong>{primary.title}</strong>
          <Tip text={primary.why}>
            <button type="button" className="vf-btn is-primary" onClick={() => go(primary.target)}>
              Começar
            </button>
          </Tip>
        </section>
      )}

      <div className="hm-tiles" role="group" aria-label="Atalhos">
        {rest.map((a) => {
          const Icon = icons[a.id] || ArrowRight;
          return (
            <Tip key={a.id} text={a.why}>
              <button type="button" className="hm-tile" onClick={() => go(a.target)}>
                <Icon size={16} aria-hidden="true" /> {a.title}
              </button>
            </Tip>
          );
        })}
        <button type="button" className="hm-tile" onClick={() => p.onNavigate("home")}>
          <Boxes size={16} aria-hidden="true" /> Mapa do ecossistema
        </button>
      </div>

      {relevant.length > 0 && (
        <section aria-labelledby="hm-act">
          <h2 id="hm-act" className="hm-section-h">
            Atividade relevante
            <button type="button" className="vf-chip" onClick={() => p.onNavigate("diagnostics")}>Ver tudo</button>
          </h2>
          <ul className="hm-recent">
            {relevant.map(({ e, v }, i) => (
              <li key={i} title={v.technical}>
                <span className={`tone-${v.tone}`} aria-hidden="true">{v.tone === "ok" ? "●" : v.tone === "warn" ? "▲" : "⊘"}</span>
                <span>{v.title} · {v.outcome}</span>
                <small>{new Date(e.time).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</small>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
