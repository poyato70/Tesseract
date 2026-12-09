#!/usr/bin/env node
/**
 * CLI de pacotes de capacidade — funciona com o Tesseract desligado, sem sessão e
 * sem LLM. Mesma lógica usada pela interface (src/capabilities/package.ts).
 *
 *   capability validate <pasta|zip>                       estrutura + integridade + segurança
 *   capability verify   <pasta|zip> --policy <arq.json> [--now <iso>]   + admissibilidade
 *   capability assemble <pasta>                           preenche contractDigest de pacote montado à mão
 *   capability digest   <arquivo.json>                    digest canônico de um JSON
 *   capability zip      <pasta> <saida.zip>               empacota sem compressão (determinístico)
 *
 * Saída: relatório legível; código 0 = aprovado, 1 = reprovado, 2 = uso incorreto.
 */
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { assemble, digest, validatePackage, verifyAdmission, type Report } from "./package.js";
import { readPackage, writePackageDir, writePackageZip } from "./files.js";

function print(report: Report, json: boolean) {
  if (json) return console.log(JSON.stringify(report, null, 2));
  console.log(`Resultado: ${report.ok ? "APROVADO" : "REPROVADO"}`);
  if (report.manifestDigest) console.log(`Digest do manifesto: ${report.manifestDigest}`);
  for (const [stage, ok] of Object.entries(report.stages)) console.log(`  ${stage.padEnd(12)} ${ok ? "ok" : "falhou"}`);
  for (const f of report.findings) console.log(`  [${f.level}] ${f.stage} · ${f.path}: ${f.message}`);
  console.log("Digest não é assinatura nem aprovação corporativa.");
}

export function main(argv: string[]): number {
  const [cmd, target, ...rest] = argv;
  const flag = (name: string) => {
    const i = rest.indexOf(name);
    return i >= 0 ? rest[i + 1] : undefined;
  };
  const json = rest.includes("--json");
  try {
    switch (cmd) {
      case "validate": {
        if (!target) break;
        const r = validatePackage(readPackage(target));
        print(r, json);
        return r.ok ? 0 : 1;
      }
      case "verify": {
        const policyPath = flag("--policy");
        if (!target || !policyPath) break;
        const now = flag("--now") ? new Date(flag("--now")!) : new Date();
        const r = verifyAdmission(readPackage(target), JSON.parse(readFileSync(policyPath, "utf8")), now);
        print(r, json);
        return r.ok ? 0 : 1;
      }
      case "assemble": {
        if (!target) break;
        writePackageDir(target, assemble(readPackage(target)));
        console.log("contractDigest preenchidos. Rode `validate` em seguida.");
        return 0;
      }
      case "digest": {
        if (!target) break;
        console.log(digest(JSON.parse(readFileSync(target, "utf8"))));
        return 0;
      }
      case "zip": {
        const out = rest[0];
        if (!target || !out) break;
        writePackageZip(out, readPackage(target), basename(target.replace(/[\\/]+$/, "")));
        console.log(`Gerado: ${out}`);
        return 0;
      }
    }
  } catch (e: any) {
    console.error(`Erro: ${e?.message || e}`);
    return 1;
  }
  console.error("Uso: capability <validate|verify|assemble|digest|zip> <alvo> [--policy arq.json] [--now iso] [--json]");
  return 2;
}

const invoked = process.argv[1] && /cli\.(ts|js)$/.test(process.argv[1]);
if (invoked) process.exitCode = main(process.argv.slice(2));
