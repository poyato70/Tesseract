/**
 * WorkspaceContext v1 (ADR-008). O cliente descreve onde o usuário está; o
 * servidor só aceita campos conhecidos, limita tamanhos e remove qualquer coisa
 * com cara de segredo antes de entregar ao provedor de IA.
 */
export type WorkspaceContextV1 = {
  version: 1;
  route: { page: string; title: string; crumbs: string[] };
  selection?: { kind: string; label: string; state?: string };
  recent?: { source: string; operation: string; status: string }[];
  question?: string;
};

const SECRET = [
  /bearer\s+[a-z0-9._~+/=-]+/gi,
  /eyJ[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]+/g,
  /-----BEGIN [^-]+-----[\s\S]*?-----END [^-]+-----/g,
  /\b(client[_-]?secret|password|senha|api[_-]?key|token|secret|authorization|cookie)\b\s*[:=]\s*\S+/gi,
  /\b[A-Za-z0-9~_.-]{3}8Q~[A-Za-z0-9~_.-]{30,}\b/g,
  /\b[a-f0-9]{40,}\b/gi,
];

export function redact(text: string, max = 200): string {
  let s = String(text ?? "");
  for (const re of SECRET) s = s.replace(re, "[removido]");
  return s.replace(/[\u0000-\u001f]/g, " ").slice(0, max);
}

/** Valida e reduz o contexto. Lança em entrada inválida. */
export function sanitizeWorkspaceContext(raw: unknown): WorkspaceContextV1 {
  const r = (raw || {}) as Record<string, any>;
  if (r.version !== 1 || !r.route || typeof r.route.page !== "string") throw Object.assign(new Error("Contexto inválido."), { statusCode: 400 });
  const out: WorkspaceContextV1 = {
    version: 1,
    route: {
      page: redact(r.route.page, 60),
      title: redact(r.route.title, 120),
      crumbs: (Array.isArray(r.route.crumbs) ? r.route.crumbs : []).slice(0, 6).map((c: unknown) => redact(String(c), 80)),
    },
  };
  if (r.selection && typeof r.selection.kind === "string")
    out.selection = { kind: redact(r.selection.kind, 40), label: redact(r.selection.label, 120), state: r.selection.state ? redact(r.selection.state, 60) : undefined };
  if (Array.isArray(r.recent))
    out.recent = r.recent.slice(-8).map((e: any) => ({ source: redact(e?.source, 60), operation: redact(e?.operation, 80), status: redact(e?.status, 40) }));
  if (typeof r.question === "string" && r.question.trim()) out.question = redact(r.question, 500);
  return out;
}
