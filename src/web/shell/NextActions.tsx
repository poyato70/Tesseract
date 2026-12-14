/**
 * Próximas ações contextuais (UX-04, UX-18). Só sugere o que é permitido agora e
 * diz o porquê. Nenhuma ação executa tool: todas abrem a página da tarefa.
 */
import { useEffect, useState } from "react";
import { ArrowRight, Boxes, Compass, FlaskConical, LogIn, Plus, Scale, Sparkles } from "lucide-react";
import { manageRequest } from "../api.js";

type Action = { id: string; title: string; why: string; Icon: typeof Plus; go: () => void; primary?: boolean };

export function nextActions(input: { authenticated: boolean; integrations: number; snapshots: number; candidates: { state: string }[] }) {
  const out: { id: string; title: string; why: string; target: string; primary?: boolean }[] = [];
  if (input.integrations === 0) out.push({ id: "add", title: "Adicionar a primeira integração", why: "Escolha um conector pronto, um servidor do MCP Registry ou um manifesto.", target: "catalog", primary: true });
  else if (input.snapshots === 0) out.push({ id: "discover", title: "Descobrir as ferramentas de uma integração", why: "Lista o que o servidor anuncia. Nada é executado.", target: "integrations", primary: true });
  else if (input.candidates.length === 0) out.push({ id: "candidate", title: "Preparar uma capacidade para homologação", why: "Selecione leituras descobertas e registre testes.", target: "governance", primary: true });
  else {
    const pending = input.candidates.filter((c) => ["em-avaliacao", "validada", "invalidada"].includes(c.state)).length;
    if (pending) out.push({ id: "review", title: `Concluir ${pending} homologação(ões)`, why: "Há testes, avaliação ou revalidação pendentes.", target: "governance", primary: true });
  }
  if (!input.authenticated) out.push({ id: "login", title: "Entrar com Microsoft", why: "Necessário para custos, orçamentos e o Explorer com dados reais.", target: "login" });
  out.push({ id: "explorer", title: "Investigar custos", why: "Árvore com orçamento, realizado e governança no contexto.", target: "explorer" });
  out.push({ id: "allocation", title: "Simular alocação", why: "Regras declarativas, não alocados e cenário atual × proposto.", target: "allocation" });
  out.push({ id: "capabilities", title: "Capacidades disponíveis", why: "Todas as capacidades, com origem e risco.", target: "capabilities" });
  return out.slice(0, 5);
}

export const icons: Record<string, typeof Plus> = { add: Plus, discover: FlaskConical, candidate: Boxes, review: Boxes, login: LogIn, explorer: Compass, allocation: Scale, capabilities: Sparkles };

export function NextActions({ authenticated, integrations, onNavigate, onLogin }: { authenticated: boolean; integrations: number; onNavigate: (page: string) => void; onLogin: () => void }) {
  const [gov, setGov] = useState<{ snapshots: unknown[]; candidates: { state: string }[] }>();
  useEffect(() => {
    manageRequest("/governance").then(setGov, () => setGov({ snapshots: [], candidates: [] }));
  }, [integrations]);
  const list: Action[] = nextActions({ authenticated, integrations, snapshots: gov?.snapshots.length ?? 0, candidates: gov?.candidates ?? [] }).map((a) => ({
    ...a,
    Icon: icons[a.id] || ArrowRight,
    go: () => (a.target === "login" ? onLogin() : onNavigate(a.target)),
  }));
  return (
    <section aria-label="Próximas ações">
      <h2 className="ds-eyebrow" style={{ marginBottom: 8 }}>Próximas ações</h2>
      <div className="next-actions">
        {list.map((a) => (
          <button key={a.id} type="button" className={`next-action${a.primary ? " is-primary" : ""}`} onClick={a.go}>
            <strong>
              <a.Icon size={18} aria-hidden="true" /> {a.title}
            </strong>
            <small>{a.why}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
