/**
 * Cost Allocation Advisor — motor determinístico (SPEC-ALLOC). Lógica financeira
 * pura: sem UI, sem servidor, sem LLM, sem eval, sem SQL. Aritmética decimal
 * (decimal.js). Conservação por moeda e período: entrada = alocado + não alocado.
 *
 * Regras sintéticas em fixtures NÃO são regras oficiais de nenhuma organização.
 */
import { Decimal } from "decimal.js";
import { createHash } from "node:crypto";
import { z } from "zod";

export const ALLOCATION_SCHEMA_VERSION = "0.1.0";
export const UNALLOCATED = "__nao_alocado__";

const decimalString = z.string().regex(/^-?\d{1,15}(\.\d{1,8})?$/, "valor decimal com ponto (ex.: 1234.56)");
const positiveDecimal = decimalString.refine((v) => new Decimal(v).gt(0), "deve ser maior que zero");
const dimKey = z.string().regex(/^[A-Za-z][A-Za-z0-9_.:-]{0,63}$/);
const dimValue = z.string().max(256);
const target = z.string().min(1).max(120);
const match = z.record(dimKey, z.union([dimValue, z.array(dimValue).min(1).max(200)])).default({});

export const costRowSchema = z
  .object({
    id: z.string().min(1).max(120),
    period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    currency: z.string().regex(/^[A-Z]{3}$/),
    amount: decimalString,
    dims: z.record(dimKey, dimValue).default({}),
  })
  .strict();

export const datasetSchema = z
  .object({
    schemaVersion: z.literal("0.1.0"),
    origin: z.enum(["synthetic", "imported", "live"]),
    description: z.string().max(500).optional(),
    rows: z.array(costRowSchema).max(200_000),
  })
  .strict();

export const mappingTableSchema = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9-]{1,63}$/),
    version: z.string().max(40),
    dimension: dimKey,
    entries: z.record(dimValue, target),
  })
  .strict();

const base = { id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/), priority: z.number().int().min(0).max(10_000), description: z.string().max(500).optional(), match };
export const ruleSchema = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("direct"), target }).strict(),
  z.object({ ...base, type: z.literal("mapping"), table: z.string(), dimension: dimKey }).strict(),
  z.object({ ...base, type: z.literal("weights"), weights: z.record(target, positiveDecimal) }).strict(),
  z.object({ ...base, type: z.literal("driver"), driverName: z.string().min(1).max(120), driver: z.record(target, positiveDecimal) }).strict(),
]);

export const ruleSetSchema = z
  .object({
    schemaVersion: z.literal("0.1.0"),
    id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/),
    version: z.string().max(40),
    official: z.literal(false).default(false).describe("Regras locais nunca são oficiais."),
    precision: z.number().int().min(0).max(8).default(2),
    mappings: z.array(mappingTableSchema).max(100).default([]),
    rules: z.array(ruleSchema).max(2000),
  })
  .strict();

export type CostRow = z.infer<typeof costRowSchema>;
export type Dataset = z.infer<typeof datasetSchema>;
export type RuleSet = z.infer<typeof ruleSetSchema>;
export type Rule = z.infer<typeof ruleSchema>;

export type Allocation = { rowId: string; period: string; currency: string; target: string; amount: string; ruleId?: string; explanation: string };
export type Conflict = { rowId: string; ruleIds: string[]; resolution: string };
export type Totals = { currency: string; period: string; input: string; allocated: string; unallocated: string; roundingResidual: string; conserved: boolean };
export type Suggestion = { dimension: string; value: string; rows: number; amountByCurrency: Record<string, string>; note: string };

export type AllocationResult = {
  schemaVersion: "0.1.0";
  datasetDigest: string;
  ruleSetDigest: string;
  ruleSet: { id: string; version: string; official: false };
  allocations: Allocation[];
  conflicts: Conflict[];
  totals: Totals[];
  byTarget: { target: string; currency: string; period: string; amount: string }[];
  unallocatedReasons: { rowId: string; reason: string }[];
  suggestions: Suggestion[];
};

export class RuleSetError extends Error {
  constructor(public problems: string[]) {
    super("Regras inválidas: " + problems.join(" | "));
  }
}

function digestOf(v: unknown) {
  const sort = (x: any): any => (Array.isArray(x) ? x.map(sort) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sort(x[k])])) : x);
  return "sha256:" + createHash("sha256").update(JSON.stringify(sort(v))).digest("hex");
}

/** Validações semânticas além do schema: ids, tabelas, pesos e duplicatas. */
export function validateRuleSet(input: unknown): RuleSet {
  const rs = ruleSetSchema.parse(input);
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const r of rs.rules) {
    if (ids.has(r.id)) problems.push(`Regra duplicada: ${r.id}.`);
    ids.add(r.id);
    if (r.type === "mapping" && !rs.mappings.some((m) => m.id === r.table)) problems.push(`${r.id}: tabela ${r.table} não existe.`);
    if (r.type === "weights") {
      const sum = Object.values(r.weights).reduce((a, w) => a.plus(w), new Decimal(0));
      if (!sum.eq(1)) problems.push(`${r.id}: pesos somam ${sum.toString()}, devem somar exatamente 1.`);
      if (Object.keys(r.weights).length < 1) problems.push(`${r.id}: sem destinos.`);
    }
    if (r.type === "driver" && Object.keys(r.driver).length < 1) problems.push(`${r.id}: driver sem destinos.`);
  }
  const mapIds = new Set<string>();
  for (const m of rs.mappings) {
    if (mapIds.has(m.id)) problems.push(`Tabela duplicada: ${m.id}.`);
    mapIds.add(m.id);
  }
  if (problems.length) throw new RuleSetError(problems);
  return rs;
}

function matches(rule: Rule, row: CostRow) {
  return Object.entries(rule.match).every(([k, v]) => {
    const actual = row.dims[k];
    if (actual === undefined) return false;
    return Array.isArray(v) ? v.includes(actual) : v === actual;
  });
}

/**
 * Divide `amount` entre destinos proporcionalmente aos pesos, com `precision`
 * casas, pelo método do maior resto (determinístico, desempate por nome do destino).
 * A soma das partes é sempre igual a `amount` arredondado.
 */
export function split(amount: Decimal, weights: [string, Decimal][], precision: number): { parts: [string, Decimal][]; adjustment: Decimal } {
  const total = weights.reduce((a, [, w]) => a.plus(w), new Decimal(0));
  const unit = new Decimal(1).div(new Decimal(10).pow(precision));
  const sorted = [...weights].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const exact = sorted.map(([t, w]) => [t, amount.mul(w).div(total)] as [string, Decimal]);
  const floor = exact.map(([t, v]) => [t, v.toDecimalPlaces(precision, Decimal.ROUND_DOWN)] as [string, Decimal]);
  let rest = amount.toDecimalPlaces(precision, Decimal.ROUND_HALF_EVEN).minus(floor.reduce((a, [, v]) => a.plus(v), new Decimal(0)));
  const order = exact
    .map(([t, v], i) => ({ i, t, rem: v.minus(floor[i][1]).abs() }))
    .sort((a, b) => (b.rem.cmp(a.rem) !== 0 ? b.rem.cmp(a.rem) : a.t < b.t ? -1 : 1));
  const step = rest.isNegative() ? unit.neg() : unit;
  let k = 0;
  while (!rest.isZero() && order.length) {
    const idx = order[k % order.length].i;
    floor[idx][1] = floor[idx][1].plus(step);
    rest = rest.minus(step);
    k++;
  }
  const adjustment = amount.minus(amount.toDecimalPlaces(precision, Decimal.ROUND_HALF_EVEN));
  return { parts: floor, adjustment };
}

export function allocate(datasetInput: unknown, ruleSetInput: unknown): AllocationResult {
  const dataset = datasetSchema.parse(datasetInput);
  const rs = validateRuleSet(ruleSetInput);
  const rowIds = new Set<string>();
  for (const r of dataset.rows) {
    if (rowIds.has(r.id)) throw new RuleSetError([`Linha duplicada no conjunto: ${r.id}.`]);
    rowIds.add(r.id);
  }
  const rules = [...rs.rules].sort((a, b) => a.priority - b.priority || (a.id < b.id ? -1 : 1));
  const tables = new Map(rs.mappings.map((m) => [m.id, m]));
  const allocations: Allocation[] = [];
  const conflicts: Conflict[] = [];
  const unallocatedReasons: { rowId: string; reason: string }[] = [];
  const P = rs.precision;

  for (const row of dataset.rows) {
    const amount = new Decimal(row.amount);
    const hits = rules.filter((r) => matches(r, row));
    const top = hits.filter((r) => r.priority === hits[0]?.priority);
    if (top.length > 1)
      conflicts.push({ rowId: row.id, ruleIds: top.map((r) => r.id), resolution: `Mesma prioridade; aplicada ${top[0].id} (ordem alfabética do id). Revise as prioridades.` });
    const rule = hits[0];
    const push = (t: string, v: Decimal, explanation: string, ruleId?: string) =>
      allocations.push({ rowId: row.id, period: row.period, currency: row.currency, target: t, amount: v.toFixed(P), ruleId, explanation });
    const unallocated = (reason: string) => {
      push(UNALLOCATED, amount.toDecimalPlaces(P, Decimal.ROUND_HALF_EVEN), reason);
      unallocatedReasons.push({ rowId: row.id, reason });
    };
    if (!rule) {
      unallocated("Nenhuma regra corresponde às dimensões da linha.");
      continue;
    }
    let weights: [string, Decimal][] = [];
    let why = "";
    switch (rule.type) {
      case "direct":
        weights = [[rule.target, new Decimal(1)]];
        why = `Associação direta (${rule.id}).`;
        break;
      case "mapping": {
        const table = tables.get(rule.table)!;
        const key = row.dims[rule.dimension];
        const mapped = key !== undefined ? table.entries[key] : undefined;
        if (!mapped) {
          unallocated(`Mapeamento ${table.id}@${table.version} não tem entrada para ${rule.dimension}="${key ?? "(ausente)"}".`);
          continue;
        }
        weights = [[mapped, new Decimal(1)]];
        why = `Tabela ${table.id}@${table.version}: ${rule.dimension}="${key}" → ${mapped} (${rule.id}).`;
        break;
      }
      case "weights":
        weights = Object.entries(rule.weights).map(([t, w]) => [t, new Decimal(w)]);
        why = `Rateio por pesos ${Object.entries(rule.weights).map(([t, w]) => `${t}=${w}`).join(", ")} (${rule.id}).`;
        break;
      case "driver":
        weights = Object.entries(rule.driver).map(([t, w]) => [t, new Decimal(w)]);
        why = `Proporcional ao driver "${rule.driverName}" (${Object.entries(rule.driver).map(([t, w]) => `${t}=${w}`).join(", ")}) (${rule.id}).`;
        break;
    }
    const { parts, adjustment } = split(amount, weights, P);
    const note = adjustment.isZero() ? "" : ` Arredondamento de ${adjustment.toString()} ${row.currency} registrado como resíduo.`;
    for (const [t, v] of parts) push(t, v, why + note, rule.id);
  }

  // totais e conservação por moeda/período
  const key = (c: string, p: string) => `${c}|${p}`;
  const totals = new Map<string, { input: Decimal; allocated: Decimal; unallocated: Decimal }>();
  const get = (c: string, p: string) => {
    const k = key(c, p);
    if (!totals.has(k)) totals.set(k, { input: new Decimal(0), allocated: new Decimal(0), unallocated: new Decimal(0) });
    return totals.get(k)!;
  };
  for (const r of dataset.rows) get(r.currency, r.period).input = get(r.currency, r.period).input.plus(r.amount);
  const byTargetMap = new Map<string, Decimal>();
  for (const a of allocations) {
    const t = get(a.currency, a.period);
    if (a.target === UNALLOCATED) t.unallocated = t.unallocated.plus(a.amount);
    else t.allocated = t.allocated.plus(a.amount);
    const k = `${a.target}|${a.currency}|${a.period}`;
    byTargetMap.set(k, (byTargetMap.get(k) || new Decimal(0)).plus(a.amount));
  }
  const roundedInput = new Map<string, Decimal>();
  for (const r of dataset.rows) {
    const k = key(r.currency, r.period);
    roundedInput.set(k, (roundedInput.get(k) || new Decimal(0)).plus(new Decimal(r.amount).toDecimalPlaces(P, Decimal.ROUND_HALF_EVEN)));
  }
  const totalsOut: Totals[] = [...totals.entries()]
    .sort(([a], [b]) => {
      const [ca, pa] = a.split("|"), [cb, pb] = b.split("|");
      return pa < pb ? -1 : pa > pb ? 1 : ca < cb ? -1 : ca > cb ? 1 : 0;
    })
    .map(([k, v]) => {
      const [currency, period] = k.split("|");
      const rounded = roundedInput.get(k)!;
      return {
        currency,
        period,
        input: v.input.toString(),
        allocated: v.allocated.toFixed(P),
        unallocated: v.unallocated.toFixed(P),
        // resíduo explícito: diferença entre a entrada exata e a soma das linhas na precisão
        roundingResidual: v.input.minus(rounded).toString(),
        // conservação: alocado + não alocado = entrada (na precisão), sem sobra nem falta
        conserved: v.allocated.plus(v.unallocated).eq(rounded),
      };
    });

  return {
    schemaVersion: "0.1.0",
    datasetDigest: digestOf(dataset),
    ruleSetDigest: digestOf(rs),
    ruleSet: { id: rs.id, version: rs.version, official: false },
    allocations,
    conflicts,
    totals: totalsOut,
    byTarget: [...byTargetMap.entries()]
      .map(([k, v]) => {
        const [t, currency, period] = k.split("|");
        return { target: t, currency, period, amount: v.toFixed(P) };
      })
      .sort((a, b) => (a.period + a.currency + a.target < b.period + b.currency + b.target ? -1 : 1)),
    unallocatedReasons,
    suggestions: suggest(dataset, allocations, rs),
  };
}

/** Regras candidatas para o não alocado: só aponta dimensões presentes; não inventa destino. */
function suggest(dataset: Dataset, allocations: Allocation[], rs: RuleSet): Suggestion[] {
  const unalloc = new Set(allocations.filter((a) => a.target === UNALLOCATED).map((a) => a.rowId));
  const groups = new Map<string, { rows: number; amounts: Map<string, Decimal> }>();
  for (const row of dataset.rows.filter((r) => unalloc.has(r.id))) {
    for (const [dim, value] of Object.entries(row.dims)) {
      const k = `${dim}=${value}`;
      const g = groups.get(k) || { rows: 0, amounts: new Map() };
      g.rows++;
      g.amounts.set(row.currency, (g.amounts.get(row.currency) || new Decimal(0)).plus(row.amount));
      groups.set(k, g);
    }
  }
  const mappedDims = new Set(rs.rules.filter((r) => r.type === "mapping").map((r) => (r as any).dimension));
  return [...groups.entries()]
    .sort((a, b) => b[1].rows - a[1].rows || (a[0] < b[0] ? -1 : 1))
    .slice(0, 20)
    .map(([k, g]) => {
      const [dimension, value] = k.split("=");
      return {
        dimension,
        value,
        rows: g.rows,
        amountByCurrency: Object.fromEntries([...g.amounts.entries()].map(([c, v]) => [c, v.toFixed(rs.precision)])),
        note: mappedDims.has(dimension)
          ? `Acrescente "${value}" à tabela de mapeamento de ${dimension} (destino a definir por quem tem a regra oficial).`
          : `Considere uma regra por ${dimension}="${value}". O destino não é inferido.`,
      };
    });
}

/** Cenário atual × proposto: diferença por destino, moeda e período. */
export function compareScenarios(dataset: unknown, current: unknown, proposed: unknown) {
  const a = allocate(dataset, current);
  const b = allocate(dataset, proposed);
  const map = (r: AllocationResult) => new Map(r.byTarget.map((x) => [`${x.target}|${x.currency}|${x.period}`, new Decimal(x.amount)]));
  const ma = map(a), mb = map(b);
  const keys = [...new Set([...ma.keys(), ...mb.keys()])].sort();
  const diff = keys
    .map((k) => {
      const [target, currency, period] = k.split("|");
      const before = ma.get(k) || new Decimal(0), after = mb.get(k) || new Decimal(0);
      return { target, currency, period, current: before.toFixed(2), proposed: after.toFixed(2), delta: after.minus(before).toFixed(2) };
    })
    .filter((d) => d.delta !== "0.00");
  return { current: a, proposed: b, diff, uncertainty: [...b.conflicts.map((c) => `Conflito em ${c.rowId}: ${c.ruleIds.join(", ")}`), ...b.unallocatedReasons.slice(0, 50).map((u) => `${u.rowId}: ${u.reason}`)] };
}
