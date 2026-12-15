/**
 * FinOps Explorer — fontes e investigações (SPEC-EXPL).
 *
 * Duas fontes com o mesmo contrato:
 * - `synthetic`: modo demonstração explícito, isolado, determinístico;
 * - `azure`: ARM + Cost Management + Consumption Budgets pelos serviços já
 *   existentes (Inventory, AzureCosts, Budgets), com a sessão e o escopo do usuário.
 * Uma falha na fonte real NUNCA cai silenciosamente na sintética. Falha parcial em
 * um overlay não derruba os demais (cada um tem `availability`).
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { Decimal } from "decimal.js";
import { z } from "zod";
import type { RequestContext } from "../../shared/contracts.js";
import {
  kindOf,
  parentOf,
  type Availability,
  type BudgetOverlay,
  type ExplorerEvent,
  type ExplorerNode,
  type Investigation,
  type InvestigationItem,
  type Money,
  type Overlay,
} from "../../shared/explorer.js";
import { AppError } from "../errors.js";
import { resolveTesseractDataDirectory } from "../storage/data-directory.js";
import { SYNTHETIC_PERIOD, SYNTHETIC_REQUIRED_TAGS, syntheticEstate } from "./synthetic-estate.js";

export interface ExplorerSource {
  readonly id: "synthetic" | "azure";
  children(ctx: RequestContext, parentId?: string): Promise<ExplorerNode[]>;
  overlay(ctx: RequestContext, nodeId: string, requiredTags: string[]): Promise<Overlay>;
}

const notQueried = (reason: string): Availability => ({ status: "not-queried", reason });
const absent = (reason: string): Availability => ({ status: "absent", reason });

// ---------------------------------------------------------------------------
// Fonte sintética

export class SyntheticExplorerSource implements ExplorerSource {
  readonly id = "synthetic" as const;
  constructor(private clock: () => Date = () => new Date("2026-12-01T12:00:00Z")) {}

  private find(id: string) {
    for (const s of syntheticEstate) {
      const sid = `/subscriptions/${s.id}`;
      if (id === sid) return { s };
      for (const g of s.groups) {
        const gid = `${sid}/resourceGroups/${g.name}`;
        if (id === gid) return { s, g };
        for (const r of g.resources) if (id === `${gid}/providers/${r.type}/${r.name}`) return { s, g, r };
      }
    }
    return undefined;
  }

  async children(_ctx: RequestContext, parentId?: string): Promise<ExplorerNode[]> {
    if (!parentId)
      return syntheticEstate.map((s) => ({ id: `/subscriptions/${s.id}`, kind: "subscription", name: s.name, hasChildren: s.groups.length > 0 }));
    const hit = this.find(parentId);
    if (!hit) throw new AppError("not_found", "Nó não encontrado na fonte sintética.", 404);
    if (hit.r) return [];
    if (hit.g)
      return hit.g.resources.map((r) => ({ id: `${parentId}/providers/${r.type}/${r.name}`, kind: "resource", name: r.name, type: r.type, location: r.location, tags: r.tags, hasChildren: false }));
    return hit.s.groups.map((g) => ({ id: `${parentId}/resourceGroups/${g.name}`, kind: "resourceGroup", name: g.name, tags: g.tags, hasChildren: g.resources.length > 0 }));
  }

  async overlay(_ctx: RequestContext, nodeId: string, requiredTags: string[]): Promise<Overlay> {
    const hit = this.find(nodeId);
    if (!hit) throw new AppError("not_found", "Nó não encontrado na fonte sintética.", 404);
    const { s, g, r } = hit;
    const money = (v?: string): Money[] | undefined => (v === undefined ? undefined : [{ amount: v, currency: "BRL" }]);
    const actualRaw = r ? r.actual : g ? g.actual : s.actual;
    const forecastRaw = r ? undefined : g ? g.forecast : s.forecast;
    const budgets: BudgetOverlay[] = [];
    const sid = `/subscriptions/${s.id}`;
    if (s.budget) budgets.push({ name: s.budget.name, scopeId: sid, scopeKind: "subscription", amount: { amount: s.budget.amount, currency: "BRL" }, spent: s.budget.spent ? { amount: s.budget.spent, currency: "BRL" } : undefined, timeGrain: "Monthly", period: SYNTHETIC_PERIOD, inherited: !!g });
    if (g?.budget) budgets.push({ name: g.budget.name, scopeId: `${sid}/resourceGroups/${g.name}`, scopeKind: "resourceGroup", amount: { amount: g.budget.amount, currency: "BRL" }, spent: g.budget.spent ? { amount: g.budget.spent, currency: "BRL" } : undefined, timeGrain: "Monthly", period: SYNTHETIC_PERIOD, inherited: !!r });
    const tags = (r ? r.tags : g ? g.tags : {}) as Record<string, string>;
    const events: ExplorerEvent[] = [...(r?.events || []), ...(!r ? g?.events || [] : [])].map((e) => ({ ...e, source: "Fixture sintética" }));
    const warnings: string[] = [];
    if (budgets.length > 1) warnings.push("Há orçamentos em escopos sobrepostos. Eles não são somados: cada um vale para o seu escopo.");
    if (r) warnings.push("Nenhum orçamento é atribuído a recurso individual: os orçamentos exibidos são do escopo acima.");
    return {
      nodeId,
      origin: "synthetic",
      source: "Ambiente sintético de demonstração (dados fictícios)",
      period: SYNTHETIC_PERIOD,
      refreshedAt: this.clock().toISOString(),
      actual: money(actualRaw),
      actualAvailability: actualRaw === undefined ? absent("Sem custo registrado para este nó no período; ausência não é zero.") : { status: "available" },
      forecast: money(forecastRaw),
      forecastAvailability: forecastRaw === undefined ? absent(r ? "Previsão não é calculada por recurso." : "Sem previsão para este escopo.") : { status: "available" },
      budgets,
      budgetsAvailability: budgets.length ? { status: "available" } : absent("Nenhum orçamento cadastrado neste escopo ou acima dele."),
      governance: { requiredTags, missingTags: kindOf(nodeId) === "subscription" ? [] : requiredTags.filter((t) => !tags[t]), tags },
      events,
      eventsAvailability: { status: "available" },
      warnings,
    };
  }
}

// ---------------------------------------------------------------------------
// Fonte Azure (serviços existentes, sessão do usuário)

type AzureDeps = {
  inventory: { listSubscriptions(ctx: RequestContext): Promise<{ id: string; name: string }[]>; listResourceGroups(ctx: RequestContext, sub: string): Promise<string[]>; authorize(ctx: RequestContext, scope: any): Promise<void> };
  http: { list(ctx: RequestContext, path: string): Promise<{ items: any[]; partial?: boolean }> };
  costs: { queryCosts(ctx: RequestContext, q: any): Promise<{ totals: Money[]; meta: { status?: string; warnings?: string[] } }> };
  budgets: { getBudgets(ctx: RequestContext, scope: any): Promise<{ items: any[]; meta: { status?: string; warnings?: string[] } }> };
  clock?: () => Date;
};

function monthPeriod(now: Date) {
  const y = now.getUTCFullYear(), m = now.getUTCMonth();
  const pad = (n: number) => String(n).padStart(2, "0");
  const next = m === 11 ? `${y + 1}-01-01` : `${y}-${pad(m + 2)}-01`;
  return { from: `${y}-${pad(m + 1)}-01`, toExclusive: next, timeZone: "America/Sao_Paulo" as const };
}

export class AzureExplorerSource implements ExplorerSource {
  readonly id = "azure" as const;
  constructor(private d: AzureDeps) {}

  private parse(id: string) {
    const m = id.match(/^\/subscriptions\/([0-9a-f-]{36})(?:\/resourceGroups\/([^/]+))?(?:\/providers\/(.+))?$/i);
    if (!m) throw new AppError("invalid_request", "Identificador de nó inválido.");
    return { sub: m[1], rg: m[2], provider: m[3] };
  }

  async children(ctx: RequestContext, parentId?: string): Promise<ExplorerNode[]> {
    if (!parentId)
      return (await this.d.inventory.listSubscriptions(ctx)).map((s) => ({ id: `/subscriptions/${s.id}`, kind: "subscription", name: s.name, hasChildren: true }));
    const { sub, rg, provider } = this.parse(parentId);
    await this.d.inventory.authorize(ctx, { tenantId: ctx.tenantId, subscriptionId: sub });
    if (provider) return [];
    if (!rg) return (await this.d.inventory.listResourceGroups(ctx, sub)).map((name) => ({ id: `/subscriptions/${sub}/resourceGroups/${name}`, kind: "resourceGroup", name, hasChildren: true }));
    const r = await this.d.http.list(ctx, `/subscriptions/${encodeURIComponent(sub)}/resourceGroups/${encodeURIComponent(rg)}/resources?api-version=2021-04-01`);
    return r.items.slice(0, 2000).map((x) => ({
      id: String(x.id).replace(/^\/subscriptions\/[^/]+\/resourcegroups\//i, `/subscriptions/${sub}/resourceGroups/`),
      kind: "resource",
      name: String(x.name),
      type: String(x.type || ""),
      location: x.location,
      tags: x.tags || {},
      hasChildren: false,
    }));
  }

  async overlay(ctx: RequestContext, nodeId: string, requiredTags: string[]): Promise<Overlay> {
    const { sub, rg, provider } = this.parse(nodeId);
    const scope = { tenantId: ctx.tenantId, subscriptionId: sub, ...(rg ? { resourceGroup: rg } : {}) };
    const period = monthPeriod((this.d.clock ?? (() => new Date()))());
    const warnings: string[] = [];
    const fail = (e: any): Availability => ({ status: "error", reason: e?.message || "Falha ao consultar." });

    const [actualR, budgetsR, tagsR] = await Promise.allSettled([
      this.d.costs.queryCosts(ctx, { scope, period, basis: "ActualCost", groupBy: provider ? "ResourceId" : "ServiceName", granularity: "Monthly" }),
      this.d.budgets.getBudgets(ctx, scope),
      provider ? this.children(ctx, `/subscriptions/${sub}/resourceGroups/${rg}`) : Promise.resolve([]),
    ]);

    let actual: Money[] | undefined;
    let actualAvailability: Availability;
    if (actualR.status === "fulfilled") {
      if (provider) {
        const rows = ((actualR.value as any).rows || []).filter((row: any) => String(row.dimension).toLowerCase() === nodeId.toLowerCase());
        const byCur = new Map<string, Decimal>();
        for (const row of rows) byCur.set(row.currency, (byCur.get(row.currency) || new Decimal(0)).plus(row.amount));
        actual = byCur.size ? [...byCur].map(([currency, v]) => ({ amount: v.toFixed(2), currency })) : undefined;
      } else actual = actualR.value.totals.length ? actualR.value.totals : undefined;
      actualAvailability = actual ? { status: "available" } : absent("Cost Management não retornou custo para este nó no período; ausência não é zero.");
      if (actualR.value.meta?.status === "partial") warnings.push("Custo realizado parcial (Cost Management sinalizou resultado incompleto).");
    } else actualAvailability = fail(actualR.reason);

    let budgets: BudgetOverlay[] = [];
    let budgetsAvailability: Availability;
    if (budgetsR.status === "fulfilled") {
      budgets = budgetsR.value.items.map((b: any) => ({
        name: b.name,
        scopeId: rg ? `/subscriptions/${sub}/resourceGroups/${rg}` : `/subscriptions/${sub}`,
        scopeKind: rg ? "resourceGroup" : "subscription",
        amount: { amount: b.amount, currency: b.currency },
        spent: b.spent === null ? undefined : { amount: b.spent, currency: b.currency },
        timeGrain: b.timeGrain,
        period: { from: b.period?.from, toExclusive: b.period?.toExclusive },
        inherited: !!provider,
      }));
      budgetsAvailability = budgets.length ? { status: "available" } : absent("Nenhum orçamento neste escopo. Orçamentos de escopos acima não são exibidos aqui nem somados.");
      warnings.push(...(budgetsR.value.meta?.warnings || []));
    } else budgetsAvailability = fail(budgetsR.reason);

    const node = tagsR.status === "fulfilled" ? (tagsR.value as ExplorerNode[]).find((n) => n.id.toLowerCase() === nodeId.toLowerCase()) : undefined;
    const tags = node?.tags || {};
    if (provider) warnings.push("Nenhum orçamento é deduzido para recurso individual sem regra válida.");
    return {
      nodeId,
      origin: "live",
      source: "Azure Resource Manager, Cost Management e Consumption Budgets (sessão atual)",
      period: { from: period.from, toExclusive: period.toExclusive },
      refreshedAt: new Date().toISOString(),
      actual,
      actualAvailability,
      forecast: undefined,
      forecastAvailability: notQueried("Abra Investigação → Previsão para consultar a previsão deste escopo."),
      budgets,
      budgetsAvailability,
      governance: { requiredTags, missingTags: provider || rg ? requiredTags.filter((t) => !tags[t]) : [], tags },
      events: [],
      eventsAvailability: notQueried("Eventos de Activity Log e Resource Health dependem de integração autorizada (Azure Monitor / Resource Health)."),
      warnings,
    };
  }
}

// ---------------------------------------------------------------------------
// Investigações

const itemSchema = z
  .object({
    kind: z.enum(["event", "evidence", "hypothesis", "gap", "note"]),
    text: z.string().min(1).max(2000),
    source: z.string().max(200).optional(),
    at: z.string().datetime().optional(),
  })
  .strict();

export class InvestigationStore {
  private file: string;
  constructor(file?: string, private clock: () => Date = () => new Date()) {
    this.file = file ?? resolveTesseractDataDirectory("Tesseract", "investigations.json");
  }
  private load(): { schemaVersion: "0.1.0"; items: Investigation[] } {
    return existsSync(this.file) ? JSON.parse(readFileSync(this.file, "utf8")) : { schemaVersion: "0.1.0", items: [] };
  }
  private save(s: { schemaVersion: "0.1.0"; items: Investigation[] }) {
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(s, null, 2));
    renameSync(tmp, this.file);
  }
  list() {
    return this.load().items.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  }
  get(id: string) {
    const inv = this.load().items.find((i) => i.id === id);
    if (!inv) throw new AppError("not_found", "Investigação não encontrada.", 404);
    return inv;
  }
  create(body: unknown) {
    const input = z.object({ title: z.string().min(3).max(200), nodeId: z.string().max(1000), nodeName: z.string().max(300), origin: z.enum(["live", "synthetic"]) }).strict().parse(body);
    if (!kindOf(input.nodeId)) throw new AppError("invalid_request", "Escopo inválido.");
    const now = this.clock().toISOString();
    const inv: Investigation = { id: randomUUID(), ...input, createdAt: now, updatedAt: now, items: [] };
    const s = this.load();
    s.items.push(inv);
    this.save(s);
    return inv;
  }
  addItem(id: string, body: unknown) {
    const input = itemSchema.parse(body);
    const s = this.load();
    const inv = s.items.find((i) => i.id === id);
    if (!inv) throw new AppError("not_found", "Investigação não encontrada.", 404);
    const now = this.clock().toISOString();
    const item: InvestigationItem = { id: randomUUID(), at: input.at ?? now, kind: input.kind, text: input.text, ...(input.source ? { source: input.source } : {}), ...(input.kind === "hypothesis" ? { status: "open" as const } : {}) };
    inv.items.push(item);
    inv.updatedAt = now;
    this.save(s);
    return inv;
  }
  /** Confirma ou descarta hipótese. Confirmar exige ao menos uma evidência registrada. */
  resolve(id: string, itemId: string, body: unknown) {
    const input = z.object({ status: z.enum(["confirmed", "discarded", "open"]), evidenceIds: z.array(z.string().uuid()).max(20).default([]) }).strict().parse(body);
    const s = this.load();
    const inv = s.items.find((i) => i.id === id);
    const h = inv?.items.find((i) => i.id === itemId);
    if (!inv || !h) throw new AppError("not_found", "Item não encontrado.", 404);
    if (h.kind !== "hypothesis") throw new AppError("invalid_request", "Só hipóteses podem ser confirmadas ou descartadas.");
    if (input.status === "confirmed") {
      const valid = input.evidenceIds.filter((e) => inv.items.some((i) => i.id === e && i.kind === "evidence"));
      if (!valid.length) throw new AppError("invalid_request", "Para confirmar uma hipótese, aponte ao menos uma evidência registrada nesta investigação.");
      h.confirmedBy = valid;
    } else h.confirmedBy = undefined;
    h.status = input.status;
    inv.updatedAt = this.clock().toISOString();
    this.save(s);
    return inv;
  }
  remove(id: string) {
    const s = this.load();
    s.items = s.items.filter((i) => i.id !== id);
    this.save(s);
  }
}

export { parentOf, SYNTHETIC_REQUIRED_TAGS };
