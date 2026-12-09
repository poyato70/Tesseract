import { track } from "./activity.js";
import type {
  Scope,
  CostQuery,
  CostResult,
  BudgetStatus,
  BenefitAnalysis,
  Subscription,
  DateRange,
  ChatEvent,
} from "../shared/contracts.js";
let csrf = "";
export class ManageRequestError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ManageRequestError";
  }
}
let dataSource: { source: "api" | "mcp"; mcpConnectionId?: string } = {
  source: "api",
};
export function selectDataSource(value: typeof dataSource) {
  dataSource = value;
}
export async function manageRequest<T = any>(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const send = () => fetch("/api" + path, {
    signal,
    method,
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      "X-CSRF-Token": csrf,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const r = method === "GET" ? await send() : await track(send());
  const result = await r.json();
  if (!r.ok)
    throw new ManageRequestError(
      (result.message || "A operação falhou.") +
        (result.requestId ? ` [operação ${result.requestId}]` : ""),
      result.code || "request_failed",
      r.status,
    );
  return result;
}
export type Bootstrap = {
  activeAccessId?: string;
  principalKind?: "user" | "application";
  loginError?: { code: string; message: string };
  csrf: string;
  authenticated: boolean;
  tenantId: string;
  clientId: string;
  configured: boolean;
  period: DateRange;
};
async function request<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const send = () => fetch("/api" + path, {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    headers:
      body === undefined
        ? {}
        : {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrf,
            "X-Data-Source": dataSource.source,
            "X-Mcp-Connection": dataSource.mcpConnectionId || "",
          },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
  const r = body === undefined ? await send() : await track(send());
  const result = await r.json();
  if (!r.ok) throw new Error(result.message || "Não foi possível consultar.");
  return result;
}
export const api = {
  forecast: (
    q: import("../shared/forecast.js").ForecastQuery,
    signal?: AbortSignal,
  ) =>
    request<import("../shared/forecast.js").ForecastResult>(
      "/forecast/query",
      q,
      signal,
    ),
  async bootstrap() {
    const b = await request<Bootstrap>("/bootstrap");
    csrf = b.csrf;
    return b;
  },
  config: (tenantId: string, clientId: string) =>
    request("/config", { tenantId, clientId }),
  login: () => request<{ url: string }>("/auth/login", {}),
  logout: () => request("/auth/logout", {}),
  subscriptions: (signal?: AbortSignal) =>
    request<Subscription[]>("/subscriptions", undefined, signal),
  groups: (id: string, signal?: AbortSignal) =>
    request<string[]>(
      "/resource-groups?subscriptionId=" + encodeURIComponent(id),
      undefined,
      signal,
    ),
  queryCosts: (q: CostQuery, signal?: AbortSignal) =>
    request<CostResult>("/costs/query", q, signal),
  compare: (q: CostQuery, signal?: AbortSignal) =>
    request<{
      comparison: { currency: string; delta: string; percent: string | null }[];
      warnings?: string[];
    }>("/costs/compare", q, signal),
  getBudgets: (scope: Scope, signal?: AbortSignal) =>
    request<BudgetStatus>("/budgets/query", scope, signal),
  getBudgetLocks: (scope: Scope, showAll: boolean, signal?: AbortSignal) =>
    request<import("../shared/contracts.js").BudgetLocks>(
      "/budgets/locks",
      { scope, showAll },
      signal,
    ),
  analyzeBenefits: (
    scope: Scope,
    kind: BenefitAnalysis["kind"],
    signal?: AbortSignal,
  ) => request<BenefitAnalysis>("/benefits/query", { scope, kind }, signal),
  chatStatus: () =>
    request<{ available: boolean; message: string }>("/chat/status"),
  async ask(
    input: {
      message: string;
      scope?: Scope;
      basis: CostQuery["basis"];
      consent: true;
      runtime?: "copilot" | "agent";
      agentId?: string;
      selection?: import("../shared/connections.js").DataSelection;
    },
    emit: (e: ChatEvent) => void,
    signal?: AbortSignal,
  ) {
    const r = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrf,
        "X-Data-Source": dataSource.source,
      },
      body: JSON.stringify(input),
      signal,
    });
    if (!r.ok) {
      const b = await r.json();
      throw new Error(b.message || "Chat indisponível.");
    }
    const reader = r.body!.getReader(),
      decoder = new TextDecoder();
    let pending = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      pending += decoder.decode(value, { stream: true });
      const lines = pending.split("\n");
      pending = lines.pop()!;
      for (const line of lines) if (line) emit(JSON.parse(line));
    }
  },
};
export function money(amount: string, currency: string) {
  try {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(Number(amount));
  } catch {
    return `${currency} ${amount}`;
  }
}

/** POST com CSRF que devolve um arquivo (ZIP, JSON, Markdown) e dispara o download. */
export async function downloadRequest(path: string, body: unknown, fallbackName: string, method: "POST" | "GET" = "POST") {
  const r = await track(
    fetch("/api" + path, {
      method,
      credentials: "same-origin",
      headers: method === "POST" ? { "Content-Type": "application/json", "X-CSRF-Token": csrf } : {},
      body: method === "POST" ? JSON.stringify(body ?? {}) : undefined,
    }),
  );
  if (!r.ok) {
    const result = await r.json().catch(() => ({}));
    throw new ManageRequestError(result.message || "Não foi possível gerar o arquivo.", result.code || "request_failed", r.status);
  }
  const name = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") || "")?.[1] || fallbackName;
  const url = URL.createObjectURL(await r.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return name;
}
