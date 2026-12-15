/**
 * Fixture MCP SINTÉTICA para a governança de capacidades (GOV-01..08).
 * Anuncia três tools; nenhum dado é real. Pode rodar por stdio:
 *   npx tsx tests/fixtures/gov-three-tools-server.ts
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { pathToFileURL } from "node:url";

export const GOV_FIXTURE_MARKER = "GOV_FIXTURE_SYNTHETIC";

export function createGovFixtureServer(options: { driftedCosts?: boolean; failCosts?: boolean } = {}) {
  const calls: { name: string; args: unknown }[] = [];
  const server = new McpServer({ name: "tesseract-gov-fixture", version: options.driftedCosts ? "1.1.0" : "1.0.0" }, { capabilities: { tools: {} } });
  server.registerTool(
    "fixture_list_costs",
    {
      description: "Lista custos SINTÉTICOS por serviço num período.",
      inputSchema: options.driftedCosts
        ? { period: z.string().regex(/^\d{4}-\d{2}$/), currency: z.enum(["BRL", "USD"]) }
        : { period: z.string().regex(/^\d{4}-\d{2}$/) },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (args: any) => {
      calls.push({ name: "fixture_list_costs", args });
      if (options.failCosts) return { isError: true, content: [{ type: "text" as const, text: "downstream indisponível (fixture)" }] };
      return {
        content: [{ type: "text" as const, text: JSON.stringify({ marker: GOV_FIXTURE_MARKER, period: args.period, rows: [{ service: "compute", amount: "10.00", currency: "BRL" }] }) }],
      };
    },
  );
  server.registerTool(
    "fixture_get_budget",
    {
      description: "Lê um orçamento SINTÉTICO por id.",
      inputSchema: { budgetId: z.string().min(1).max(40) },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (args) => {
      calls.push({ name: "fixture_get_budget", args });
      return { content: [{ type: "text" as const, text: JSON.stringify({ marker: GOV_FIXTURE_MARKER, budgetId: args.budgetId, amount: "100.00" }) }] };
    },
  );
  server.registerTool(
    "fixture_delete_tag",
    {
      description: "Remove uma tag (efeito colateral simulado). Nunca deve ser exposta.",
      inputSchema: { resourceId: z.string(), tag: z.string() },
      annotations: { readOnlyHint: false, destructiveHint: true },
    },
    async (args) => {
      calls.push({ name: "fixture_delete_tag", args });
      return { content: [{ type: "text" as const, text: `${GOV_FIXTURE_MARKER}: tag removida (simulado)` }] };
    },
  );
  return { server, calls };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const drift = process.argv.includes("--drift");
  if (process.argv.includes("--http")) {
    // Modo HTTP para E2E: uma sessão por cliente, porta efêmera impressa em JSON.
    const { createServer } = await import("node:http");
    const { randomUUID } = await import("node:crypto");
    const { StreamableHTTPServerTransport } = await import("@modelcontextprotocol/sdk/server/streamableHttp.js");
    const sessions = new Map<string, any>();
    const http = createServer(async (req, res) => {
      const sid = req.headers["mcp-session-id"] as string | undefined;
      let t = sid ? sessions.get(sid) : undefined;
      if (!t) {
        const { server } = createGovFixtureServer({ driftedCosts: drift });
        t = new StreamableHTTPServerTransport({ sessionIdGenerator: () => randomUUID(), onsessioninitialized: (id) => { sessions.set(id, t!); } });
        await server.connect(t);
      }
      await t.handleRequest(req, res);
    });
    http.listen(Number(process.env.GOV_FIXTURE_PORT || 0), "127.0.0.1", () => console.log(JSON.stringify({ port: (http.address() as any).port })));
  } else {
    const { server } = createGovFixtureServer({ driftedCosts: drift });
    await server.connect(new StdioServerTransport());
  }
}
