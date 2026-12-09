/**
 * Importação CSV local validada para o Advisor de alocação.
 * Colunas obrigatórias: id, period (AAAA-MM), currency (ISO 4217), amount.
 * Demais colunas viram dimensões. Separador `,` ou `;` (detectado no cabeçalho).
 * Com `;`, aceita vírgula decimal (1234,56). Nada é avaliado como fórmula.
 */
import { datasetSchema, type Dataset } from "./engine.js";

export class CsvError extends Error {}

function parseLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  if (quoted) throw new CsvError("Aspas não fechadas.");
  out.push(cur);
  return out.map((v) => v.trim());
}

export function parseCostCsv(text: string, origin: Dataset["origin"] = "imported", maxRows = 200_000): Dataset {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim() !== "");
  if (!lines.length) throw new CsvError("CSV vazio.");
  const sep = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ";" : ",";
  const header = parseLine(lines[0], sep).map((h) => h.trim());
  for (const req of ["id", "period", "currency", "amount"]) if (!header.includes(req)) throw new CsvError(`Coluna obrigatória ausente: ${req}.`);
  if (new Set(header).size !== header.length) throw new CsvError("Cabeçalho com colunas repetidas.");
  if (lines.length - 1 > maxRows) throw new CsvError(`Mais de ${maxRows} linhas.`);
  const rows = lines.slice(1).map((line, n) => {
    const cells = parseLine(line, sep);
    if (cells.length !== header.length) throw new CsvError(`Linha ${n + 2}: ${cells.length} colunas, esperado ${header.length}.`);
    const rec = Object.fromEntries(header.map((h, i) => [h, cells[i]]));
    let amount = rec.amount;
    if (sep === ";" && /^-?\d{1,3}(\.\d{3})*,\d+$|^-?\d+,\d+$/.test(amount)) amount = amount.replace(/\./g, "").replace(",", ".");
    const dims = Object.fromEntries(header.filter((h) => !["id", "period", "currency", "amount"].includes(h) && rec[h] !== "").map((h) => [h, rec[h]]));
    return { id: rec.id, period: rec.period, currency: rec.currency.toUpperCase(), amount, dims };
  });
  const parsed = datasetSchema.safeParse({ schemaVersion: "0.1.0", origin, rows });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const rowIndex = typeof issue.path[1] === "number" ? issue.path[1] + 2 : undefined;
    throw new CsvError(`${rowIndex ? `Linha ${rowIndex}: ` : ""}${issue.path.slice(2).join(".")} ${issue.message}`);
  }
  return parsed.data;
}
