/**
 * Serialização canônica e digest (ADR-002 / SPEC-GOV §4).
 *
 * Algoritmo, para implementação em qualquer linguagem:
 * 1. Objetos: chaves ordenadas por unidade de código UTF-16 (ordem padrão de
 *    `Array.prototype.sort` em JavaScript); pares `"chave":valor` separados por
 *    vírgula, sem espaços.
 * 2. Arrays: ordem preservada, sem espaços.
 * 3. Strings: escape idêntico ao `JSON.stringify` do ECMAScript.
 * 4. Números: forma do `JSON.stringify` (NaN e Infinity são proibidos).
 * 5. `true`, `false`, `null` literais. `undefined` e funções são proibidos.
 * 6. Digest: SHA-256 dos bytes UTF-8 da serialização, em hexadecimal minúsculo,
 *    prefixado por `sha256:`.
 * Vetores de conformidade: capabilities/examples/conformance/vectors.json.
 */
import { createHash } from "node:crypto";

export function canonicalize(value: unknown): string {
  if (value === null) return "null";
  switch (typeof value) {
    case "boolean":
      return value ? "true" : "false";
    case "number":
      if (!Number.isFinite(value)) throw new Error("Número não finito não é serializável de forma canônica.");
      return JSON.stringify(value);
    case "string":
      return JSON.stringify(value);
    case "object": {
      if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
      const entries = Object.keys(value as object)
        .sort()
        .map((k) => {
          const v = (value as Record<string, unknown>)[k];
          if (v === undefined) throw new Error(`Valor indefinido em "${k}".`);
          return `${JSON.stringify(k)}:${canonicalize(v)}`;
        });
      return `{${entries.join(",")}}`;
    }
    default:
      throw new Error(`Tipo ${typeof value} não é JSON.`);
  }
}

export function digest(value: unknown): string {
  return "sha256:" + createHash("sha256").update(canonicalize(value), "utf8").digest("hex");
}

/** Digest de bytes brutos (arquivos não JSON, como README). */
export function digestBytes(bytes: Uint8Array | string): string {
  return "sha256:" + createHash("sha256").update(bytes).digest("hex");
}
