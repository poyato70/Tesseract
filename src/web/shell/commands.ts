/**
 * Command palette (UX-17). Comandos de navegação, abertura de formulário,
 * autenticação e criação de rascunho. NENHUM comando executa tool ou escrita:
 * "Testar" abre a aba de teste da integração, onde os gates de aprovação valem.
 */
import { pages } from "./routes.js";

export type Command = { id: string; group: "Ações" | "Integrações" | "Páginas"; label: string; hint: string; target: { page: string } | { integration: string; tab: "visao" | "testar" } };

const actions: { id: string; label: string; hint: string; page: string; keywords: string }[] = [
  { id: "a:new", label: "Nova integração", hint: "Abre o formulário", page: "integration-new", keywords: "adicionar conectar mcp cadastrar" },
  { id: "a:catalog", label: "Adicionar a partir do catálogo", hint: "Conectores prontos, registry, manifesto", page: "catalog", keywords: "registry conectores" },
  { id: "a:costs", label: "Consultar custos", hint: "Abre Custos com o escopo atual", page: "costs", keywords: "gasto consumo cost" },
  { id: "a:forecast", label: "Consultar previsão", hint: "Abre Previsão", page: "forecast", keywords: "forecast" },
  { id: "a:budgets", label: "Consultar orçamentos", hint: "Abre Orçamentos", page: "budgets", keywords: "budget" },
  { id: "a:explorer", label: "Investigar no Explorer", hint: "Árvore com orçamento e governança", page: "explorer", keywords: "incidente arvore recurso" },
  { id: "a:allocation", label: "Simular alocação de custos", hint: "Regras e cenários", page: "allocation", keywords: "rateio centro de custo" },
  { id: "a:governance", label: "Preparar candidato de capacidade", hint: "Homologação", page: "governance", keywords: "homologar pacote exportar evidencia" },
  { id: "a:login", label: "Autenticar (entrar com Microsoft)", hint: "Credenciais", page: "accesses", keywords: "login entrar conectar credencial" },
  { id: "a:agent", label: "Criar agente", hint: "Abre Agentes", page: "agents", keywords: "agente novo" },
  { id: "a:capabilities", label: "O que posso fazer", hint: "Catálogo de capacidades", page: "capabilities", keywords: "acoes tools capacidades" },
  { id: "a:assistant", label: "Abrir assistente", hint: "Opcional, conta pessoal", page: "chat", keywords: "chat tess ia copilot" },
];

function norm(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

export function commandResults(query: string, integrations: { id: string; name: string }[], limit = 10): Command[] {
  const q = norm(query.trim());
  const terms = q ? q.split(/\s+/) : [];
  const hit = (text: string) => terms.every((t) => norm(text).includes(t));
  const out: Command[] = [];
  for (const a of actions) if (!terms.length || hit(`${a.label} ${a.keywords}`)) out.push({ id: a.id, group: "Ações", label: a.label, hint: a.hint, target: { page: a.page } });
  if (terms.length) {
    for (const i of integrations) {
      if (hit(`${i.name} abrir integracao`)) out.push({ id: `i:${i.id}`, group: "Integrações", label: `Abrir ${i.name}`, hint: "Integração", target: { integration: i.id, tab: "visao" } });
      if (hit(`${i.name} testar tools executar`)) out.push({ id: `t:${i.id}`, group: "Integrações", label: `Testar tools de ${i.name}`, hint: "Abre a aba de teste (não executa)", target: { integration: i.id, tab: "testar" } });
    }
    for (const [id, p] of Object.entries(pages))
      if (id !== "integration-new" && hit(`${p.title} ${p.section} ${p.keywords || ""}`)) out.push({ id: `p:${id}`, group: "Páginas", label: p.title, hint: p.section, target: { page: id } });
  }
  const order = { "Ações": 0, "Integrações": 1, "Páginas": 2 };
  return out.sort((a, b) => order[a.group] - order[b.group]).slice(0, terms.length ? limit : Math.min(limit, 6));
}
