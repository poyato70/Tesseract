/**
 * Investigação → FinOps Explorer (SPEC-EXPL). Árvore subscription → resource group
 * → recurso, painel de contexto financeiro e de governança e investigação com
 * evidências, hipóteses e lacunas. Fonte sempre explícita; nunca há fallback
 * silencioso para dados sintéticos.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Download, FileSearch, Folder, Server, Wallet } from "lucide-react";
import type { ExplorerNode, Investigation, Overlay } from "../../shared/explorer.js";
import { parentOf } from "../../shared/explorer.js";
import { downloadRequest, manageRequest } from "../api.js";
import { Badge, Button, Callout, Card, EmptyState, ErrorRecovery, LoadingBlock, Money, PageHeader, Tabs } from "../ds/index.js";

type Source = "synthetic" | "azure";
const kindIcon = { subscription: Wallet, resourceGroup: Folder, resource: Server };
const kindLabel = { subscription: "Subscription", resourceGroup: "Resource group", resource: "Recurso" };

function Availability({ a }: { a: Overlay["actualAvailability"] }) {
  if (a.status === "available") return null;
  const tone = a.status === "error" ? "danger" : a.status === "absent" ? "neutral" : "warning";
  const label = a.status === "error" ? "Falhou" : a.status === "absent" ? "Sem dado" : "Não consultado";
  return (
    <p className="ds-muted" style={{ margin: "4px 0 0" }}>
      <Badge tone={tone as any}>{label}</Badge> {a.reason}
    </p>
  );
}

export function Explorer({ authenticated, onLogin }: { authenticated: boolean; onLogin: () => void }) {
  const [source, setSource] = useState<Source>(authenticated ? "azure" : "synthetic");
  const [nodes, setNodes] = useState<Record<string, ExplorerNode[]>>({});
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, any>>({});
  const [selected, setSelected] = useState<ExplorerNode>();
  const [overlay, setOverlay] = useState<Overlay>();
  const [overlayError, setOverlayError] = useState<any>();
  const [overlayBusy, setOverlayBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"contexto" | "investigacao">("contexto");

  const byId = useMemo(() => {
    const m = new Map<string, ExplorerNode>();
    Object.values(nodes).flat().forEach((n) => m.set(n.id, n));
    return m;
  }, [nodes]);

  const loadChildren = useCallback(
    async (parent?: string) => {
      const key = parent || "";
      setLoading((s) => new Set(s).add(key));
      setErrors((e) => ({ ...e, [key]: undefined }));
      try {
        const r = await manageRequest<{ nodes: ExplorerNode[] }>(`/explorer/children?source=${source}${parent ? `&node=${encodeURIComponent(parent)}` : ""}`);
        setNodes((n) => ({ ...n, [key]: r.nodes }));
      } catch (e) {
        setErrors((x) => ({ ...x, [key]: e }));
      } finally {
        setLoading((s) => {
          const c = new Set(s);
          c.delete(key);
          return c;
        });
      }
    },
    [source],
  );

  useEffect(() => {
    setNodes({});
    setOpen(new Set());
    setSelected(undefined);
    setOverlay(undefined);
    if (source === "azure" && !authenticated) return;
    loadChildren();
  }, [source, authenticated, loadChildren]);

  const select = async (n: ExplorerNode) => {
    setSelected(n);
    setOverlay(undefined);
    setOverlayError(undefined);
    setOverlayBusy(true);
    try {
      setOverlay(await manageRequest<Overlay>(`/explorer/overlay?source=${source}&node=${encodeURIComponent(n.id)}`));
    } catch (e) {
      setOverlayError(e);
    } finally {
      setOverlayBusy(false);
    }
  };
  const toggle = (n: ExplorerNode) => {
    setOpen((s) => {
      const c = new Set(s);
      if (c.has(n.id)) c.delete(n.id);
      else {
        c.add(n.id);
        if (!nodes[n.id]) loadChildren(n.id);
      }
      return c;
    });
  };

  const q = query.trim().toLowerCase();
  const matches = (n: ExplorerNode): boolean => !q || n.name.toLowerCase().includes(q) || (n.type || "").toLowerCase().includes(q) || (nodes[n.id] || []).some(matches);

  const renderLevel = (parent: string): React.ReactElement | null => {
    const list = (nodes[parent] || []).filter(matches);
    const err = errors[parent];
    return (
      <>
        {loading.has(parent) && <li role="none" className="ds-muted" style={{ padding: 8 }}>Carregando…</li>}
        {err && (
          <li role="none">
            <ErrorRecovery error={err} onRetry={() => loadChildren(parent || undefined)} onAction={(k) => k === "expired-session" && onLogin()} />
          </li>
        )}
        {list.map((n) => {
          const Icon = kindIcon[n.kind];
          const isOpen = open.has(n.id);
          return (
            <li key={n.id} role="treeitem" aria-expanded={n.hasChildren ? isOpen : undefined} aria-selected={selected?.id === n.id}>
              <div style={{ display: "flex", alignItems: "center" }}>
                {n.hasChildren ? (
                  <button type="button" className="ds-icon-btn" aria-label={`${isOpen ? "Recolher" : "Expandir"} ${n.name}`} onClick={() => toggle(n)}>
                    {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </button>
                ) : (
                  <span style={{ width: 32 }} />
                )}
                <button type="button" className="xp-node" aria-current={(selected?.id === n.id) ? "true" : undefined} onClick={() => select(n)}>
                  <Icon size={16} aria-hidden="true" />
                  {n.name}
                  {n.kind === "resource" && <small>{(n.type || "").split("/").pop()}</small>}
                </button>
              </div>
              {isOpen && <ul role="group">{renderLevel(n.id)}</ul>}
            </li>
          );
        })}
      </>
    );
  };

  const chain = useMemo(() => {
    const out: ExplorerNode[] = [];
    let cur = selected?.id;
    while (cur) {
      const n = byId.get(cur);
      if (n) out.unshift(n);
      cur = parentOf(cur);
    }
    return out;
  }, [selected, byId]);

  return (
    <div className="ds-stack">
      <PageHeader
        area="FinOps Explorer"
        title="FinOps Explorer"
        description="Navegue pela infraestrutura e veja, no mesmo lugar, orçamento, realizado, governança e eventos de cada escopo. Cada dado mostra a origem; ausência de dado não é zero."
        actions={
          <Tabs<Source>
            label="Fonte de dados"
            value={source}
            onChange={setSource}
            items={[
              { id: "azure", label: "Azure (sua sessão)" },
              { id: "synthetic", label: "Demonstração sintética" },
            ]}
          />
        }
      />
      {source === "synthetic" && <Callout tone="synthetic" title="Modo demonstração">Dados fictícios e determinísticos, para conhecer o Explorer. Não representam nenhum ambiente real e nunca substituem uma fonte real que falhou.</Callout>}
      {source === "azure" && !authenticated && (
        <EmptyState title="Entre com Microsoft para explorar a Azure." action={<Button variant="primary" onClick={onLogin}>Entrar com Microsoft</Button>}>
          A árvore usa apenas as subscriptions que a sua sessão pode ler. Enquanto isso, a demonstração sintética mostra como funciona.
        </EmptyState>
      )}
      {(source === "synthetic" || authenticated) && (
        <div className="ds-split">
          <Card title="Escopos">
            <label className="ds-field">
              Filtrar na árvore carregada
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="nome ou tipo de recurso" />
            </label>
            <ul className="xp-tree" role="tree" aria-label="Escopos" style={{ marginTop: 12 }}>
              {renderLevel("")}
            </ul>
          </Card>
          <div className="ds-stack">
            {!selected && <EmptyState title="Escolha um escopo na árvore.">O painel mostra orçamento, realizado, previsão, tags obrigatórias e eventos do escopo escolhido.</EmptyState>}
            {selected && (
              <>
                <nav className="xp-breadcrumb" aria-label="Caminho do escopo">
                  {chain.map((n, i) => (
                    <span key={n.id}>
                      {i > 0 && " / "}
                      {i < chain.length - 1 ? <button onClick={() => select(n)}>{n.name}</button> : <strong>{n.name}</strong>}
                    </span>
                  ))}
                </nav>
                <Tabs label="Painel do escopo" value={tab} onChange={setTab} items={[{ id: "contexto", label: "Contexto" }, { id: "investigacao", label: "Investigação" }]} />
                {tab === "contexto" && (
                  <>
                    {overlayBusy && <LoadingBlock label="Consultando orçamento, realizado e governança…" />}
                    {overlayError && <ErrorRecovery error={overlayError} onRetry={() => select(selected)} onAction={(k) => k === "expired-session" && onLogin()} />}
                    {overlay && <OverlayView node={selected} overlay={overlay} />}
                  </>
                )}
                {tab === "investigacao" && <InvestigationPanel node={selected} origin={source === "synthetic" ? "synthetic" : "live"} overlay={overlay} />}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function OverlayView({ node, overlay }: { node: ExplorerNode; overlay: Overlay }) {
  return (
    <>
      <Card
        title={`${kindLabel[node.kind]} · ${node.name}`}
        actions={<Badge tone={overlay.origin === "synthetic" ? "synthetic" : "info"}>{overlay.origin === "synthetic" ? "Sintético" : "Dados reais"}</Badge>}
      >
        <dl className="xp-kv">
          <dt>Período</dt>
          <dd>
            {overlay.period.from} a {overlay.period.toExclusive} (exclusivo)
          </dd>
          <dt>Origem</dt>
          <dd>{overlay.source}</dd>
          <dt>Atualizado</dt>
          <dd>{new Date(overlay.refreshedAt).toLocaleString("pt-BR")}</dd>
          {node.type && (
            <>
              <dt>Tipo</dt>
              <dd>{node.type}</dd>
            </>
          )}
          {node.location && (
            <>
              <dt>Região</dt>
              <dd>{node.location}</dd>
            </>
          )}
        </dl>
      </Card>
      <div className="ds-grid">
        <Card title="Realizado">
          {overlay.actual?.map((m) => <p key={m.currency} style={{ margin: 0, fontSize: 22 }}><Money value={m.amount} currency={m.currency} /></p>) ?? <Money />}
          <Availability a={overlay.actualAvailability} />
        </Card>
        <Card title="Previsão">
          {overlay.forecast?.map((m) => <p key={m.currency} style={{ margin: 0, fontSize: 22 }}><Money value={m.amount} currency={m.currency} /></p>) ?? <Money />}
          <Availability a={overlay.forecastAvailability} />
        </Card>
        <Card title="Governança">
          {overlay.governance.missingTags.length ? (
            <p style={{ margin: 0 }}>
              <Badge tone="warning">Faltam tags</Badge> {overlay.governance.missingTags.join(", ")}
            </p>
          ) : (
            <p style={{ margin: 0 }}>
              <Badge tone="success">Tags obrigatórias presentes</Badge>
            </p>
          )}
          <details style={{ marginTop: 8 }}>
            <summary>Tags ({Object.keys(overlay.governance.tags).length})</summary>
            <dl className="xp-kv">{Object.entries(overlay.governance.tags).map(([k, v]) => [<dt key={k}>{k}</dt>, <dd key={k + "v"}>{v}</dd>])}</dl>
          </details>
          <small className="ds-muted">Obrigatórias: {overlay.governance.requiredTags.join(", ")}. Tag de custo não é tratada como centro de custo.</small>
        </Card>
      </div>
      <Card title="Orçamentos">
        {overlay.budgets.length ? (
          <div className="ds-table-wrap">
            <table className="ds-table">
              <thead>
                <tr>
                  <th>Orçamento</th>
                  <th>Escopo</th>
                  <th>Valor</th>
                  <th>Consumo informado</th>
                  <th>Período</th>
                </tr>
              </thead>
              <tbody>
                {overlay.budgets.map((b) => (
                  <tr key={b.scopeId + b.name}>
                    <td>{b.name}</td>
                    <td>
                      {kindLabel[b.scopeKind]} {b.inherited && <Badge tone="neutral">escopo acima</Badge>}
                    </td>
                    <td className="num"><Money value={b.amount.amount} currency={b.amount.currency} /></td>
                    <td className="num"><Money value={b.spent?.amount} currency={b.spent?.currency} /></td>
                    <td>{b.timeGrain} · {b.period.from} a {b.period.toExclusive}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Availability a={overlay.budgetsAvailability} />
        )}
        <p className="ds-muted" style={{ marginBottom: 0 }}>Orçamentos de escopos diferentes não são somados.</p>
      </Card>
      {overlay.warnings.map((w) => (
        <Callout key={w} tone="warning">{w}</Callout>
      ))}
      <Card title="Eventos">
        {overlay.events.length ? (
          <ul className="xp-timeline">
            {overlay.events.map((e) => (
              <li key={e.at + e.title}>
                <Badge tone={e.kind === "cost-anomaly" || e.kind === "health" ? "warning" : "neutral"}>{e.kind}</Badge>
                <div>
                  <strong>{e.title}</strong>
                  <div className="ds-muted">{new Date(e.at).toLocaleString("pt-BR")} · {e.source}</div>
                  {e.detail && <div>{e.detail}</div>}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Availability a={overlay.eventsAvailability.status === "available" ? { status: "absent", reason: "Nenhum evento no período." } : overlay.eventsAvailability} />
        )}
      </Card>
    </>
  );
}

function InvestigationPanel({ node, origin, overlay }: { node: ExplorerNode; origin: "synthetic" | "live"; overlay?: Overlay }) {
  const [list, setList] = useState<Investigation[]>();
  const [error, setError] = useState<any>();
  const [current, setCurrent] = useState<Investigation>();
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<"evidence" | "hypothesis" | "gap" | "note" | "event">("evidence");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => manageRequest<Investigation[]>("/explorer/investigations").then((l) => {
    setList(l);
    setCurrent((c) => (c ? l.find((x) => x.id === c.id) : l.find((x) => x.nodeId === node.id)));
  }, setError);
  useEffect(() => {
    load();
  }, [node.id]);
  const run = async (fn: () => Promise<Investigation>) => {
    setBusy(true);
    setError(undefined);
    try {
      setCurrent(await fn());
      setText("");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  const evidence = current?.items.filter((i) => i.kind === "evidence") || [];
  return (
    <div className="ds-stack">
      {error && <ErrorRecovery error={error} />}
      {!current && (
        <Card title="Nova investigação neste escopo">
          <label className="ds-field">
            Título
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="ex.: Pico de custo em 19/11" />
          </label>
          <div className="ds-row">
            <Button variant="primary" busy={busy} disabled={title.trim().length < 3} onClick={() => run(() => manageRequest("/explorer/investigations", "POST", { title, nodeId: node.id, nodeName: node.name, origin }))}>
              <FileSearch size={16} aria-hidden="true" /> Abrir investigação
            </Button>
          </div>
          {list && list.length > 0 && (
            <p className="ds-muted">
              Outras investigações:{" "}
              {list.map((i) => (
                <Button key={i.id} variant="ghost" onClick={() => setCurrent(i)}>
                  {i.title}
                </Button>
              ))}
            </p>
          )}
        </Card>
      )}
      {current && (
        <Card
          title={current.title}
          actions={
            <>
              <Button variant="ghost" onClick={() => { setCurrent(undefined); setTitle(""); }}>
                Nova investigação
              </Button>
              <Button variant="secondary" onClick={() => downloadRequest(`/explorer/investigations/${current.id}/export?format=md`, undefined, "investigacao.md", "GET")}>
                <Download size={15} aria-hidden="true" /> Markdown
              </Button>
              <Button variant="secondary" onClick={() => downloadRequest(`/explorer/investigations/${current.id}/export?format=json`, undefined, "investigacao.json", "GET")}>
                JSON
              </Button>
            </>
          }
        >
          <Callout tone="info">Separe o que foi observado (evento, evidência) do que é suposição (hipótese). Uma hipótese só é confirmada apontando evidências; coexistência de tag e evento não comprova causa.</Callout>
          {overlay?.events.length ? (
            <div className="ds-row">
              <span className="ds-muted">Trazer evento do painel:</span>
              {overlay.events.map((e) => (
                <Button key={e.at + e.title} variant="ghost" onClick={() => run(() => manageRequest(`/explorer/investigations/${current.id}/items`, "POST", { kind: "event", text: e.title, source: e.source, at: e.at }))}>
                  {e.title.slice(0, 40)}
                </Button>
              ))}
            </div>
          ) : null}
          <ul className="xp-timeline" style={{ margin: "12px 0" }}>
            {[...current.items].sort((a, b) => (a.at < b.at ? -1 : 1)).map((i) => (
              <li key={i.id}>
                <Badge tone={i.kind === "evidence" ? "success" : i.kind === "hypothesis" ? (i.status === "confirmed" ? "success" : "warning") : i.kind === "gap" ? "danger" : "neutral"}>
                  {{ event: "Evento", evidence: "Evidência", hypothesis: i.status === "confirmed" ? "Hipótese confirmada" : i.status === "discarded" ? "Hipótese descartada" : "Hipótese", gap: "Lacuna", note: "Nota" }[i.kind]}
                </Badge>
                <div>
                  <div>{i.text}</div>
                  <div className="ds-muted">{new Date(i.at).toLocaleString("pt-BR")}{i.source ? ` · ${i.source}` : ""}</div>
                  {i.kind === "hypothesis" && i.status === "open" && (
                    <div className="ds-row">
                      <Button variant="secondary" disabled={!evidence.length} title={evidence.length ? undefined : "Registre uma evidência primeiro"} onClick={() => run(() => manageRequest(`/explorer/investigations/${current.id}/items/${i.id}`, "POST", { status: "confirmed", evidenceIds: evidence.map((e) => e.id) }))}>
                        Confirmar com as evidências
                      </Button>
                      <Button variant="ghost" onClick={() => run(() => manageRequest(`/explorer/investigations/${current.id}/items/${i.id}`, "POST", { status: "discarded" }))}>
                        Descartar
                      </Button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <div className="ds-row" style={{ alignItems: "end" }}>
            <label className="ds-field">
              Tipo
              <select value={kind} onChange={(e) => setKind(e.target.value as any)}>
                <option value="evidence">Evidência (observado)</option>
                <option value="hypothesis">Hipótese (a verificar)</option>
                <option value="gap">Lacuna (falta dado)</option>
                <option value="event">Evento</option>
                <option value="note">Nota</option>
              </select>
            </label>
            <label className="ds-field" style={{ flex: "1 1 280px" }}>
              Descrição
              <input value={text} onChange={(e) => setText(e.target.value)} />
            </label>
            <Button variant="primary" busy={busy} disabled={!text.trim()} onClick={() => run(() => manageRequest(`/explorer/investigations/${current.id}/items`, "POST", { kind, text }))}>
              Registrar
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
