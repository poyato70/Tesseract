/**
 * Validadores JSON Schema (draft 2020-12) dos artefatos do pacote. Os schemas são
 * lidos de capabilities/schemas — o mesmo arquivo que outra implementação usaria.
 * Nenhuma referência remota é resolvida (`loadSchema` não é configurado).
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020Module from "ajv/dist/2020.js";
import addFormatsModule from "ajv-formats";

const Ajv2020 = (Ajv2020Module as any).default ?? Ajv2020Module;
const addFormats = (addFormatsModule as any).default ?? addFormatsModule;

/** src/capabilities e dist/capabilities ficam à mesma profundidade da raiz. */
export const SCHEMA_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "capabilities", "schemas");

export type SchemaName = "capability-package" | "tool-contract" | "policy" | "evidence" | "admission-policy";

const files: Record<SchemaName, string> = {
  "capability-package": "capability-package-0.1.schema.json",
  "tool-contract": "tool-contract-0.1.schema.json",
  policy: "policy-0.1.schema.json",
  evidence: "evidence-0.1.schema.json",
  "admission-policy": "admission-policy-0.1.schema.json",
};

let ajv: any;
const compiled = new Map<SchemaName, any>();

export function schemaJson(name: SchemaName) {
  return JSON.parse(readFileSync(join(SCHEMA_DIR, files[name]), "utf8"));
}

export function validator(name: SchemaName) {
  if (!ajv) {
    ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false, allowUnionTypes: true });
    addFormats(ajv);
  }
  let v = compiled.get(name);
  if (!v) {
    v = ajv.compile(schemaJson(name));
    compiled.set(name, v);
  }
  return (data: unknown): string[] =>
    v(data) ? [] : (v.errors || []).map((e: any) => `${e.instancePath || "/"} ${e.message}${e.params?.allowedValues ? ` (${e.params.allowedValues.join(", ")})` : ""}`);
}
