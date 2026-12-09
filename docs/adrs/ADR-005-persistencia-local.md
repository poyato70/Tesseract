# ADR-005 — Persistência local em arquivos JSON

- **Estado:** Aceita.
- **Data:** 2026-12-09.

## Decisão

- Os novos estados (registro de descoberta, candidatos e avaliações, investigações, cenários de alocação) ficam em arquivos JSON versionados por `schemaVersion` no diretório de dados já usado pela aplicação (`TESSERACT_DATA_DIR`/`data-directory.ts`), com escrita atômica (arquivo temporário + rename).
- Segredos continuam no mecanismo existente (DPAPI no Windows); nenhum arquivo novo guarda segredo.
- Nada de banco de dados, event bus ou serviço novo.
- O estado nunca vive só na UI: toda decisão relevante tem rota de API e arquivo.
- Cache de dados financeiros não é fonte autoritativa: só guarda resultados sanitizados, com expiração.

## Consequências

Backup e reversão: copiar o diretório de dados antes de atualizar; os arquivos novos podem ser removidos sem afetar os antigos (runbook `docs/runbooks/migracao-e-rollback.md`).
