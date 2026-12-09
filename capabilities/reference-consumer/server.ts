#!/usr/bin/env node
/**
 * Ponto de entrada do CONSUMIDOR DE REFERÊNCIA (somente teste).
 *
 *   serve      --package <pasta|zip> --policy <admissao.json> --state <pasta> -- <comando downstream...>
 *   revoke     --state <pasta> <nome-exposto|id-integracao> --reason "<motivo>"
 *   reactivate --state <pasta> <nome-exposto|id-integracao> --reason "<motivo>"
 *   status     --state <pasta>
 *
 * `serve` expõe um servidor MCP por stdio. O comando downstream é configuração do
 * runtime de teste, nunca vem do pacote.
 */
import { readFileSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { readPackage } from "../../src/capabilities/files.js";
import { createReferenceConsumer, RevocationStore } from "./consumer.js";

const argv = process.argv.slice(2);
const cmd = argv[0];
const flag = (n: string) => {
  const i = argv.indexOf(n);
  return i >= 0 ? argv[i + 1] : undefined;
};
const state = flag("--state");
if (!state) {
  console.error("Informe --state <pasta> (estado de revogação do runtime de teste).");
  process.exit(2);
}
const store = new RevocationStore(state);

if (cmd === "revoke" || cmd === "reactivate") {
  const key = argv.find((a, i) => i > 0 && !a.startsWith("--") && argv[i - 1] !== "--state" && argv[i - 1] !== "--reason");
  const reason = flag("--reason");
  if (!key || !reason) {
    console.error("Informe a capacidade e --reason.");
    process.exit(2);
  }
  if (cmd === "revoke") store.revoke(key, reason);
  else store.reactivate(key, reason);
  console.log(`${cmd === "revoke" ? "Revogado" : "Reativado"}: ${key}. Efeito na próxima requisição, sem reiniciar.`);
} else if (cmd === "status") {
  console.log(JSON.stringify(store.read(), null, 2));
} else if (cmd === "serve") {
  const sep = argv.indexOf("--");
  const [command, ...args] = sep >= 0 ? argv.slice(sep + 1) : [];
  const pkg = flag("--package");
  const policy = flag("--policy");
  if (!pkg || !policy || !command) {
    console.error("Uso: serve --package <p> --policy <a.json> --state <s> -- <comando downstream>");
    process.exit(2);
  }
  const downstream = new Client({ name: "reference-consumer-downstream", version: "0.1.0" });
  await downstream.connect(new StdioClientTransport({ command, args, stderr: "ignore" }));
  const consumer = await createReferenceConsumer({
    files: readPackage(pkg),
    admission: JSON.parse(readFileSync(policy, "utf8")),
    downstream,
    state: store,
  });
  console.error(`Consumidor de referência (TESTE) expondo: ${consumer.exposedNames().join(", ") || "nada"}`);
  await consumer.server.connect(new StdioServerTransport());
  // Cliente desconectou (stdin fechado): encerra o downstream e sai, sem processo órfão.
  const shutdown = async () => {
    await downstream.close().catch(() => undefined);
    process.exit(0);
  };
  process.stdin.once("end", shutdown);
  process.stdin.once("close", shutdown);
} else {
  console.error("Comandos: serve | revoke | reactivate | status");
  process.exit(2);
}
