/** ADR-006 / IA-01 / TESS-04 / SEC-07: fronteira de IA sem provedor inventado. */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { AI_REQUIREMENTS, DeterministicTestStub, providerFromEnv, UnconfiguredAiProvider } from "../../src/server/ai/provider.js";

describe("fronteira de IA", () => {
  it("sem rota autorizada: indisponível e complete() recusa, sem chamar nada", async () => {
    const p = providerFromEnv({});
    expect(p.state().kind).toBe("unavailable");
    await expect(p.complete({ purpose: "explain-result", input: "x", requester: "u" })).rejects.toThrow(/IA-01/);
  });
  it("rota declarada sem contrato fica em configuração pendente, listando todos os requisitos", () => {
    const s = providerFromEnv({ TESSERACT_AI_ROUTE: "hosted-agent" }).state();
    expect(s).toEqual({ kind: "pending-configuration", route: "hosted-agent", missing: [...AI_REQUIREMENTS] });
    expect(providerFromEnv({ TESSERACT_AI_ROUTE: "qualquer-outra" }).state().kind).toBe("unavailable");
  });
  it("stub de teste é rotulado e marca a saída como não confiável", async () => {
    const stub = new DeterministicTestStub();
    expect(stub.state()).toMatchObject({ kind: "test-stub" });
    const r = await stub.complete({ purpose: "compare-tools", input: "abc", requester: "u" });
    expect(r).toEqual({ text: "[stub de teste] compare-tools: 3 caracteres recebidos.", provider: "test-stub", untrusted: true });
  });
  it("código de produção não usa o stub nem chama endpoint de IA", () => {
    const dir = join(__dirname, "../../src/server/ai");
    for (const f of readdirSync(dir)) {
      const src = readFileSync(join(dir, f), "utf8");
      expect(src, f).not.toMatch(/fetch\(|https?:\/\/(?!json-schema)/);
    }
    const routes = readFileSync(join(dir, "routes.ts"), "utf8");
    expect(routes).not.toContain("DeterministicTestStub");
    expect(new UnconfiguredAiProvider().state().kind).toBe("unavailable");
  });
  it("governança não depende da fronteira de IA", () => {
    for (const f of ["routes.ts", "service.ts"]) expect(readFileSync(join(__dirname, "../../src/server/governance", f), "utf8")).not.toMatch(/\/ai\//);
  });
});
