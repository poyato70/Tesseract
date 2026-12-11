/**
 * Investigação → Alocação de custos (SPEC-ALLOC). Simulação local, explicável e
 * reproduzível. Nada aqui altera tags, orçamentos, rateio oficial ou qualquer fonte.
 */
import { useState } from "react";
import { Download, Play, Scale, Upload } from "lucide-react";
import { downloadRequest, manageRequest } from "../api.js";
import { Badge, Button, Callout, Card, EmptyState, ErrorRecovery, Money, PageHeader, Tabs } from "../ds/index.js";

const UNALLOCATED = "__nao_alocado__";

export function Allocation() {
  const [dataset, setDataset] = useState<any>();
  const [datasetLabel, setDatasetLabel] = useState("");
  const [current, setCurrent] = useState("");
  const [proposed, setProposed] = useState("");
  const [result, setResult] = useState<any>();
  const [compare, setCompare] = useState<any>();
  const [error, setError] = useState<any>();
  const [busy, setBusy] = useState("");
  const [view, setView] = useState<"resultado" | "comparacao">("resultado");
  const [decision, setDecision] = useState<any>();
  const [by, setBy] = useState("");
  const [rationale, setRationale] = useState("");

  const parseJson = (s: string, label: string) => {
    try {
      return JSON.parse(s);
    } catch {
      throw { message: `${label}: JSON inválido.`, status: 400, code: "invalid_request" };
    }
  };
  const run = async (what: string, fn: () => Promise<void>) => {
    setBusy(what);
    setError(undefined);
    try {
      await fn();
    } catch (e) {
      setError(e);
    } finally {
      setBusy("");
    }
  };
  const loadCsv = (csv: string, label: string) =>
    run("csv", async () => {
      setDataset(await manageRequest("/allocation/parse-csv", "POST", { csv }));
      setDatasetLabel(label);
      setResult(undefined);
      setCompare(undefined);
      setDecision(undefined);
    });

  return (
    <div className="ds-stack">
      <PageHeader
        area="Capabilities · Cost Allocation Advisor"
        title="Alocação de custos"
        description="Aplique regras declarativas a um conjunto de despesas, veja o que fica sem alocação e compare o cenário atual com uma proposta. Cálculo determinístico, sem IA; simulação não escreve em nenhuma fonte."
      />
      <Callout tone="warning" title="Não é rateio oficial">As regras daqui são locais e marcadas como não oficiais. Destinos nunca são inventados: o que não casa com uma regra fica explicitamente não alocado.</Callout>
      {error && <ErrorRecovery error={error} />}
      <div className="ds-grid">
        <Card title="1 · Despesas">
          <p className="ds-muted" style={{ marginTop: 0 }}>CSV com colunas id, period (AAAA-MM), currency, amount e dimensões livres. Com separador ";", vírgula decimal é aceita.</p>
          <div className="ds-row">
            <Button
              variant="secondary"
              busy={busy === "example"}
              onClick={() =>
                run("example", async () => {
                  const ex = await manageRequest("/allocation/example");
                  setCurrent(JSON.stringify(ex.current, null, 2));
                  setProposed(JSON.stringify(ex.proposed, null, 2));
                  setDataset({ ...(await manageRequest("/allocation/parse-csv", "POST", { csv: ex.csv })), origin: "synthetic" });
                  setDatasetLabel(ex.label);
                  setResult(undefined);
                  setCompare(undefined);
                  setDecision(undefined);
                })
              }
            >
              Usar exemplo sintético
            </Button>
            <label className="ds-btn ds-btn--secondary" style={{ cursor: "pointer", display: "inline-flex", flexDirection: "row", alignItems: "center", gap: 8, width: "fit-content" }}>
              <Upload size={15} aria-hidden="true" /> Importar CSV
              <input
                type="file"
                accept=".csv,text/csv"
                style={{ position: "absolute", opacity: 0, width: 1, height: 1 }}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) loadCsv(await f.text(), f.name);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          {dataset && (
            <p style={{ marginBottom: 0 }}>
              <Badge tone={dataset.origin === "synthetic" || datasetLabel === "Exemplo sintético" ? "synthetic" : "info"}>{datasetLabel}</Badge> {dataset.rows.length} linhas carregadas
            </p>
          )}
        </Card>
        <Card title="2 · Regras atuais">
          <label className="ds-field">
            Conjunto de regras (JSON)
            <textarea value={current} onChange={(e) => setCurrent(e.target.value)} spellCheck={false} rows={10} />
            <small>Tipos: direct, mapping, weights (somam 1), driver. Sem fórmulas nem scripts.</small>
          </label>
        </Card>
        <Card title="3 · Regras propostas (opcional)">
          <label className="ds-field">
            Conjunto de regras (JSON)
            <textarea value={proposed} onChange={(e) => setProposed(e.target.value)} spellCheck={false} rows={10} />
          </label>
        </Card>
      </div>
      <div className="ds-row">
        <Button
          variant="primary"
          disabled={!dataset || !current.trim()}
          busy={busy === "run"}
          onClick={() =>
            run("run", async () => {
              setResult(await manageRequest("/allocation/run", "POST", { dataset, rules: parseJson(current, "Regras atuais") }));
              setView("resultado");
            })
          }
        >
          <Play size={16} aria-hidden="true" /> Calcular alocação
        </Button>
        <Button
          variant="secondary"
          disabled={!dataset || !proposed.trim()}
          busy={busy === "compare"}
          onClick={() =>
            run("compare", async () => {
              const c = await manageRequest("/allocation/compare", "POST", { dataset, current: parseJson(current, "Regras atuais"), proposed: parseJson(proposed, "Regras propostas") });
              setCompare(c);
              setResult(c.current);
              setView("comparacao");
            })
          }
        >
          <Scale size={16} aria-hidden="true" /> Comparar atual × proposto
        </Button>
        <Button
          variant="ghost"
          disabled={!result}
          onClick={() =>
            run("export", async () => {
              await downloadRequest("/allocation/export", { dataset, current: parseJson(current, "Regras atuais"), ...(compare ? { proposed: parseJson(proposed, "Regras propostas") } : {}), ...(decision ? { decisionId: decision.id } : {}) }, "alocacao.json");
            })
          }
        >
          <Download size={16} aria-hidden="true" /> Exportar artefato (JSON)
        </Button>
      </div>
      {!dataset && <EmptyState title="Carregue despesas para começar.">Use o exemplo sintético para conhecer o fluxo, ou importe um CSV local. Os dados ficam na sua máquina.</EmptyState>}
      {result && (
        <>
          <Tabs label="Resultado" value={view} onChange={setView} items={[{ id: "resultado", label: "Resultado" }, ...(compare ? [{ id: "comparacao" as const, label: "Comparação" }] : [])]} />
          {view === "resultado" && <ResultView r={result} />}
          {view === "comparacao" && compare && (
            <Card title="Atual × proposto">
              {compare.diff.length ? (
                <div className="ds-table-wrap">
                  <table className="ds-table">
                    <thead>
                      <tr>
                        <th>Período</th>
                        <th>Moeda</th>
                        <th>Destino</th>
                        <th>Atual</th>
                        <th>Proposto</th>
                        <th>Diferença</th>
                      </tr>
                    </thead>
                    <tbody>
                      {compare.diff.map((d: any) => (
                        <tr key={d.period + d.currency + d.target}>
                          <td>{d.period}</td>
                          <td>{d.currency}</td>
                          <td>{d.target === UNALLOCATED ? "Não alocado" : d.target}</td>
                          <td className="num">{d.current}</td>
                          <td className="num">{d.proposed}</td>
                          <td className="num">{d.delta}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p>Os dois conjuntos de regras produzem a mesma alocação.</p>
              )}
              {compare.uncertainty.length > 0 && (
                <Callout tone="warning" title="Incertezas e campos faltantes">
                  <ul style={{ margin: 0 }}>{compare.uncertainty.slice(0, 10).map((u: string) => <li key={u}>{u}</li>)}</ul>
                </Callout>
              )}
              <div className="ds-row" style={{ alignItems: "end", marginTop: 12 }}>
                <label className="ds-field">
                  Responsável
                  <input value={by} onChange={(e) => setBy(e.target.value)} />
                </label>
                <label className="ds-field" style={{ flex: "1 1 300px" }}>
                  Justificativa
                  <input value={rationale} onChange={(e) => setRationale(e.target.value)} />
                </label>
                {(["accept", "reject"] as const).map((k) => (
                  <Button
                    key={k}
                    variant={k === "accept" ? "primary" : "danger"}
                    disabled={!by.trim() || rationale.trim().length < 5}
                    onClick={() =>
                      run("decision", async () =>
                        setDecision(
                          await manageRequest("/allocation/decisions", "POST", {
                            by,
                            kind: k,
                            rationale,
                            datasetDigest: compare.current.datasetDigest,
                            currentRuleSet: `${compare.current.ruleSet.id}@${compare.current.ruleSet.version}`,
                            proposedRuleSet: `${compare.proposed.ruleSet.id}@${compare.proposed.ruleSet.version}`,
                          }),
                        ),
                      )
                    }
                  >
                    {k === "accept" ? "Aceitar recomendação (local)" : "Rejeitar"}
                  </Button>
                ))}
              </div>
              {decision && (
                <Callout tone={decision.kind === "accept" ? "success" : "neutral"}>
                  Decisão local registrada em {new Date(decision.at).toLocaleString("pt-BR")} por {decision.by}. Ela não altera nenhuma fonte; entra no artefato exportado.
                </Callout>
              )}
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function ResultView({ r }: { r: any }) {
  const targets = r.byTarget as { target: string; currency: string; period: string; amount: string }[];
  return (
    <>
      <div className="ds-grid">
        {r.totals.map((t: any) => (
          <Card key={t.period + t.currency} title={`${t.period} · ${t.currency}`}>
            <dl className="xp-kv">
              <dt>Entrada</dt>
              <dd><Money value={t.input} currency={t.currency} /></dd>
              <dt>Alocado</dt>
              <dd><Money value={t.allocated} currency={t.currency} /></dd>
              <dt>Não alocado</dt>
              <dd><Money value={t.unallocated} currency={t.currency} /></dd>
              {t.roundingResidual !== "0" && (
                <>
                  <dt>Resíduo de arredondamento</dt>
                  <dd>{t.roundingResidual}</dd>
                </>
              )}
            </dl>
            <p style={{ marginBottom: 0 }}>{t.conserved ? <Badge tone="success">Conservado</Badge> : <Badge tone="danger">Não conservado</Badge>}</p>
          </Card>
        ))}
      </div>
      {r.conflicts.length > 0 && (
        <Callout tone="warning" title={`${r.conflicts.length} conflito(s) de regra`}>
          {r.conflicts.slice(0, 5).map((c: any) => <div key={c.rowId}>{c.rowId}: {c.resolution}</div>)}
        </Callout>
      )}
      <Card title="Por destino">
        <div className="ds-table-wrap">
          <table className="ds-table">
            <thead>
              <tr>
                <th>Período</th>
                <th>Moeda</th>
                <th>Destino</th>
                <th>Valor</th>
              </tr>
            </thead>
            <tbody>
              {targets.map((t) => (
                <tr key={t.period + t.currency + t.target}>
                  <td>{t.period}</td>
                  <td>{t.currency}</td>
                  <td>{t.target === UNALLOCATED ? <Badge tone="warning">Não alocado</Badge> : t.target}</td>
                  <td className="num">{t.amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {r.unallocatedReasons.length > 0 && (
        <Card title="Por que ficou sem alocação">
          <ul style={{ margin: 0 }}>{r.unallocatedReasons.slice(0, 50).map((u: any) => <li key={u.rowId}><code>{u.rowId}</code> — {u.reason}</li>)}</ul>
          {r.suggestions.length > 0 && (
            <>
              <h4>Regras candidatas</h4>
              <ul style={{ margin: 0 }}>{r.suggestions.slice(0, 10).map((s: any) => <li key={s.dimension + s.value}>{s.note} ({s.rows} linha(s))</li>)}</ul>
            </>
          )}
        </Card>
      )}
      <details>
        <summary>Explicação linha a linha ({r.allocations.length})</summary>
        <div className="ds-table-wrap">
          <table className="ds-table">
            <thead>
              <tr>
                <th>Linha</th>
                <th>Destino</th>
                <th>Valor</th>
                <th>Regra e motivo</th>
              </tr>
            </thead>
            <tbody>
              {r.allocations.slice(0, 500).map((a: any, i: number) => (
                <tr key={i}>
                  <td>{a.rowId}</td>
                  <td>{a.target === UNALLOCATED ? "Não alocado" : a.target}</td>
                  <td className="num">{a.amount} {a.currency}</td>
                  <td>{a.explanation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="ds-muted">Regras {r.ruleSet.id}@{r.ruleSet.version} (não oficiais) · dados {r.datasetDigest.slice(0, 19)}… · reproduzível com `npm run allocation -- run`.</p>
    </>
  );
}
