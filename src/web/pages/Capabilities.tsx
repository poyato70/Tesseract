/**
 * Workspace → O que posso fazer (UX-03, UX-11, UX-15, UX-18). Ações disponíveis,
 * com origem, risco e estado de validação; detalhes técnicos sob demanda.
 * Nenhuma ação executa tool: abre a página ou a aba de teste, onde os gates valem.
 */
import { useEffect, useMemo, useState } from "react";
import { buildCatalog, filterCatalog, scaleFixture, type CatalogFilter, type CatalogItem } from "../../shared/capability-catalog.js";
import { toolHint } from "../../shared/tool-hints.js";
import { manageRequest } from "../api.js";
import { Badge, Button, Callout, EmptyState, ErrorRecovery, LoadingBlock, PageHeader, type Tone } from "../ds/index.js";

const PAGE = 50;
const availabilityLabel: Record<CatalogItem["availability"], [string, Tone]> = {
  available: ["Disponível", "success"],
  "needs-login": ["Requer entrar com Microsoft", "warning"],
  discovered: ["Descoberta, não autorizada", "neutral"],
  authorized: ["Leitura autorizada", "success"],
  blocked: ["Bloqueada (escrita)", "danger"],
};
const riskLabel: Record<CatalogItem["risk"], [string, Tone]> = { read: ["Leitura", "info"], write: ["Escrita", "danger"], unknown: ["Operação desconhecida", "warning"] };
const validationLabel: Record<CatalogItem["validation"], string> = { none: "Sem homologação", "in-evaluation": "Em avaliação", validated: "Validada por evidência", candidate: "Candidata local", exported: "Exportada", invalidated: "Invalidada (contrato mudou)" };
const domains: [string, string][] = [["", "Todos os domínios"], ["custos", "Custos"], ["previsao", "Previsão"], ["orcamento", "Orçamento"], ["compromissos", "Compromissos"], ["multicloud", "Multicloud"], ["licencas", "Licenças"], ["investigacao", "Investigação"], ["alocacao", "Alocação"], ["governanca", "Governança"], ["integracao", "Integrações"]];

export function Capabilities({
  authenticated,
  integrations,
  onNavigate,
  onOpenIntegration,
}: {
  authenticated: boolean;
  integrations: { id: string; name: string; preset?: string; approvedTools?: { name: string }[] }[];
  onNavigate: (page: string) => void;
  onOpenIntegration: (id: string, tab: "testar" | "visao") => void;
}) {
  const [gov, setGov] = useState<{ snapshots: any[]; candidates: any[] }>();
  const [error, setError] = useState<any>();
  const [filter, setFilter] = useState<CatalogFilter>({});
  const [limit, setLimit] = useState(PAGE);
  const [scale, setScale] = useState(false);
  const load = () => {
    setError(undefined);
    manageRequest("/governance").then(setGov, setError);
  };
  useEffect(load, []);
  const items = useMemo(() => {
    if (scale) return buildCatalog(scaleFixture());
    if (!gov) return [];
    return buildCatalog({ authenticated, integrations: integrations.map((i) => ({ ...i, approvedTools: i.approvedTools || [] })), snapshots: gov.snapshots, candidates: gov.candidates, hint: toolHint });
  }, [gov, integrations, authenticated, scale]);
  const visible = useMemo(() => filterCatalog(items, filter), [items, filter]);
  const providers = useMemo(() => [...new Set(items.map((i) => i.provider))].sort(), [items]);
  const set = (k: keyof CatalogFilter) => (e: { target: { value: string } }) => {
    setFilter((f) => ({ ...f, [k]: e.target.value }));
    setLimit(PAGE);
  };
  const act = (i: CatalogItem) => (i.action.connectionId ? onOpenIntegration(i.action.connectionId, i.action.tab || "visao") : i.action.page && onNavigate(i.action.page));

  return (
    <div className="ds-stack">
      <PageHeader
        area="Capabilities"
        title="O que posso fazer"
        description="Capacidades disponíveis agora: funcionalidades nativas e tools das suas integrações. Descoberta não é autorização; autorização de leitura numa sessão não é homologação."
      />
      {scale && <Callout tone="synthetic" title="Dados sintéticos de escala">100 integrações, 500 tools e 50 agentes fictícios, para verificar busca e paginação. Nenhuma ação desta visão chama servidores reais.</Callout>}
      <div className="cap-filters" role="search">
        <label className="ds-field" style={{ flex: "1 1 260px" }}>
          Buscar
          <input type="search" placeholder="ex.: previsão, budgets, advisor" value={filter.q || ""} onChange={set("q")} />
        </label>
        <label className="ds-field">
          Domínio
          <select value={filter.domain || ""} onChange={set("domain")}>{domains.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </label>
        <label className="ds-field">
          Provedor
          <select value={filter.provider || ""} onChange={set("provider")}>
            <option value="">Todos</option>
            {providers.map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
        <label className="ds-field">
          Risco
          <select value={filter.risk || ""} onChange={set("risk")}>
            <option value="">Todos</option>
            <option value="read">Leitura</option>
            <option value="write">Escrita</option>
            <option value="unknown">Desconhecida</option>
          </select>
        </label>
        <label className="ds-field">
          Situação
          <select value={filter.availability || ""} onChange={set("availability")}>
            <option value="">Todas</option>
            {Object.entries(availabilityLabel).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <label className="ds-field">
          Homologação
          <select value={filter.validation || ""} onChange={set("validation")}>
            <option value="">Todas</option>
            {Object.entries(validationLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <Button variant="ghost" onClick={() => setScale((s) => !s)} aria-pressed={scale}>
          {scale ? "Voltar aos dados reais" : "Testar com escala sintética"}
        </Button>
      </div>
      {error && <ErrorRecovery error={error} onRetry={load} />}
      {!gov && !error && !scale && <LoadingBlock label="Carregando capacidades…" />}
      {(gov || scale) && (
        <>
          <p className="ds-muted" aria-live="polite">
            {visible.length} de {items.length} capacidades{visible.length > limit ? ` · mostrando ${limit}` : ""}
          </p>
          {visible.length === 0 ? (
            <EmptyState title="Nada encontrado com esses filtros.">Limpe a busca ou adicione uma integração em Engenharia → Adicionar integração.</EmptyState>
          ) : (
            <div className="ds-grid">
              {visible.slice(0, limit).map((i) => {
                const [al, at] = availabilityLabel[i.availability];
                const [rl, rt] = riskLabel[i.risk];
                return (
                  <article key={i.id} className="cap-item">
                    <h4>{i.name}</h4>
                    <p>{i.objective}</p>
                    <div className="cap-meta">
                      <Badge tone={at}>{al}</Badge>
                      <Badge tone={rt}>{rl}</Badge>
                      {i.validation !== "none" && <Badge tone={i.validation === "invalidated" ? "danger" : "info"}>{validationLabel[i.validation]}</Badge>}
                    </div>
                    <small className="ds-muted">Origem: {i.source}</small>
                    {i.technical && (
                      <details>
                        <summary>Detalhes técnicos</summary>
                        <dl className="xp-kv">{Object.entries(i.technical).map(([k, v]) => [<dt key={k}>{k}</dt>, <dd key={k + "v"}>{v}</dd>])}</dl>
                      </details>
                    )}
                    <div className="ds-row">
                      <Button variant={i.availability === "authorized" || i.availability === "available" ? "primary" : "secondary"} disabled={scale} onClick={() => act(i)}>
                        {i.action.label}
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          {visible.length > limit && (
            <Button variant="secondary" onClick={() => setLimit((l) => l + PAGE)}>
              Mostrar mais {Math.min(PAGE, visible.length - limit)}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
