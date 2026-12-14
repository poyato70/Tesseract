import { it, expect } from "vitest";
import { aboutInfo } from "../../src/server/diagnostics/about.js";

it("About usa versões instaladas e runtime, sem segredos", () => {
  const a = aboutInfo({ AZURE_CLIENT_SECRET: "s3cr3t-must-not-leak", TESSERACT_BUILD_COMMIT: "abc1234" });
  expect(a.runtime.node).toBe(process.version);
  expect(a.product.commit).toBe("abc1234");
  expect(a.product.build).toBe("não disponível");
  const fastify = a.packages.find((p) => p.name === "fastify")!;
  expect(fastify.version).toMatch(/^\d+\.\d+\.\d+/);
  expect(JSON.stringify(a)).not.toMatch(/s3cr3t|secret|token/i);
});
