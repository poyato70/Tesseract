/**
 * FinOps Explorer — modelo compartilhado (SPEC-EXPL).
 *
 * Regras de apresentação que a UI e o servidor seguem:
 * - ausência de dado ≠ zero: campos ausentes são `undefined` com `availability`;
 * - orçamentos de escopos sobrepostos nunca são somados;
 * - realizado, previsão, moeda e período ficam separados;
 * - toda informação carrega origem (`source`) e natureza (`origin`).
 */
export type DataOrigin = "live" | "synthetic" | "unavailable";

export type NodeKind = "subscription" | "resourceGroup" | "resource";

export type ExplorerNode = {
  id: string; // /subscriptions/x[/resourceGroups/y[/providers/...]]
  kind: NodeKind;
  name: string;
  type?: string; // tipo ARM do recurso
  location?: string;
  tags?: Record<string, string>;
  hasChildren: boolean;
};

export type Money = { amount: string; currency: string };

export type Availability = { status: "available" | "absent" | "error" | "not-queried"; reason?: string };

export type BudgetOverlay = {
  name: string;
  scopeId: string;
  scopeKind: NodeKind;
  amount: Money;
  spent?: Money;
  timeGrain: string;
  period: { from: string; toExclusive: string };
  inherited: boolean; // orçamento de escopo acima: contexto, não deste nó
};

export type ExplorerEvent = {
  at: string;
  kind: "change" | "alert" | "health" | "cost-anomaly" | "deployment";
  title: string;
  detail?: string;
  source: string;
};

export type Overlay = {
  nodeId: string;
  origin: DataOrigin;
  source: string;
  period: { from: string; toExclusive: string };
  refreshedAt: string;
  actual: Money[] | undefined;
  actualAvailability: Availability;
  forecast: Money[] | undefined;
  forecastAvailability: Availability;
  budgets: BudgetOverlay[];
  budgetsAvailability: Availability;
  governance: { requiredTags: string[]; missingTags: string[]; tags: Record<string, string> };
  events: ExplorerEvent[];
  eventsAvailability: Availability;
  warnings: string[];
};

export type InvestigationItem = {
  id: string;
  at: string;
  kind: "event" | "evidence" | "hypothesis" | "gap" | "note";
  text: string;
  source?: string;
  /** Hipótese só pode ser confirmada apontando para evidências registradas. */
  confirmedBy?: string[];
  status?: "open" | "confirmed" | "discarded";
};

export type Investigation = {
  id: string;
  title: string;
  nodeId: string;
  nodeName: string;
  origin: DataOrigin;
  createdAt: string;
  updatedAt: string;
  items: InvestigationItem[];
};

export function parentOf(id: string): string | undefined {
  const m = id.match(/^(\/subscriptions\/[^/]+)(\/resourceGroups\/[^/]+)?(\/providers\/.+)?$/i);
  if (!m) return undefined;
  if (m[3]) return m[1] + m[2];
  if (m[2]) return m[1];
  return undefined;
}

export function kindOf(id: string): NodeKind | undefined {
  if (/\/providers\//i.test(id)) return "resource";
  if (/\/resourceGroups\//i.test(id)) return "resourceGroup";
  if (/^\/subscriptions\/[^/]+$/i.test(id)) return "subscription";
  return undefined;
}

/** Markdown sanitizado da investigação: sem credenciais, sem respostas brutas. */
export function investigationMarkdown(inv: Investigation) {
  const evidence = inv.items.filter((i) => i.kind === "evidence");
  const label: Record<InvestigationItem["kind"], string> = { event: "Evento", evidence: "Evidência", hypothesis: "Hipótese", gap: "Lacuna", note: "Nota" };
  const lines = [
    `# ${inv.title}`,
    "",
    `- Escopo: ${inv.nodeName} (\`${inv.nodeId}\`)`,
    `- Origem dos dados: ${inv.origin === "synthetic" ? "SINTÉTICA (demonstração)" : inv.origin}`,
    `- Aberta em ${inv.createdAt}; atualizada em ${inv.updatedAt}`,
    "",
    "## Linha do tempo",
    "",
    "| Quando | Tipo | Descrição | Origem | Situação |",
    "|---|---|---|---|---|",
    ...[...inv.items]
      .sort((a, b) => (a.at < b.at ? -1 : 1))
      .map((i) => {
        const status =
          i.kind === "hypothesis"
            ? i.status === "confirmed"
              ? `confirmada por ${(i.confirmedBy || []).map((id) => evidence.findIndex((e) => e.id === id) + 1).map((n) => `E${n}`).join(", ")}`
              : i.status === "discarded"
                ? "descartada"
                : "em aberto (não confirmada)"
            : "";
        return `| ${i.at} | ${label[i.kind]} | ${i.text.replace(/\|/g, "\\|").replace(/\n/g, " ")} | ${i.source || "—"} | ${status} |`;
      }),
    "",
    "Hipóteses em aberto não são conclusões. Coexistência de uma tag com um evento não comprova causa.",
    "",
  ];
  return lines.join("\n");
}
