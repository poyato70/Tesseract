/** ALLOC-01..05 (SPEC-ALLOC). Dados e regras sintéticos. */
import { describe, expect, it } from "vitest";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Decimal } from "decimal.js";
import { allocate, compareScenarios, split, UNALLOCATED, validateRuleSet, RuleSetError } from "../../src/allocation/engine.js";
import { parseCostCsv, CsvError } from "../../src/allocation/csv.js";
import { main as cli } from "../../src/allocation/cli.js";

const ex = (f: string) => new URL(`../../examples/allocation/${f}`, import.meta.url);
const data = parseCostCsv(readFileSync(ex("custos-sinteticos.csv"), "utf8"), "synthetic");
const current = JSON.parse(readFileSync(ex("regras-atuais.json"), "utf8"));
const proposed = JSON.parse(readFileSync(ex("regras-propostas.json"), "utf8"));

describe("ALLOC-01 · reprodutibilidade", () => {
  it("mesmos inputs e regras produzem o mesmo resultado, byte a byte", () => {
    expect(JSON.stringify(allocate(data, current))).toBe(JSON.stringify(allocate(structuredClone(data), structuredClone(current))));
  });
  it("ordem das regras no arquivo não muda o resultado (prioridade + id)", () => {
    const shuffled = { ...current, rules: [...current.rules].reverse() };
    expect(allocate(data, shuffled).allocations).toEqual(allocate(data, current).allocations);
  });
});

describe("ALLOC-02 · conservação e resíduos", () => {
  it("entrada = alocado + não alocado em cada moeda e período", () => {
    const r = allocate(data, current);
    expect(r.totals.map((t) => `${t.period}|${t.currency}`)).toEqual(["2026-11|BRL", "2026-11|USD", "2026-12|BRL"]);
    // rede-compartilhada 99.99 rateada 50/50: o centavo do maior resto vai para CC-100 (desempate por nome)
    expect(r.allocations.filter((a) => a.rowId === "r5").map((a) => `${a.target}=${a.amount}`)).toEqual(["CC-100=50.00", "CC-200=49.99"]);
    for (const t of r.totals) expect(t.conserved, `${t.period} ${t.currency}`).toBe(true);
    const brl = r.totals.find((t) => t.currency === "BRL" && t.period === "2026-11")!;
    expect(new Decimal(brl.allocated).plus(brl.unallocated).toFixed(2)).toBe("1728.42");
  });
  it("rateio 1/3 não perde centavos (maior resto, determinístico)", () => {
    const { parts } = split(new Decimal("100.00"), [["A", new Decimal(1)], ["B", new Decimal(1)], ["C", new Decimal(1)]], 2);
    expect(parts.map(([t, v]) => `${t}=${v.toFixed(2)}`)).toEqual(["A=33.34", "B=33.33", "C=33.33"]);
    const neg = split(new Decimal("-100.00"), [["A", new Decimal(1)], ["B", new Decimal(2)]], 2);
    expect(neg.parts.reduce((a, [, v]) => a.plus(v), new Decimal(0)).toFixed(2)).toBe("-100.00");
  });
  it("valores com mais casas que a precisão registram resíduo explícito", () => {
    const r = allocate({ schemaVersion: "0.1.0", origin: "synthetic", rows: [{ id: "x", period: "2026-11", currency: "BRL", amount: "10.005", dims: { a: "1" } }] }, { schemaVersion: "0.1.0", id: "t", version: "1", rules: [{ id: "d", type: "direct", priority: 1, match: { a: "1" }, target: "CC" }] });
    expect(r.totals[0].roundingResidual).toBe("0.005");
    expect(r.allocations[0].explanation).toMatch(/resíduo/);
  });
  it("precisão decimal: 0.1 + 0.2 é exatamente 0.30", () => {
    const r = allocate({ schemaVersion: "0.1.0", origin: "synthetic", rows: [{ id: "a", period: "2026-11", currency: "BRL", amount: "0.1", dims: { k: "v" } }, { id: "b", period: "2026-11", currency: "BRL", amount: "0.2", dims: { k: "v" } }] }, { schemaVersion: "0.1.0", id: "t", version: "1", rules: [{ id: "d", type: "direct", priority: 1, match: { k: "v" }, target: "CC" }] });
    expect(r.byTarget[0].amount).toBe("0.30");
  });
});

describe("ALLOC-03 · mapeamento ausente fica não alocado", () => {
  it("aplicação sem entrada na tabela não ganha centro de custo inventado", () => {
    const r = allocate(data, current);
    const r6 = r.allocations.filter((a) => a.rowId === "r6");
    expect(r6).toEqual([expect.objectContaining({ target: UNALLOCATED, amount: "45.00" })]);
    expect(r.unallocatedReasons.find((u) => u.rowId === "r6")!.reason).toMatch(/não tem entrada/);
    expect(r.suggestions.some((s) => s.value === "app-desconhecida" && /não é inferido|a definir/.test(s.note))).toBe(true);
  });
  it("conflito de mesma prioridade é sinalizado e resolvido de forma determinística", () => {
    const rs = { ...current, rules: [...current.rules, { id: "outra-tag", type: "direct", priority: 10, match: { costCenterTag: "CC-100" }, target: "CC-999" }] };
    const r = allocate(data, rs);
    expect(r.conflicts.find((c) => c.rowId === "r1")!.ruleIds).toEqual(["outra-tag", "tag-direta"]);
  });
  it("regras inválidas são recusadas: pesos, duplicatas, tabela inexistente, regra 'oficial'", () => {
    expect(() => validateRuleSet({ ...current, rules: [{ id: "w", type: "weights", priority: 1, weights: { A: "0.5", B: "0.4" } }] })).toThrow(RuleSetError);
    expect(() => validateRuleSet({ ...current, rules: [current.rules[0], current.rules[0]] })).toThrow(/duplicada/);
    expect(() => validateRuleSet({ ...current, mappings: [] })).toThrow(/não existe/);
    expect(() => validateRuleSet({ ...current, official: true })).toThrow();
    expect(() => validateRuleSet({ ...current, rules: [{ id: "x", type: "eval", priority: 1, code: "1+1" }] })).toThrow();
  });
  it("CSV inválido é recusado com a linha do problema", () => {
    expect(() => parseCostCsv("id,period,currency,amount\nx,2026-13,BRL,1")).toThrow(CsvError);
    expect(() => parseCostCsv("id,period,currency\nx,2026-11,BRL")).toThrow(/amount/);
    expect(() => parseCostCsv('id,period,currency,amount\nx,2026-11,BRL,"=1+1"')).toThrow(/Linha 2/);
  });
});

describe("ALLOC-04 · simulação não escreve em fonte", () => {
  it("compara atual × proposto e só devolve dados; entradas ficam intactas", () => {
    const before = JSON.stringify([data, current, proposed]);
    const c = compareScenarios(data, current, proposed);
    expect(JSON.stringify([data, current, proposed])).toBe(before);
    expect(c.diff).toEqual([
      { target: "CC-100", currency: "BRL", period: "2026-11", current: "1383.33", proposed: "1363.33", delta: "-20.00" },
      { target: "CC-200", currency: "BRL", period: "2026-11", current: "300.09", proposed: "320.09", delta: "20.00" },
    ]);
    expect(c.uncertainty.some((u) => u.includes("r6"))).toBe(true);
  });
});

describe("ALLOC-05 · executável sem Tesseract e sem LLM", () => {
  it("a CLI reproduz o cálculo a partir dos arquivos", () => {
    const out = join(mkdtempSync(join(tmpdir(), "alloc-")), "r.json");
    expect(cli(["run", "--data", fileURLToPath(ex("custos-sinteticos.csv")), "--rules", fileURLToPath(ex("regras-atuais.json")), "--out", out])).toBe(0);
    const r = JSON.parse(readFileSync(out, "utf8"));
    expect(r.ruleSet.official).toBe(false);
    const imported = parseCostCsv(readFileSync(ex("custos-sinteticos.csv"), "utf8"), "imported");
    expect(r).toEqual(JSON.parse(JSON.stringify(allocate(imported, current))));
  });
});
