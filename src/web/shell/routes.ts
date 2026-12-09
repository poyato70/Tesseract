/**
 * Mapa único de rotas do Tesseract (evolução 2.2, UX-08).
 *
 * A navegação é organizada por intenção, em cinco áreas: Workspace, Engenharia,
 * Investigação, Conhecimento e Configurações. Cada página tem um id estável
 * (usado pelas páginas legadas via onNavigate) e um caminho canônico. Caminhos
 * antigos (missões 21 e 22) continuam válidos como aliases e são reescritos
 * para o canônico — veja `legacyPaths` e docs/specs/mapa-de-rotas.md.
 */
export type IntegrationTab = "visao" | "testar" | "configuracao" | "atividade";

export type Route =
  | { page: "integration"; connectionId: string; tab: IntegrationTab }
  | { page: string; connectionId?: undefined; tab?: undefined };

export type Area = "Workspace" | "Engenharia" | "Investigação" | "Conhecimento" | "Configurações";

export const pages: Record<string, { path: string; title: string; section: Area; keywords?: string }> = {
  home: { path: "/", title: "Visão geral", section: "Workspace", keywords: "inicio painel recentes proximas acoes" },
  capabilities: { path: "/workspace/capacidades", title: "Catálogo de capacidades", section: "Workspace", keywords: "o que posso fazer acoes tools" },

  integrations: { path: "/engenharia/integracoes", title: "Integrações", section: "Engenharia", keywords: "mcp conexoes servidores" },
  catalog: { path: "/engenharia/catalogo", title: "Catálogo de conectores", section: "Engenharia", keywords: "adicionar registry manifesto" },
  "integration-new": { path: "/engenharia/integracoes/nova", title: "Nova integração", section: "Engenharia" },
  governance: { path: "/engenharia/homologacao", title: "Homologação de capacidades", section: "Engenharia", keywords: "candidato pacote exportar evidencia governanca" },
  "api-lab": { path: "/engenharia/laboratorio-apis", title: "Laboratório de APIs", section: "Engenharia", keywords: "arm rest testar" },
  agents: { path: "/engenharia/agentes", title: "Agentes", section: "Engenharia", keywords: "consumidores" },
  "agent-lab": { path: "/engenharia/avaliacao-agentes", title: "Avaliação de agentes", section: "Engenharia" },

  explorer: { path: "/investigacao/explorer", title: "FinOps Explorer", section: "Investigação", keywords: "arvore subscription resource group recurso orcamento incidente" },
  allocation: { path: "/investigacao/alocacao", title: "Alocação de custos", section: "Investigação", keywords: "rateio centro de custo simulacao" },
  costs: { path: "/investigacao/custos", title: "Custos", section: "Investigação", keywords: "gasto consumo" },
  "tag-costs": { path: "/investigacao/custos-por-tag", title: "Custos por tag", section: "Investigação" },
  forecast: { path: "/investigacao/previsao", title: "Previsão", section: "Investigação", keywords: "forecast" },
  budgets: { path: "/investigacao/orcamentos", title: "Orçamentos", section: "Investigação", keywords: "budgets" },
  benefits: { path: "/investigacao/compromissos", title: "Compromissos e benefícios", section: "Investigação", keywords: "reservas savings plan" },
  multicloud: { path: "/investigacao/multicloud", title: "Multicloud", section: "Investigação", keywords: "aws gcp" },
  "copilot-seats": { path: "/investigacao/licencas", title: "Licenças", section: "Investigação", keywords: "copilot assentos" },
  hubs: { path: "/investigacao/finops-hub", title: "FinOps Hub", section: "Investigação", keywords: "kql focus" },
  "finops-correlation": { path: "/investigacao/correlacao", title: "Correlação MCP", section: "Investigação" },
  investigations: { path: "/investigacao/investigacoes", title: "Investigações", section: "Investigação", keywords: "incidente evidencia hipotese" },

  knowledge: { path: "/conhecimento/artefatos", title: "Artefatos e skills", section: "Conhecimento", keywords: "specs adrs repositorios" },
  chat: { path: "/conhecimento/assistente", title: "Assistente (opcional)", section: "Conhecimento", keywords: "chat ia copilot tess" },
  help: { path: "/conhecimento/guia", title: "Guia e referências", section: "Conhecimento" },

  accesses: { path: "/configuracoes/credenciais", title: "Credenciais", section: "Configurações", keywords: "identidade login entra" },
  diagnostics: { path: "/configuracoes/diagnostico", title: "Diagnóstico e atividade", section: "Configurações", keywords: "logs eventos" },
  new_features_ux: { path: "/configuracoes/observabilidade", title: "Observabilidade", section: "Configurações" },
  "ai-settings": { path: "/configuracoes/ia", title: "Assistência de IA", section: "Configurações", keywords: "provedor inferencia" },
  "design-system": { path: "/configuracoes/design-system", title: "Design system", section: "Configurações", keywords: "tokens componentes" },
};

/** Ids antigos (missão 21) que páginas legadas ainda emitem via onNavigate. */
const legacyIds: Record<string, string> = {
  mcps: "integrations",
  "mcp-analysis": "integrations",
  discovery: "catalog",
};

/** Caminhos antigos → id de página (missão 22). Reescritos para o canônico. */
export const legacyPaths: Record<string, string> = {
  "/integracoes": "integrations",
  "/integracoes/catalogo": "catalog",
  "/integracoes/nova": "integration-new",
  "/integracoes/credenciais": "accesses",
  "/finops/custos": "costs",
  "/finops/tags": "tag-costs",
  "/finops/forecast": "forecast",
  "/finops/budgets": "budgets",
  "/finops/compromissos": "benefits",
  "/finops/multicloud": "multicloud",
  "/finops/licencas-copilot": "copilot-seats",
  "/finops/hub": "hubs",
  "/finops/correlacao": "finops-correlation",
  "/finops/apis": "api-lab",
  "/ia/agentes": "agents",
  "/ia/avaliacao": "agent-lab",
  "/ia/conhecimento": "knowledge",
  "/ia/chat": "chat",
  "/ia/investigacoes": "investigations",
  "/operacao/atividade": "diagnostics",
  "/operacao/observabilidade": "new_features_ux",
  "/ajuda": "help",
  "/new_features_ux": "new_features_ux",
};

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const tabs: IntegrationTab[] = ["visao", "testar", "configuracao", "atividade"];

export function normalizePage(id: string) {
  return legacyIds[id] || (pages[id] ? id : "home");
}

export function parsePath(rawPath: string): Route {
  const path = rawPath.replace(/\/+$/, "") || "/";
  // Endereços da missão 21.
  const legacy = path.match(/^\/conexoes\/(integracao|inspetor|catalogo)(?:\/([^/]+))?$/);
  if (legacy) {
    const [, kind, id] = legacy;
    if (id && uuid.test(id))
      return { page: "integration", connectionId: id.toLowerCase(), tab: kind === "inspetor" ? "testar" : "visao" };
    return { page: kind === "catalogo" ? "catalog" : "integrations" };
  }
  // Página de uma integração: canônico /engenharia/integracoes/:id, alias /integracoes/:id.
  const integration = path.match(/^(?:\/engenharia)?\/integracoes\/([^/]+)(?:\/([^/]+))?$/);
  if (integration && uuid.test(integration[1])) {
    const tab = tabs.find((t) => t === integration[2]) || "visao";
    return { page: "integration", connectionId: integration[1].toLowerCase(), tab };
  }
  if (legacyPaths[path]) return { page: legacyPaths[path] };
  const match = Object.entries(pages).find(([, p]) => p.path === path);
  return { page: match ? match[0] : "home" };
}

export function formatPath(route: Route): string {
  if (route.page === "integration")
    return `/engenharia/integracoes/${route.connectionId}${route.tab && route.tab !== "visao" ? "/" + route.tab : ""}`;
  return pages[normalizePage(route.page)].path;
}

export function routeTitle(route: Route) {
  if (route.page === "integration") return "Integração";
  return pages[normalizePage(route.page)].title;
}

export function routeSection(route: Route): Area {
  if (route.page === "integration") return "Engenharia";
  return pages[normalizePage(route.page)].section;
}
