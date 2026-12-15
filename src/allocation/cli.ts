#!/usr/bin/env node
/**
 * CLI do Advisor de alocação — reproduz cálculos sem Tesseract e sem LLM.
 *
 *   allocation run     --data <dados.json|dados.csv> --rules <regras.json> [--out resultado.json]
 *   allocation compare --data <dados> --current <regras.json> --proposed <regras.json> [--out arq.json]
 *
 * Código 0 = conservado em todas as moedas/períodos; 1 = falha de validação ou conservação.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { allocate, compareScenarios, type Dataset } from "./engine.js";
import { parseCostCsv } from "./csv.js";

function loadData(path: string): Dataset {
  const text = readFileSync(path, "utf8");
  return path.toLowerCase().endsWith(".csv") ? parseCostCsv(text) : JSON.parse(text);
}

export function main(argv: string[]): number {
  const [cmd, ...rest] = argv;
  const flag = (n: string) => {
    const i = rest.indexOf(n);
    return i >= 0 ? rest[i + 1] : undefined;
  };
  try {
    if (cmd === "run" && flag("--data") && flag("--rules")) {
      const r = allocate(loadData(flag("--data")!), JSON.parse(readFileSync(flag("--rules")!, "utf8")));
      const out = JSON.stringify(r, null, 2);
      if (flag("--out")) writeFileSync(flag("--out")!, out);
      for (const t of r.totals)
        console.log(`${t.period} ${t.currency}: entrada ${t.input} = alocado ${t.allocated} + não alocado ${t.unallocated} → ${t.conserved ? "conservado" : "NÃO CONSERVADO"}${t.roundingResidual !== "0" ? ` (resíduo de arredondamento ${t.roundingResidual})` : ""}`);
      if (r.conflicts.length) console.log(`Conflitos: ${r.conflicts.length}`);
      console.log(`Regras ${r.ruleSet.id}@${r.ruleSet.version} (locais, não oficiais). Dados ${r.datasetDigest}.`);
      return r.totals.every((t) => t.conserved) ? 0 : 1;
    }
    if (cmd === "compare" && flag("--data") && flag("--current") && flag("--proposed")) {
      const data = loadData(flag("--data")!);
      const c = compareScenarios(data, JSON.parse(readFileSync(flag("--current")!, "utf8")), JSON.parse(readFileSync(flag("--proposed")!, "utf8")));
      if (flag("--out")) writeFileSync(flag("--out")!, JSON.stringify(c, null, 2));
      for (const d of c.diff) console.log(`${d.period} ${d.currency} ${d.target}: ${d.current} → ${d.proposed} (${d.delta})`);
      return 0;
    }
  } catch (e: any) {
    console.error(`Erro: ${e?.message || e}`);
    return 1;
  }
  console.error("Uso: allocation run --data <arq> --rules <regras.json> [--out arq] | compare --data <arq> --current <a.json> --proposed <b.json>");
  return 2;
}

if (process.argv[1] && /cli\.(ts|js)$/.test(process.argv[1]) && /allocation/.test(process.argv[1])) process.exitCode = main(process.argv.slice(2));
