/** Configurações → Assistência de IA (ADR-006). Estado da fronteira, sem simular disponibilidade. */
import { useEffect, useState } from "react";
import { manageRequest } from "../api.js";
import { Badge, Callout, Card, ErrorRecovery, LoadingBlock, PageHeader, Tess } from "../ds/index.js";

export function AiSettings({ onOpenChat }: { onOpenChat: () => void }) {
  const [s, setS] = useState<any>();
  const [error, setError] = useState<any>();
  useEffect(() => {
    manageRequest("/ai/status").then(setS, setError);
  }, []);
  const state = s?.state;
  return (
    <div className="ds-stack">
      <PageHeader area="Configurações" title="Assistência de IA" description="A IA é opcional. Integrações, testes, homologação, Explorer e alocação funcionam sem ela." />
      {error && <ErrorRecovery error={error} />}
      {!s && !error && <LoadingBlock label="Lendo a configuração…" />}
      {s && (
        <>
          <Card title="Rota corporativa" actions={<Tess size={40} label="Tess" />}>
            {state.kind === "unavailable" && (
              <p>
                <Badge tone="neutral">Indisponível</Badge> {state.reason}
              </p>
            )}
            {state.kind === "pending-configuration" && (
              <>
                <p>
                  <Badge tone="warning">Configuração pendente</Badge> Rota declarada: {state.route === "hosted-agent" ? "agente hospedado na plataforma corporativa" : "agente customizado com inferência corporativa"}.
                </p>
                <p className="ds-muted">Falta confirmar:</p>
                <ul>{state.missing.map((m: string) => <li key={m}>{m}</li>)}</ul>
              </>
            )}
            {state.kind === "configured" && (
              <p>
                <Badge tone="success">Configurada</Badge> {state.label}
              </p>
            )}
            <p className="ds-muted" style={{ marginBottom: 0 }}>
              As rotas possíveis são condicionais e não sequenciais: (a) agente hospedado consumido por interface de agente autorizada; (b) agente customizado consumindo inferência corporativa pela rota aprovada. Nenhum endpoint interno é presumido.
            </p>
          </Card>
          <Card title="Requisitos para habilitar">
            <ul style={{ margin: 0 }}>{s.requirements.map((r: string) => <li key={r}>{r}</li>)}</ul>
          </Card>
          <Card title="Garantias">
            <ul style={{ margin: 0 }}>{s.guarantees.map((g: string) => <li key={g}>{g}</li>)}</ul>
          </Card>
          <Callout tone="info" title="Assistente pessoal (opcional)">
            {s.personalAssistant}{" "}
            <button type="button" className="ds-btn ds-btn--ghost" onClick={onOpenChat}>
              Abrir assistente
            </button>
          </Callout>
        </>
      )}
    </div>
  );
}
