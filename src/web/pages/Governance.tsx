/**
 * Engenharia → Homologação (SPEC-GOV). Descobrir → selecionar → testar → avaliar →
 * exportar candidato. Estado derivado dos dados; candidato não é aprovação
 * corporativa e não ativa produção.
 */
import { useEffect, useMemo, useState } from "react";
import { FlaskConical, PackageCheck, PauseCircle, Plus, Trash2 } from "lucide-react";
import { toolHint } from "../../shared/tool-hints.js";
import { downloadRequest, manageRequest } from "../api.js";
import { Badge, Button, Callout, Card, EmptyState, ErrorRecovery, LoadingBlock, PageHeader, type Tone } from "../ds/index.js";

type Snapshot = { connectionId: string; connectionName: string; observedAt: string; tools: { name: string; operation: "read" | "write" | "unknown"; contractDigest: string; contract: { description?: string; inputSchema: any } }[] };
type Candidate = { id: string; connectionId: string; integrationId: string; title: string; state: string; reasons: string[]; tools: { sourceName: string; exposedName: string; operation: string; contractDigest: string }[]; evidence: any[]; decision?: any; suspended?: any; exportedAt?: string; exportedDigest?: string; updatedAt: string };

const stateTone: Record<string, [string, Tone]> = {
  "em-avaliacao": ["Em avaliação", "info"],
  validada: ["Validada por evidência", "info"],
  candidata: ["Candidata local", "success"],
  exportada: ["Exportada", "success"],
  rejeitada: ["Rejeitada localmente", "neutral"],
  suspensa: ["Suspensa", "warning"],
  invalidada: ["Invalidada", "danger"],
};
const opTone: Record<string, [string, Tone]> = { read: ["Leitura", "info"], write: ["Escrita (bloqueada)", "danger"], unknown: ["Desconhecida (bloqueada)", "warning"] };
const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "integracao";

export function Governance({ onOpenIntegration, intent }: { onOpenIntegration: (id: string, tab: "testar" | "visao") => void; /** Vindo do Mapa/Discovery Board: abre a criação ou o candidato. */ intent?: { connectionId?: string; candidateId?: string } }) {
  const [data, setData] = useState<{ snapshots: Snapshot[]; candidates: Candidate[] }>();
  const [error, setError] = useState<any>();
  const [selected, setSelected] = useState<string>();
  const [creating, setCreating] = useState<Snapshot>();
  const load = () => manageRequest("/governance").then(setData, setError);
  useEffect(() => {
    load();
  }, []);
  // Intenção vinda do Mapa ou do Board: aplicada uma vez, quando os dados chegam.
  const [intentApplied, setIntentApplied] = useState(false);
  useEffect(() => {
    if (!data || intentApplied || !intent) return;
    setIntentApplied(true);
    if (intent.candidateId && data.candidates.some((c) => c.id === intent.candidateId)) setSelected(intent.candidateId);
    else if (intent.connectionId) {
      const snap = data.snapshots.find((s) => s.connectionId === intent.connectionId);
      if (snap) setCreating(snap);
    }
  }, [data, intent, intentApplied]);
  const replace = (c: Candidate) => setData((d) => d && { ...d, candidates: d.candidates.some((x) => x.id === c.id) ? d.candidates.map((x) => (x.id === c.id ? c : x)) : [...d.candidates, c] });
  const current = data?.candidates.find((c) => c.id === selected);

  return (
    <div className="ds-stack">
      <PageHeader
        area="Governança"
        title="Homologação de capacidades"
        description="Escolha tools descobertas, registre testes e a sua avaliação, e exporte um pacote candidato portável. O pacote vai para o repositório do MCP FinOps por revisão humana; ele não é aprovação corporativa e não ativa nada."
      />
      <ol className="next-actions" aria-label="Etapas">
        {["Descobrir (listar tools)", "Selecionar leituras", "Testar e registrar evidência", "Avaliar localmente", "Exportar candidato"].map((s, i) => (
          <li key={s} className="next-action" style={{ cursor: "default" }}>
            <small>Etapa {i + 1}</small>
            <strong>{s}</strong>
          </li>
        ))}
      </ol>
      {error && <ErrorRecovery error={error} onRetry={load} />}
      {!data && !error && <LoadingBlock label="Carregando descobertas e candidatos…" />}
      {data && (
        <div className="ds-split">
          <div className="ds-stack">
            <Card title="Integrações descobertas">
              {data.snapshots.length === 0 ? (
                <EmptyState title="Nenhuma descoberta registrada.">Abra uma integração e use “Conectar e listar tools”. A listagem registra o que foi anunciado, sem executar nada.</EmptyState>
              ) : (
                <ul className="xp-tree">
                  {data.snapshots.map((s) => (
                    <li key={s.connectionId} style={{ marginBottom: 8 }}>
                      <strong>{s.connectionName}</strong>
                      <div className="ds-muted">
                        {s.tools.length} tools · {s.tools.filter((t) => t.operation === "read").length} de leitura · vistas em {new Date(s.observedAt).toLocaleString("pt-BR")}
                      </div>
                      <div className="ds-row">
                        <Button variant="secondary" onClick={() => setCreating(s)}>
                          <Plus size={15} aria-hidden="true" /> Novo candidato
                        </Button>
                        <Button variant="ghost" onClick={() => onOpenIntegration(s.connectionId, "testar")}>
                          Abrir integração
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Candidatos">
              {data.candidates.length === 0 ? (
                <p className="ds-muted" style={{ margin: 0 }}>Nenhum candidato ainda.</p>
              ) : (
                <ul className="xp-tree">
                  {data.candidates.map((c) => {
                    const [l, t] = stateTone[c.state] || [c.state, "neutral"];
                    return (
                      <li key={c.id}>
                        <button type="button" className="xp-node" aria-current={(selected === c.id) ? "true" : undefined} onClick={() => { setSelected(c.id); setCreating(undefined); }}>
                          {c.title}
                          <small><Badge tone={t}>{l}</Badge></small>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
          <div className="ds-stack">
            {creating && <CreateCandidate snapshot={creating} onCancel={() => setCreating(undefined)} onCreated={(c) => { replace(c); setSelected(c.id); setCreating(undefined); }} />}
            {!creating && current && <CandidateDetail c={current} snapshot={data.snapshots.find((s) => s.connectionId === current.connectionId)} onChange={replace} onRemoved={() => { setData((d) => d && { ...d, candidates: d.candidates.filter((x) => x.id !== current.id) }); setSelected(undefined); }} onOpenIntegration={onOpenIntegration} />}
            {!creating && !current && <EmptyState title="Escolha um candidato ou crie um a partir de uma descoberta.">Cada candidato mostra o que falta para chegar à exportação.</EmptyState>}
          </div>
        </div>
      )}
    </div>
  );
}

function CreateCandidate({ snapshot, onCancel, onCreated }: { snapshot: Snapshot; onCancel: () => void; onCreated: (c: Candidate) => void }) {
  const [title, setTitle] = useState(snapshot.connectionName);
  const [integrationId, setIntegrationId] = useState(`finops.${slug(snapshot.connectionName)}`);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [error, setError] = useState<any>();
  const [busy, setBusy] = useState(false);
  const exposedOk = (n: string) => /^[a-z][a-z0-9_]{2,63}$/.test(n);
  const dup = useMemo(() => new Set(Object.values(picked).filter((v, i, a) => a.indexOf(v) !== i)), [picked]);
  return (
    <Card title={`Novo candidato · ${snapshot.connectionName}`}>
      <div className="ds-grid">
        <label className="ds-field">
          Título
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="ds-field">
          Id da integração (namespaced)
          <input value={integrationId} onChange={(e) => setIntegrationId(e.target.value)} />
          <small>Ex.: finops.azure-advisor. Minúsculas, ponto separando o namespace.</small>
        </label>
      </div>
      <h4>Tools anunciadas</h4>
      <div className="ds-table-wrap">
        <table className="ds-table">
          <thead>
            <tr>
              <th>Selecionar</th>
              <th>Tool de origem</th>
              <th>Operação</th>
              <th>Nome exposto</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.tools.map((t) => {
              const [l, tone] = opTone[t.operation];
              const on = t.name in picked;
              return (
                <tr key={t.name}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Selecionar ${t.name}`}
                      disabled={t.operation !== "read"}
                      checked={on}
                      onChange={(e) =>
                        setPicked((p) => {
                          const c = { ...p };
                          if (e.target.checked) c[t.name] = `finops_${t.name.replace(/[^a-z0-9_]/gi, "_").toLowerCase()}`.slice(0, 64);
                          else delete c[t.name];
                          return c;
                        })
                      }
                    />
                  </td>
                  <td>
                    <code>{t.name}</code>
                    <div className="ds-muted">{toolHint(t.name)?.purpose || (t.contract.description || "").slice(0, 120)}</div>
                  </td>
                  <td><Badge tone={tone}>{l}</Badge></td>
                  <td>
                    {on && (
                      <input
                        aria-label={`Nome exposto de ${t.name}`}
                        value={picked[t.name]}
                        aria-invalid={!exposedOk(picked[t.name]) || dup.has(picked[t.name])}
                        onChange={(e) => setPicked((p) => ({ ...p, [t.name]: e.target.value }))}
                      />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="ds-muted">Escrita e operação desconhecida não podem ser selecionadas. A anotação readOnlyHint é indicação do servidor, não autorização.</p>
      {error && <ErrorRecovery error={error} />}
      <div className="ds-row">
        <Button
          variant="primary"
          busy={busy}
          disabled={!Object.keys(picked).length || Object.values(picked).some((v) => !exposedOk(v)) || dup.size > 0}
          onClick={async () => {
            setBusy(true);
            setError(undefined);
            try {
              onCreated(await manageRequest("/governance/candidates", "POST", { connectionId: snapshot.connectionId, integrationId, title, tools: Object.entries(picked).map(([sourceName, exposedName]) => ({ sourceName, exposedName, ...(toolHint(sourceName)?.purpose ? { purpose: toolHint(sourceName)!.purpose } : {}) })) }));
            } catch (e) {
              setError(e);
            } finally {
              setBusy(false);
            }
          }}
        >
          Criar candidato
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </Card>
  );
}

function CandidateDetail({ c, snapshot, onChange, onRemoved, onOpenIntegration }: { c: Candidate; snapshot?: Snapshot; onChange: (c: Candidate) => void; onRemoved: () => void; onOpenIntegration: (id: string, tab: "testar" | "visao") => void }) {
  const [args, setArgs] = useState<Record<string, string>>({});
  const [env, setEnv] = useState<"engineering" | "real-authorized">("engineering");
  const [authRef, setAuthRef] = useState("");
  const [by, setBy] = useState("");
  const [rationale, setRationale] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<any>();
  const [notice, setNotice] = useState("");
  const [l, tone] = stateTone[c.state] || [c.state, "neutral"];
  const act = async (what: string, fn: () => Promise<any>) => {
    setBusy(what);
    setError(undefined);
    setNotice("");
    try {
      const r = await fn();
      if (r && r.id) onChange(r);
    } catch (e) {
      setError(e);
    } finally {
      setBusy("");
    }
  };
  return (
    <Card title={c.title} actions={<Badge tone={tone}>{l}</Badge>}>
      <dl className="xp-kv">
        <dt>Id</dt>
        <dd><code>{c.integrationId}</code></dd>
        <dt>Atualizado</dt>
        <dd>{new Date(c.updatedAt).toLocaleString("pt-BR")}</dd>
        {c.exportedDigest && (
          <>
            <dt>Último pacote</dt>
            <dd className="ds-mono">{c.exportedDigest}</dd>
          </>
        )}
      </dl>
      {c.reasons.length > 0 && (
        <Callout tone={c.state === "invalidada" ? "danger" : "info"} title="O que falta">
          <ul style={{ margin: 0 }}>{c.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        </Callout>
      )}
      <h4>Tools e testes</h4>
      <Callout tone="neutral">
        O teste usa o mesmo gate das chamadas da integração: a tool precisa estar com leitura aprovada nela. O resultado vira evidência sanitizada (forma e contagem, nunca os valores).
      </Callout>
      <div className="ds-row" style={{ alignItems: "end" }}>
        <label className="ds-field">
          Ambiente do teste
          <select value={env} onChange={(e) => setEnv(e.target.value as any)}>
            <option value="engineering">Engenharia</option>
            <option value="real-authorized">Real, com autorização</option>
          </select>
        </label>
        {env === "real-authorized" && (
          <label className="ds-field">
            Referência da autorização
            <input value={authRef} onChange={(e) => setAuthRef(e.target.value)} placeholder="ex.: chamado 123" />
          </label>
        )}
      </div>
      {c.tools.map((t) => {
        const ev = c.evidence.filter((e) => e.sourceName === t.sourceName);
        const last = ev[ev.length - 1];
        const schema = snapshot?.tools.find((x) => x.name === t.sourceName)?.contract.inputSchema;
        const required: string[] = schema?.required || [];
        return (
          <div key={t.sourceName} className="cap-item" style={{ marginBottom: 12 }}>
            <h4>
              <code>{t.exposedName}</code> ← <span className="ds-muted">{t.sourceName}</span>
            </h4>
            {last ? (
              <p>
                <Badge tone={last.result === "pass" ? "success" : "danger"}>{last.result === "pass" ? "Último teste aprovado" : `Último teste: ${last.result}`}</Badge>{" "}
                <Badge tone={last.environment === "synthetic" ? "synthetic" : "neutral"}>{last.environment}</Badge> {new Date(last.observedAt).toLocaleString("pt-BR")}
                {last.summary?.recordCount !== undefined && ` · ${last.summary.recordCount} registro(s)`}
              </p>
            ) : (
              <p className="ds-muted">Sem teste registrado.</p>
            )}
            <label className="ds-field">
              Argumentos (JSON){required.length ? ` — obrigatórios: ${required.join(", ")}` : ""}
              <textarea rows={3} value={args[t.sourceName] ?? "{}"} onChange={(e) => setArgs((a) => ({ ...a, [t.sourceName]: e.target.value }))} spellCheck={false} />
            </label>
            <div className="ds-row">
              <Button
                variant="secondary"
                busy={busy === t.sourceName}
                disabled={c.state === "invalidada" || (env === "real-authorized" && !authRef.trim())}
                onClick={() =>
                  act(t.sourceName, async () => {
                    let parsed: any;
                    try {
                      parsed = JSON.parse(args[t.sourceName] ?? "{}");
                    } catch {
                      throw { message: "Argumentos: JSON inválido.", status: 400, code: "invalid_request" };
                    }
                    return manageRequest(`/governance/candidates/${c.id}/test`, "POST", { sourceName: t.sourceName, arguments: parsed, environment: env, ...(env === "real-authorized" ? { authorizationRef: authRef } : {}) });
                  })
                }
              >
                <FlaskConical size={15} aria-hidden="true" /> Executar teste de leitura
              </Button>
              <Button variant="ghost" onClick={() => onOpenIntegration(c.connectionId, "testar")}>
                Revisar aprovação na integração
              </Button>
            </div>
          </div>
        );
      })}
      {error && <ErrorRecovery error={error} onAction={(k) => k === "tool-not-approved" && onOpenIntegration(c.connectionId, "testar")} />}
      <h4>Avaliação humana local</h4>
      {c.decision && (
        <Callout tone={c.decision.kind === "accepted-locally" ? "success" : "neutral"}>
          {c.decision.kind === "accepted-locally" ? "Aceito localmente" : "Rejeitado localmente"} por {c.decision.by} em {new Date(c.decision.at).toLocaleString("pt-BR")}: {c.decision.rationale}
        </Callout>
      )}
      <div className="ds-row" style={{ alignItems: "end" }}>
        <label className="ds-field">
          Responsável
          <input value={by} onChange={(e) => setBy(e.target.value)} />
        </label>
        <label className="ds-field" style={{ flex: "1 1 260px" }}>
          Justificativa
          <input value={rationale} onChange={(e) => setRationale(e.target.value)} />
        </label>
        <Button variant="primary" busy={busy === "accept"} disabled={!by.trim() || rationale.trim().length < 5 || !["validada", "candidata", "exportada"].includes(c.state)} onClick={() => act("accept", () => manageRequest(`/governance/candidates/${c.id}/decision`, "POST", { kind: "accepted-locally", by, rationale }))}>
          Aceitar localmente
        </Button>
        <Button variant="danger" busy={busy === "reject"} disabled={!by.trim() || rationale.trim().length < 5} onClick={() => act("reject", () => manageRequest(`/governance/candidates/${c.id}/decision`, "POST", { kind: "rejected-locally", by, rationale }))}>
          Rejeitar
        </Button>
      </div>
      <h4>Exportação</h4>
      <p className="ds-muted">O ZIP contém manifesto, contratos com o inputSchema original, política, evidências sanitizadas e README de consumo. Valide fora do Tesseract com <code>npm run capability -- validate pacote.zip</code>.</p>
      {notice && <Callout tone="success">{notice}</Callout>}
      <div className="ds-row">
        <Button variant="primary" busy={busy === "export"} disabled={!["candidata", "exportada"].includes(c.state)} onClick={() => act("export", async () => {
          const name = await downloadRequest(`/governance/candidates/${c.id}/export`, {}, `${c.integrationId}.zip`);
          setNotice(`Pacote ${name} gerado. Ele é um candidato; a promoção segue o runbook de esteira manual.`);
          const fresh = await manageRequest("/governance");
          return fresh.candidates.find((x: Candidate) => x.id === c.id);
        })}>
          <PackageCheck size={16} aria-hidden="true" /> Exportar pacote (.zip)
        </Button>
        <Button variant="secondary" busy={busy === "suspend"} onClick={() => act("suspend", () => manageRequest(`/governance/candidates/${c.id}/suspend`, "POST", c.suspended ? {} : { reason: "Suspenso localmente para revisão." }))}>
          <PauseCircle size={15} aria-hidden="true" /> {c.suspended ? "Retomar" : "Suspender"}
        </Button>
        <Button variant="danger" onClick={() => act("remove", async () => { await manageRequest(`/governance/candidates/${c.id}`, "DELETE"); onRemoved(); })}>
          <Trash2 size={15} aria-hidden="true" /> Excluir candidato
        </Button>
      </div>
    </Card>
  );
}
