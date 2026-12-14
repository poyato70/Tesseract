/**
 * Mapa único de rotas do Tesseract (missão 24 — Visual First; base UX-08 da 2.2).
 *
 * A navegação segue as jornadas do documento estratégico (§9): Mapa, Discovery
 * Board, Conexões & Inspector, FinOps Explorer, Experimentos, Capabilities,
 * Governança e Conhecimento, mais Configurações. Só o agrupamento mudou: todos os
 * caminhos da 2.2 permanecem canônicos. Cada página tem um id estável
 * (usado pelas páginas legadas via onNavigate) e um caminho canônico. Caminhos
 * antigos (missões 21 e 22) continuam válidos como aliases e são reescritos
 * para o canônico — veja `legacyPaths` e docs/specs/mapa-de-rotas.md.
 */
export type IntegrationTab = "visao" | "testar" | "configuracao" | "atividade";

export type Route =
  | { page: "integration"; connectionId: string; tab: IntegrationTab }
  | { page: string; connectionId?: undefined; tab?: undefined };

export type Area =
  | "Home"
  | "Mapa"
  | "Discovery Board"
  | "Conexões & Inspector"
  | "FinOps Explorer"
  | "Experimentos"
  | "Capabilities"
  | "Governança"
  | "Conhecimento"
  | "Configurações";

/** Módulos do menu (D1): agrupam as áreas funcionais. Breadcrumb: Home › Módulo › Funcionalidade. */
export type Module = "Home" | "Explorar" | "Construir" | "Governar" | "Configurações";
export const modules: Module[] = ["Home", "Explorar", "Construir", "Governar", "Configurações"];
export const moduleOfArea: Record<Area, Module> = {
  Home: "Home",
  Mapa: "Explorar",
  "Discovery Board": "Explorar",
  "FinOps Explorer": "Explorar",
  "Conexões & Inspector": "Construir",
  Capabilities: "Construir",
  Experimentos: "Construir",
  Governança: "Governar",
  Conhecimento: "Governar",
  Configurações: "Configurações",
};

/** Ordem de exibição das áreas (sidebar, testes e documentação). */
export const areas: Area[] = ["Home", "Mapa", "Discovery Board", "Conexões & Inspector", "FinOps Explorer", "Experimentos", "Capabilities", "Governança", "Conhecimento", "Configurações"];

export const pages: Record<string, { path: string; title: string; section: Area; keywords?: string }> = {
  start: { path: "/", title: "Home", section: "Home", keywords: "inicio orientacao atencao recentes" },
  home: { path: "/mapa", title: "Mapa do ecossistema", section: "Mapa", keywords: "flowchart grafo relacoes mapa ecossistema explorer" },
  overview: { path: "/workspace/centro-operacional", title: "Centro operacional", section: "Mapa", keywords: "visao geral painel topologia recentes" },

  "discovery-board": { path: "/discovery", title: "Discovery Board", section: "Discovery Board", keywords: "oportunidades hipotese evidencia experimento decisao" },
  investigations: { path: "/investigacao/investigacoes", title: "Investigações", section: "Discovery Board", keywords: "incidente evidencia hipotese" },

  integrations: { path: "/engenharia/integracoes", title: "Integrações", section: "Conexões & Inspector", keywords: "mcp conexoes servidores inspector" },
  catalog: { path: "/engenharia/catalogo", title: "Catálogo de conectores", section: "Conexões & Inspector", keywords: "adicionar registry manifesto" },
  "integration-new": { path: "/engenharia/integracoes/nova", title: "Nova integração", section: "Conexões & Inspector" },
  accesses: { path: "/configuracoes/credenciais", title: "Credenciais", section: "Conexões & Inspector", keywords: "identidade login entra permissoes" },

  explorer: { path: "/investigacao/explorer", title: "FinOps Explorer", section: "FinOps Explorer", keywords: "arvore subscription resource group recurso orcamento incidente" },
  costs: { path: "/investigacao/custos", title: "Custos", section: "FinOps Explorer", keywords: "gasto consumo" },
  "tag-costs": { path: "/investigacao/custos-por-tag", title: "Custos por tag", section: "FinOps Explorer" },
  forecast: { path: "/investigacao/previsao", title: "Previsão", section: "FinOps Explorer", keywords: "forecast" },
  budgets: { path: "/investigacao/orcamentos", title: "Orçamentos", section: "FinOps Explorer", keywords: "budgets" },
  benefits: { path: "/investigacao/compromissos", title: "Compromissos e benefícios", section: "FinOps Explorer", keywords: "reservas savings plan" },
  multicloud: { path: "/investigacao/multicloud", title: "Multicloud", section: "FinOps Explorer", keywords: "aws gcp" },
  "copilot-seats": { path: "/investigacao/licencas", title: "Licenças", section: "FinOps Explorer", keywords: "copilot assentos" },
  hubs: { path: "/investigacao/finops-hub", title: "FinOps Hub", section: "FinOps Explorer", keywords: "kql focus" },
  "finops-correlation": { path: "/investigacao/correlacao", title: "Correlação MCP", section: "FinOps Explorer" },

  "api-lab": { path: "/engenharia/laboratorio-apis", title: "Laboratório de APIs", section: "Experimentos", keywords: "arm rest testar experimento" },
  "agent-lab": { path: "/engenharia/avaliacao-agentes", title: "Avaliação de agentes", section: "Experimentos", keywords: "experimento modelo" },

  capabilities: { path: "/workspace/capacidades", title: "Catálogo de capacidades", section: "Capabilities", keywords: "o que posso fazer acoes tools composicao" },
  allocation: { path: "/investigacao/alocacao", title: "Cost Allocation Advisor", section: "Capabilities", keywords: "alocacao rateio centro de custo simulacao" },
  agents: { path: "/engenharia/agentes", title: "Agentes", section: "Capabilities", keywords: "consumidores composicao" },

  governance: { path: "/engenharia/homologacao", title: "Homologação de capacidades", section: "Governança", keywords: "candidato pacote exportar evidencia governanca allowlist revogacao" },
  diagnostics: { path: "/configuracoes/diagnostico", title: "Diagnóstico e atividade", section: "Governança", keywords: "logs eventos auditoria" },
  new_features_ux: { path: "/configuracoes/observabilidade", title: "Observabilidade", section: "Governança" },

  knowledge: { path: "/conhecimento/artefatos", title: "Artefatos e skills", section: "Conhecimento", keywords: "specs adrs repositorios" },
  chat: { path: "/conhecimento/assistente", title: "Assistente (opcional)", section: "Conhecimento", keywords: "chat ia copilot tess" },
  help: { path: "/conhecimento/guia", title: "Guia e referências", section: "Conhecimento" },

  "ai-settings": { path: "/configuracoes/ia", title: "Assistência de IA", section: "Configurações", keywords: "provedor inferencia" },
  about: { path: "/configuracoes/sobre", title: "Sobre o Tesseract", section: "Configurações", keywords: "about versao build licencas node ambiente" },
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
  "/discovery-board": "discovery-board",
};

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const tabs: IntegrationTab[] = ["visao", "testar", "configuracao", "atividade"];

export function normalizePage(id: string) {
  return legacyIds[id] || (pages[id] ? id : "start");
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
  return { page: match ? match[0] : "start" };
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
  if (route.page === "integration") return "Conexões & Inspector";
  return pages[normalizePage(route.page)].section;
}
