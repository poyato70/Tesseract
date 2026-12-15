/** Limites de entrada para pacotes (ADR-002). Valem para CLI, servidor e consumidor. */
export const LIMITS = {
  maxDepth: 32,
  maxFileBytes: 1024 * 1024,
  maxFiles: 200,
  maxPackageBytes: 10 * 1024 * 1024,
} as const;

const ALLOWED_EXT = /\.(json|md)$/i;

/** Caminho relativo seguro dentro do pacote: sem absoluto, sem `..`, sem drive, sem barra invertida. */
export function safeRelativePath(path: string): boolean {
  if (!path || path.length > 200) return false;
  if (path.startsWith("/") || path.includes("\\") || /^[A-Za-z]:/.test(path)) return false;
  if (path.split("/").some((seg) => seg === ".." || seg === "." || seg === "")) return false;
  if (!/^[A-Za-z0-9._/-]+$/.test(path)) return false;
  return ALLOWED_EXT.test(path);
}

export function jsonDepth(value: unknown, depth = 0): number {
  if (depth > LIMITS.maxDepth + 1) return depth;
  if (value && typeof value === "object") {
    let max = depth + 1;
    for (const v of Object.values(value as object)) max = Math.max(max, jsonDepth(v, depth + 1));
    return max;
  }
  return depth;
}

/** `$ref` só pode ser local (`#...`): nada de resolução remota ou de arquivo. */
export function externalRefs(value: unknown, path = "$"): string[] {
  const out: string[] = [];
  const visit = (v: unknown, p: string) => {
    if (!v || typeof v !== "object") return;
    for (const [k, child] of Object.entries(v as object)) {
      if ((k === "$ref" || k === "$dynamicRef") && typeof child === "string" && !child.startsWith("#"))
        out.push(`${p}.${k}`);
      visit(child, `${p}.${k}`);
    }
  };
  visit(value, path);
  return out;
}

const SENSITIVE: [string, RegExp][] = [
  ["token bearer", /\bbearer\s+[a-z0-9._~+/-]{16,}/i],
  ["JWT", /\beyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{5,}/],
  ["token GitHub", /\b(ghp|gho|ghs|ghu|github_pat)_[A-Za-z0-9_]{20,}/],
  ["chave AWS", /\bAKIA[0-9A-Z]{16}\b/],
  ["assinatura SAS", /[?&]sig=[A-Za-z0-9%+/=]{20,}/],
  ["senha", /\b(password|senha|passwd|client_secret|clientsecret)\s*["']?\s*[:=]\s*["']?[^\s"',}]{4,}/i],
  ["header de autorização", /\bauthorization\s*["']?\s*:/i],
  ["chave privada", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["caminho privado Windows", /\b[A-Za-z]:\\(Users|Documents and Settings)\\/i],
  ["caminho privado Unix", /\/(home|Users)\/[A-Za-z0-9._-]+\//],
];

/** Varre todas as strings (chaves e valores) e aponta conteúdo sensível. */
export function findSensitive(value: unknown, path = "$"): { path: string; kind: string }[] {
  const hits: { path: string; kind: string }[] = [];
  const check = (s: string, p: string) => {
    for (const [kind, re] of SENSITIVE) if (re.test(s)) hits.push({ path: p, kind });
  };
  const visit = (v: unknown, p: string) => {
    if (typeof v === "string") return check(v, p);
    if (!v || typeof v !== "object") return;
    for (const [k, child] of Object.entries(v as object)) {
      check(k, `${p}.${k}`);
      visit(child, Array.isArray(v) ? `${p}[${k}]` : `${p}.${k}`);
    }
  };
  visit(value, path);
  return hits;
}
