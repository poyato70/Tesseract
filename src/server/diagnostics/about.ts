/**
 * Informações do About (SPEC-UX §9): somente valores verificáveis em runtime.
 * Versões vêm do package.json de cada pacote INSTALADO (node_modules), não da
 * faixa declarada na raiz. Nada aqui contém segredo, token, tenant ou caminho do usuário.
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { arch, platform, release } from "node:os";
import { APP_VERSION } from "../../shared/version.js";

const require = createRequire(import.meta.url);
const NA = "não disponível";

export const ABOUT_PACKAGES: { group: string; name: string }[] = [
  { group: "Frontend", name: "react" },
  { group: "Frontend", name: "next" },
  { group: "Backend", name: "fastify" },
  { group: "MCP", name: "@modelcontextprotocol/sdk" },
  { group: "Autenticação", name: "@azure/msal-node" },
  { group: "Visualização", name: "recharts" },
  { group: "Visualização", name: "framer-motion" },
  { group: "Validação", name: "zod" },
  { group: "Build", name: "typescript" },
  { group: "Build", name: "vite" },
  { group: "Testes", name: "vitest" },
  { group: "Testes", name: "@playwright/test" },
];

function installed(name: string): { version: string; license: string } {
  try {
    const pkg = JSON.parse(readFileSync(require.resolve(`${name}/package.json`), "utf8"));
    return { version: String(pkg.version || NA), license: String(pkg.license || NA) };
  } catch {
    return { version: NA, license: NA };
  }
}

export function aboutInfo(env: Record<string, string | undefined> = process.env) {
  const npm = /npm\/(\d+\.\d+\.\d+)/.exec(env.npm_config_user_agent || "")?.[1];
  return {
    product: {
      name: "Tesseract",
      definition: "FinOps Engineering & Research Workbench: pesquisa, experimentação e validação de capacidades para o ecossistema FinOps.",
      version: APP_VERSION,
      build: env.TESSERACT_BUILD_ID || NA,
      commit: env.TESSERACT_BUILD_COMMIT || NA,
    },
    runtime: {
      node: process.version,
      npm: npm || NA,
      os: `${platform()} ${release()}`,
      arch: arch(),
      environment: env.TESSERACT_TEST_RUNTIME === "1" ? "teste isolado" : "local",
    },
    packages: ABOUT_PACKAGES.map((p) => ({ ...p, ...installed(p.name) })),
    persistence: "Arquivos locais cifrados (ADR-005)",
  };
}
