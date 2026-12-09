/**
 * Migração da preferência de paleta (ADR-004). A identidade visual é única desde a
 * evolução 2.2: o seletor Grafite/Índigo foi removido. Esta função apaga a escolha
 * salva e o atributo do documento, uma vez, sem afetar outras preferências.
 */
export const LEGACY_PALETTE_KEY = "tesseract-palette";

export function migrateLegacyPalette(doc: Document | undefined = globalThis.document, store: Storage | undefined = safeStorage()) {
  let removed = false;
  try {
    if (store?.getItem(LEGACY_PALETTE_KEY) !== null && store?.getItem(LEGACY_PALETTE_KEY) !== undefined) {
      store.removeItem(LEGACY_PALETTE_KEY);
      removed = true;
    }
  } catch {
    /* armazenamento indisponível: nada a migrar */
  }
  if (doc?.documentElement?.dataset?.palette) {
    delete doc.documentElement.dataset.palette;
    removed = true;
  }
  return removed;
}

function safeStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

if (typeof document !== "undefined") migrateLegacyPalette();
