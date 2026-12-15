# ADR-002 — Pacote de capacidade portável v0.1

- **Estado:** Aceita como formato **provisório** de intercâmbio, até o formato corporativo ser confirmado (DM-06).
- **Data:** 2026-12-09.

## Contexto

Capacidades homologadas precisam chegar ao repositório do MCP FinOps sem depender do checkout, da UI ou da sessão do Tesseract. O schema da tool MCP original e o schema do pacote são coisas distintas e não podem se confundir.

## Decisão

- Manifesto `manifest.json` validado por **JSON Schema draft 2020-12** em `capabilities/schemas/capability-package-0.1.schema.json`, com `schemaVersion` explícito.
- O contrato de cada tool preserva o `inputSchema` **original** e registra `outputSchema` apenas se o servidor o forneceu (`outputSchemaOrigin: "provided" | "absent"`). Nada é inferido em silêncio.
- **Digest determinístico:** SHA-256 sobre a serialização canônica do JSON (chaves ordenadas por ponto de código UTF-16, sem espaços, números no formato do ECMAScript, strings com escape do `JSON.stringify`). Algoritmo descrito em `docs/specs/SPEC-GOV-capability-governance.md` §4, com vetores de conformidade em `capabilities/examples/conformance/`.
- Limites de entrada: profundidade de JSON ≤ 32, arquivo ≤ 1 MiB, pacote ≤ 200 arquivos, `$ref` só local (`#/...`), caminhos relativos sem `..`, sem caminho absoluto, sem extensão executável, sem URL de destino arbitrária no pacote.
- Três verificações distintas: **estrutural** (schema), **integridade** (digests dos arquivos referenciados) e **admissibilidade** (política: evidências presentes, do mesmo contrato e ambiente, não expiradas, não exclusivamente sintéticas quando a política exigir real).
- A lógica vive em `src/capabilities/` (TypeScript puro, sem dependência do servidor nem do React); a UI e a CLI (`scripts/capability-*.ts`) usam o mesmo código.

## Consequências

- Outro analista pode montar um pacote com um editor de texto e validá-lo com `npm run capability:validate -- <pasta>`.
- O digest prova integridade, **não** assinatura nem aprovação. Assinatura/atestado depende de mecanismo corporativo autorizado (DM-01).
- Implementações em outras linguagens podem usar o schema e os vetores de conformidade.
