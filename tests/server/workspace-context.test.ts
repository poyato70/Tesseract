import Fastify from "fastify";
import { describe, expect, it } from "vitest";
import { DeterministicTestStub, UnconfiguredAiProvider } from "../../src/server/ai/provider.js";
import { registerAiRoutes } from "../../src/server/ai/routes.js";
import { redact, sanitizeWorkspaceContext } from "../../src/server/ai/workspace-context.js";

const ctx = { version: 1, route: { page: "home", title: "Mapa", crumbs: ["Home", "Explorar", "Mapa"] } };

describe("WorkspaceContext v1 (ADR-008)", () => {
  it("remove segredos e limita tamanhos", () => {
    expect(redact("Authorization: Bearer abc.def.ghi")).not.toMatch(/abc\.def/);
    expect(redact("client_secret=Xy8Q~supersecretvalue")).toContain("[removido]");
    expect(redact("-----BEGIN PRIVATE KEY-----\nAAA\n-----END PRIVATE KEY-----")).toBe("[removido]");
    expect(redact("x".repeat(999)).length).toBe(200);
  });
  it("descarta campos desconhecidos e rejeita contexto inválido", () => {
    const out = sanitizeWorkspaceContext({ ...ctx, payload: { token: "t" }, question: "token=abc123 o que é isto?" }) as any;
    expect(out.payload).toBeUndefined();
    expect(out.question).not.toContain("abc123");
    expect(() => sanitizeWorkspaceContext({ version: 2 })).toThrow();
  });
  it("sem provedor configurado responde 503 em vez de simular", async () => {
    const app = Fastify();
    registerAiRoutes(app, { session: () => ({}), provider: new UnconfiguredAiProvider() });
    const r = await app.inject({ method: "POST", url: "/api/ai/explain", payload: { context: ctx } });
    expect(r.statusCode).toBe(503);
  });
  it("com provedor envia só o contexto reduzido", async () => {
    const app = Fastify();
    registerAiRoutes(app, { session: () => ({}), provider: new DeterministicTestStub() });
    const r = await app.inject({ method: "POST", url: "/api/ai/explain", payload: { context: { ...ctx, secret: "s" } } });
    expect(r.statusCode).toBe(200);
    expect(r.json().text).toContain("explain-context");
    expect(JSON.stringify(r.json().context)).not.toContain("secret");
  });
});
