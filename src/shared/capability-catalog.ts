/**
 * Catálogo de capacidades (UX-03, UX-18): o que pode ser feito, não o que está
 * conectado. Une funcionalidades nativas e tools de integrações, diferenciando
 * "descoberta" de "autorizada" e mostrando origem, risco e estado de validação.
 * Lógica pura, usada pela UI e medida em escala (UX-15).
 */
export type Risk = "read" | "write" | "unknown";
export type Availability = "available" | "needs-login" | "discovered" | "authorized" | "blocked";
export type Validation = "none" | "in-evaluation" | "validated" | "candidate" | "exported" | "invalidated";

export type CatalogItem = {
  id: string;
  name: string;
  objective: string;
  domain: "custos" | "previsao" | "orcamento" | "compromissos" | "multicloud" | "licencas" | "governanca" | "investigacao" | "alocacao" | "integracao";
  provider: string;
  source: string; // origem visível: "Nativo (ARM)", "Integração X", ...
  integrationId?: string;
  tool?: string;
  availability: Availability;
  risk: Risk;
  validation: Validation;
  tags: string[];
  action: { label: string; page?: string; connectionId?: string; tab?: "testar" | "visao" };
  technical?: Record<string, string>;
};

export const nativeCapabilities: Omit<CatalogItem, "availability">[] = [
  { id: "native.explorer", name: "Explorar infraestrutura e finanças", objective: "Navegar subscription → resource group → recurso com orçamento, realizado e governança no contexto.", domain: "investigacao", provider: "Azure", source: "Nativo · ARM, Cost Management e Budgets", risk: "read", validation: "none", tags: ["arvore", "incidente"], action: { label: "Abrir Explorer", page: "explorer" } },
  { id: "native.allocation", name: "Simular alocação de custos", objective: "Aplicar regras declarativas, ver não alocados e comparar cenário atual × proposto.", domain: "alocacao", provider: "Local", source: "Nativo · motor determinístico local", risk: "read", validation: "none", tags: ["rateio", "centro de custo"], action: { label: "Abrir Alocação", page: "allocation" } },
  { id: "native.costs", name: "Consultar custos", objective: "Custo real ou amortizado por serviço ou recurso, no período e escopo escolhidos.", domain: "custos", provider: "Azure", source: "Nativo · Cost Management", risk: "read", validation: "none", tags: ["gasto"], action: { label: "Consultar custos", page: "costs" } },
  { id: "native.forecast", name: "Consultar previsão", objective: "Previsão de custo do escopo para o restante do período.", domain: "previsao", provider: "Azure", source: "Nativo · Cost Management Forecast", risk: "read", validation: "none", tags: ["forecast"], action: { label: "Consultar previsão", page: "forecast" } },
  { id: "native.budgets", name: "Consultar orçamentos", objective: "Orçamentos do escopo, consumo informado pela Azure e alertas.", domain: "orcamento", provider: "Azure", source: "Nativo · Consumption Budgets", risk: "read", validation: "none", tags: ["budget"], action: { label: "Consultar orçamentos", page: "budgets" } },
  { id: "native.benefits", name: "Analisar compromissos e benefícios", objective: "Reservas e savings plans: uso, cobertura e oportunidades.", domain: "compromissos", provider: "Azure", source: "Nativo · Benefit Recommendations", risk: "read", validation: "none", tags: ["reserva", "savings plan"], action: { label: "Analisar compromissos", page: "benefits" } },
  { id: "native.multicloud", name: "Comparar nuvens", objective: "Custos de AWS e Google Cloud ao lado da Azure, cada um na própria moeda.", domain: "multicloud", provider: "AWS / Google Cloud", source: "Nativo · Cost Explorer e BigQuery", risk: "read", validation: "none", tags: ["aws", "gcp"], action: { label: "Abrir multicloud", page: "multicloud" } },
  { id: "native.licenses", name: "Revisar licenças do Copilot", objective: "Assentos ociosos e atividade por organização GitHub.", domain: "licencas", provider: "GitHub", source: "Nativo · API do GitHub", risk: "read", validation: "none", tags: ["copilot", "assentos"], action: { label: "Revisar licenças", page: "copilot-seats" } },
  { id: "native.governance", name: "Homologar capacidades", objective: "Selecionar tools, testar, registrar decisão e exportar pacote candidato portável.", domain: "governanca", provider: "Local", source: "Nativo · ciclo local de homologação", risk: "read", validation: "none", tags: ["pacote", "evidencia"], action: { label: "Abrir Homologação", page: "governance" } },
];

const DOMAIN_HINTS: [RegExp, CatalogItem["domain"]][] = [
  [/forecast|previs/i, "previsao"],
  [/budget|orçament|orcament/i, "orcamento"],
  [/reserv|savings|benefit|commit/i, "compromissos"],
  [/cost|custo|price|pricing|billing|usage|consumo/i, "custos"],
  [/advisor|recommend/i, "investigacao"],
];

export function domainOf(name: string, description = ""): CatalogItem["domain"] {
  const text = `${name} ${description}`;
  return DOMAIN_HINTS.find(([re]) => re.test(text))?.[1] ?? "integracao";
}

export type CatalogInput = {
  authenticated: boolean;
  integrations: { id: string; name: string; preset?: string; approvedTools: { name: string }[] }[];
  snapshots: { connectionId: string; tools: { name: string; operation: Risk; contract: { description?: string }; contractDigest: string }[] }[];
  candidates: { connectionId: string; state: string; tools: { sourceName: string }[] }[];
  hint?: (tool: string) => { purpose?: string } | undefined;
};

const validationOf = (state?: string): Validation =>
  state === "em-avaliacao" ? "in-evaluation" : state === "validada" ? "validated" : state === "candidata" ? "candidate" : state === "exportada" ? "exported" : state === "invalidada" ? "invalidated" : "none";

export function buildCatalog(input: CatalogInput): CatalogItem[] {
  const items: CatalogItem[] = nativeCapabilities.map((n) => ({
    ...n,
    availability: n.provider === "Local" ? "available" : input.authenticated || n.provider !== "Azure" ? "available" : "needs-login",
  }));
  for (const integ of input.integrations) {
    const snap = input.snapshots.find((s) => s.connectionId === integ.id);
    const approved = new Set(integ.approvedTools.map((t) => t.name));
    const names = new Set([...(snap?.tools.map((t) => t.name) || []), ...approved]);
    for (const name of names) {
      const t = snap?.tools.find((x) => x.name === name);
      const risk: Risk = t?.operation ?? "unknown";
      const cand = input.candidates.find((c) => c.connectionId === integ.id && c.tools.some((x) => x.sourceName === name));
      const purpose = input.hint?.(name)?.purpose;
      items.push({
        id: `int.${integ.id}.${name}`,
        name: purpose || name.replace(/^[a-z]+_/, "").replace(/_/g, " "),
        objective: purpose || (t?.contract.description || "Tool anunciada pela integração.").slice(0, 240),
        domain: domainOf(name, t?.contract.description),
        provider: integ.preset || "MCP",
        source: `Integração · ${integ.name}`,
        integrationId: integ.id,
        tool: name,
        availability: risk === "write" ? "blocked" : approved.has(name) ? "authorized" : "discovered",
        risk,
        validation: validationOf(cand?.state),
        tags: [integ.name.toLowerCase()],
        action: approved.has(name)
          ? { label: "Testar", connectionId: integ.id, tab: "testar" }
          : { label: risk === "write" ? "Ver por que está bloqueada" : "Revisar e aprovar leitura", connectionId: integ.id, tab: "testar" },
        technical: { tool: name, integração: integ.name, ...(t ? { contrato: t.contractDigest.slice(0, 19) + "…" } : {}) },
      });
    }
  }
  return items;
}

export type CatalogFilter = { q?: string; domain?: string; provider?: string; risk?: Risk | ""; availability?: Availability | ""; validation?: Validation | "" };

export function filterCatalog(items: CatalogItem[], f: CatalogFilter): CatalogItem[] {
  const q = (f.q || "").trim().toLowerCase();
  const terms = q ? q.split(/\s+/) : [];
  return items.filter((i) => {
    if (f.domain && i.domain !== f.domain) return false;
    if (f.provider && i.provider !== f.provider) return false;
    if (f.risk && i.risk !== f.risk) return false;
    if (f.availability && i.availability !== f.availability) return false;
    if (f.validation && i.validation !== f.validation) return false;
    if (!terms.length) return true;
    const hay = `${i.name} ${i.objective} ${i.source} ${i.tool || ""} ${i.tags.join(" ")}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
}

/** Fixture de ESCALA sintética (UX-15): 100 integrações, 500 tools, 50 agentes. */
export function scaleFixture(integrations = 100, tools = 500, agents = 50): CatalogInput & { agents: { id: string; name: string; tools: string[] }[] } {
  const verbs = ["list", "get", "query", "describe", "forecast", "summarize"];
  const nouns = ["costs", "budgets", "reservations", "usage", "pricing", "recommendations", "quotas", "alerts"];
  const ints = Array.from({ length: integrations }, (_, i) => ({ id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, name: `mcp-sintetico-${String(i + 1).padStart(3, "0")}`, preset: ["azure", "aws", "gcp", "custom"][i % 4], approvedTools: [] as { name: string }[] }));
  const snapshots = ints.map((integ) => ({ connectionId: integ.id, tools: [] as CatalogInput["snapshots"][number]["tools"] }));
  for (let k = 0; k < tools; k++) {
    const i = k % integrations;
    const name = `${verbs[k % verbs.length]}_${nouns[(k >> 1) % nouns.length]}_${k}`;
    snapshots[i].tools.push({ name, operation: k % 17 === 0 ? "write" : k % 11 === 0 ? "unknown" : "read", contract: { description: `Tool sintética ${k}` }, contractDigest: "sha256:" + k.toString(16).padStart(64, "0") });
    if (k % 3 === 0) ints[i].approvedTools.push({ name });
  }
  return {
    authenticated: true,
    integrations: ints,
    snapshots,
    candidates: [],
    agents: Array.from({ length: agents }, (_, a) => ({ id: `agent-${a}`, name: `agente-sintetico-${a + 1}`, tools: snapshots[a % integrations].tools.map((t) => t.name).slice(0, 5) })),
  };
}
