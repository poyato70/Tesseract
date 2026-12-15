/**
 * Configurações → Design system. Catálogo de variantes em código com os componentes
 * reais (alternativa leve ao Storybook, ADR-004). Fonte dos tokens:
 * src/web/design/tokens.css e docs/design-system/tokens.json.
 */
import { useState } from "react";
import { Badge, Button, Callout, Card, EmptyState, ErrorRecovery, LoadingBlock, Money, PageHeader, Switch, Tabs, Tess, Toast, type Tone } from "../ds/index.js";
import { TesseractLoader } from "../flow/TesseractLoader.js";

const colors = [
  ["--ds-surface", "Superfície (60%)"],
  ["--ds-surface-raised", "Elevada"],
  ["--ds-surface-sunken", "Rebaixada"],
  ["--ds-text", "Texto (30%)"],
  ["--ds-text-secondary", "Texto secundário"],
  ["--ds-text-tertiary", "Texto terciário"],
  ["--ds-accent", "Ação e foco (10%)"],
  ["--ds-success", "Sucesso"],
  ["--ds-warning", "Aviso"],
  ["--ds-danger", "Erro"],
  ["--ds-running", "Em execução"],
  ["--ds-info", "Informação"],
];
const tones: Tone[] = ["neutral", "info", "success", "warning", "danger", "running", "synthetic"];

export function DesignSystem() {
  const [on, setOn] = useState(true);
  const [tab, setTab] = useState<"a" | "b" | "c">("a");
  const [toast, setToast] = useState(false);
  return (
    <div className="ds-stack">
      <PageHeader
        area="Configurações"
        title="Design system"
        description="Identidade única neumórfica clara. Hierarquia por profundidade, sempre reforçada por texto, ícone ou borda. Tokens exportáveis para Figma (Tokens Studio) e Storybook em docs/design-system."
      />
      <Card title="Cores">
        <div className="ds-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))" }}>
          {colors.map(([v, l]) => (
            <div key={v} style={{ display: "grid", gap: 6 }}>
              <div style={{ height: 52, borderRadius: 12, background: `var(${v})`, boxShadow: "var(--ds-elev-1)" }} />
              <strong style={{ fontSize: 13 }}>{l}</strong>
              <code style={{ fontSize: 12 }}>{v}</code>
            </div>
          ))}
        </div>
      </Card>
      <div className="ds-grid">
        <Card title="Elevação">
          <div className="ds-row" style={{ gap: 24 }}>
            {(["--ds-elev-1", "--ds-elev-2", "--ds-elev-3", "--ds-inset"] as const).map((e) => (
              <div key={e} style={{ width: 88, height: 64, borderRadius: 16, background: "var(--ds-surface)", boxShadow: `var(${e})`, display: "grid", placeItems: "center", fontSize: 11 }}>
                {e.replace("--ds-", "")}
              </div>
            ))}
          </div>
        </Card>
        <Card title="Botões">
          <div className="ds-row">
            <Button variant="primary">Primário</Button>
            <Button variant="secondary">Secundário</Button>
            <Button variant="ghost">Fantasma</Button>
            <Button variant="danger">Perigoso</Button>
            <Button variant="primary" busy>
              Executando…
            </Button>
            <Button variant="secondary" disabled>
              Desabilitado
            </Button>
          </div>
        </Card>
        <Card title="Estados (badges)">
          <div className="ds-row">
            {tones.map((t) => (
              <Badge key={t} tone={t}>{t}</Badge>
            ))}
          </div>
        </Card>
        <Card title="Controles">
          <Switch checked={on} onChange={setOn} label={on ? "Ligado" : "Desligado"} />
          <Switch checked={false} onChange={() => {}} label="Desabilitado" disabled />
          <div style={{ marginTop: 12 }}>
            <Tabs label="Exemplo" value={tab} onChange={setTab} items={[{ id: "a", label: "Primeira" }, { id: "b", label: "Segunda" }, { id: "c", label: "Terceira" }]} />
          </div>
          <label className="ds-field" style={{ marginTop: 12 }}>
            Campo
            <input placeholder="Foco sempre visível" />
            <small>Altura mínima de 40 px; área de toque de 44 px.</small>
          </label>
        </Card>
      </div>
      <Card title="Mensagens">
        <div className="ds-stack">
          {(["info", "success", "warning", "danger", "synthetic"] as Tone[]).map((t) => (
            <Callout key={t} tone={t} title={`Callout ${t}`}>Texto explicativo com ícone e cor semântica; a cor nunca é o único sinal.</Callout>
          ))}
          <ErrorRecovery error={{ status: 429, message: "Azure limitou as consultas (HTTP 429). Aguarde 5 segundo(s)." }} onRetry={() => {}} />
          <Button variant="secondary" onClick={() => setToast(true)}>Mostrar toast</Button>
        </div>
      </Card>
      <div className="ds-grid">
        <Card title="Carregamento">
          <div className="ds-row" style={{ gap: 24 }}>
            <TesseractLoader size={18} />
            <TesseractLoader size={40} />
            <TesseractLoader size={64} />
          </div>
          <LoadingBlock label="Consultando… (estado de área, não bloqueia o resto)" />
        </Card>
        <Card title="Tess">
          <div className="ds-row" style={{ gap: 24 }}>
            <Tess size={48} label="Tess parada" />
            <Tess size={96} mode="cycle" label="Tess em espera" />
          </div>
          <p className="ds-muted">Balão → ampulheta (espera) → cubo → balão. Com movimento reduzido, fica parada.</p>
        </Card>
        <Card title="Vazio e valores">
          <EmptyState title="Nada aqui ainda.">Estado vazio sempre diz o que fazer em seguida.</EmptyState>
          <p>
            <Money value="1234.5" currency="BRL" /> · <Money />
          </p>
        </Card>
      </div>
      {toast && <Toast tone="success" message="Pacote exportado." onClose={() => setToast(false)} />}
    </div>
  );
}
