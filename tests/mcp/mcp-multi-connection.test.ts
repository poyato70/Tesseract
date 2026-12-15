import { it, expect, vi } from "vitest";
import { createServer } from "node:http";
import { McpRegistry } from "../../src/server/mcp/registry.js";
import { descriptor } from "../../src/server/mcp/tool-policy.js";
import { Invalidation } from "../../src/server/connections/invalidation.js";
let fixtureUrl = "";
vi.mock("../../src/server/security/endpoint-policy.js", async (original) => {
  const real = await original<any>();
  return {
    ...real,
    validateEndpoint: (url: string) =>
      real.validateEndpoint(url, false, async () => [
        { address: "150.171.110.38", family: 4 },
      ]),
    fetchBound: async (url: string, init: any) => {
      if (new URL(url).origin !== "https://mcp.management.azure.com")
        throw Error("unexpected target");
      return real.fetchBound(fixtureUrl, init, true);
    },
  };
});

it("keeps two MCP connections with the same identity alive independently (mission MCP multi-connection)", async () => {
  const scope = "/subscriptions/11111111-1111-4111-8111-111111111111";
  let inits = 0, calls = 0;
  const tool = { name: "query_costs", inputSchema: { type: "object", properties: { scope: { type: "string" } }, required: ["scope"], additionalProperties: false } };
  const server = createServer(async (req, res) => {
    let text = "";
    for await (const c of req) text += c;
    const m = text ? JSON.parse(text) : {};
    if (m.id == null) { res.writeHead(202); res.end(); return; }
    let result: any;
    if (m.method === "initialize") { inits++; result = { protocolVersion: m.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "fixture", version: "1" } }; }
    else if (m.method === "tools/list") result = { tools: [tool] };
    else { calls++; result = { content: [{ type: "text", text: "synthetic" }] }; }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ jsonrpc: "2.0", id: m.id, result }));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  fixtureUrl = `http://127.0.0.1:${(server.address() as any).port}`;
  const access = { id: "a", tenantId: "t", configurationVersion: 1 };
  const mk = (id: string) => ({ id, name: id, preset: "arm", endpoint: "https://mcp.management.azure.com", transport: "http", authMode: "delegated", accessId: "a", configurationVersion: 1, resourceContext: { scope }, approvedTools: [{ name: tool.name, schemaHash: descriptor(tool).schemaHash }] });
  const store: any = { read: async () => ({ accessProfiles: [access], mcpProfiles: [mk("advisor"), mk("full")], agentProfiles: [] }) };
  const registry = new McpRegistry(store, {} as any, { get: async () => access } as any, new Invalidation(store), { getToken: async () => "synthetic", applications: { token: vi.fn() } } as any);
  const session = new AbortController();
  const ctxFor = () => { const op = new AbortController(); return { op, ctx: { sessionId: "s", tenantId: "t", userId: "u", accessId: "a", principalKind: "user" as const, signal: AbortSignal.any([session.signal, op.signal]) } }; };
  const live = () => (registry as any).live as Map<string, any>;
  try {
    const r1 = ctxFor(), r2 = ctxFor();
    await registry.tools(r1.ctx, "advisor");
    await registry.tools(r2.ctx, "full");
    expect(live().size).toBe(2);
    // O request que criou a conexão termina/cancela: a conexão continua viva.
    r1.op.abort();
    expect(live().size).toBe(2);
    await registry.call(ctxFor().ctx, "advisor", "query_costs", { scope });
    await registry.call(ctxFor().ctx, "full", "query_costs", { scope });
    expect(calls).toBe(2);
    expect(inits).toBe(2);
    // Desconectar um não afeta o outro.
    await registry.disconnect("advisor");
    expect([...live().values()].map((l) => l.profile.id)).toEqual(["full"]);
    await registry.call(ctxFor().ctx, "full", "query_costs", { scope });
    // Reconectar o primeiro.
    await registry.tools(ctxFor().ctx, "advisor");
    expect(live().size).toBe(2);
    // Mesma identidade: retainIdentity preserva ambas; identidade diferente encerra as dependentes.
    await registry.retainIdentity("s", "a");
    expect(live().size).toBe(2);
    await registry.retainIdentity("s", "b");
    expect(live().size).toBe(0);
  } finally {
    await registry.close();
    await new Promise<void>((r) => server.close(() => r()));
  }
}, 20000);

it("isolates failures, propagates credential revocation and handles concurrent token use", async () => {
  const scope = "/subscriptions/11111111-1111-4111-8111-111111111111";
  const tool = { name: "query_costs", inputSchema: { type: "object", properties: { scope: { type: "string" } }, required: ["scope"], additionalProperties: false } };
  const server = createServer(async (req, res) => {
    let text = "";
    for await (const c of req) text += c;
    const m = text ? JSON.parse(text) : {};
    if (m.id == null) { res.writeHead(202); res.end(); return; }
    const result = m.method === "initialize"
      ? { protocolVersion: m.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "fixture", version: "1" } }
      : m.method === "tools/list" ? { tools: [tool] } : { content: [{ type: "text", text: "synthetic" }] };
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ jsonrpc: "2.0", id: m.id, result }));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  fixtureUrl = `http://127.0.0.1:${(server.address() as any).port}`;
  const access = { id: "a", tenantId: "t", configurationVersion: 1 };
  const mk = (id: string) => ({ id, name: id, preset: "arm", endpoint: "https://mcp.management.azure.com", transport: "http", authMode: "delegated", accessId: "a", configurationVersion: 1, resourceContext: { scope }, approvedTools: [{ name: tool.name, schemaHash: descriptor(tool).schemaHash }] });
  const store: any = { read: async () => ({ accessProfiles: [access], mcpProfiles: [mk("advisor"), mk("full")], agentProfiles: [] }) };
  const gate = new Invalidation(store);
  let inFlight = 0, maxInFlight = 0;
  const getToken = vi.fn(async () => { inFlight++; maxInFlight = Math.max(maxInFlight, inFlight); await new Promise((r) => setTimeout(r, 20)); inFlight--; return "synthetic"; });
  const registry = new McpRegistry(store, {} as any, { get: async () => access } as any, gate, { getToken, applications: { token: vi.fn() } } as any);
  const ctx = () => ({ sessionId: "s", tenantId: "t", userId: "u", accessId: "a", principalKind: "user" as const, signal: new AbortController().signal });
  const ids = () => [...((registry as any).live as Map<string, any>).values()].map((l) => l.profile.id).sort();
  try {
    await Promise.all([registry.tools(ctx(), "advisor"), registry.tools(ctx(), "full")]);
    // Chamadas concorrentes nas duas conexões com a mesma identidade.
    await Promise.all([
      registry.call(ctx(), "advisor", "query_costs", { scope }),
      registry.call(ctx(), "full", "query_costs", { scope }),
      registry.call(ctx(), "advisor", "query_costs", { scope }),
    ]);
    expect(maxInFlight).toBeGreaterThan(1);
    // Falha/alteração de uma conexão não afeta a outra.
    gate.changed("mcp:advisor");
    expect(ids()).toEqual(["full"]);
    await registry.call(ctx(), "full", "query_costs", { scope });
    await registry.tools(ctx(), "advisor");
    expect(ids()).toEqual(["advisor", "full"]);
    // Revogação/alteração da credencial compartilhada encerra todas as dependentes.
    gate.changed("access:a");
    expect(ids()).toEqual([]);
  } finally {
    await registry.close();
    await new Promise<void>((r) => server.close(() => r()));
  }
}, 20000);
