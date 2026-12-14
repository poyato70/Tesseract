/**
 * Preferência de aparência (ADR-010): Claro (paleta ADR-007), Noturno (Obsidian)
 * ou Automático (segue o sistema). Aplicada em `html[data-appearance]`; o atributo
 * legado `data-theme` não muda, para não afetar folhas antigas que dependem dele.
 */
export type ThemePreference = "auto" | "light" | "dark";
export const THEME_KEY = "tesseract-theme";

export function readThemePreference(storage: Pick<Storage, "getItem"> | undefined = safeStorage()): ThemePreference {
  try {
    const v = storage?.getItem(THEME_KEY);
    return v === "light" || v === "dark" || v === "auto" ? v : "auto";
  } catch {
    return "auto";
  }
}

export function resolveTheme(pref: ThemePreference, prefersDark: boolean): "light" | "dark" {
  return pref === "auto" ? (prefersDark ? "dark" : "light") : pref;
}

export function applyTheme(pref: ThemePreference) {
  if (typeof document === "undefined") return;
  const dark = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
  const root = document.documentElement;
  root.dataset.appearance = resolveTheme(pref, dark);
  root.dataset.appearancePref = pref;
}

export function saveThemePreference(pref: ThemePreference) {
  try {
    safeStorage()?.setItem(THEME_KEY, pref);
  } catch {
    /* sem armazenamento: vale só nesta carga */
  }
  applyTheme(pref);
}

/** Reaplica o tema quando o sistema muda (só no modo Automático). */
export function watchSystemTheme(): () => void {
  if (typeof matchMedia !== "function") return () => {};
  const mq = matchMedia("(prefers-color-scheme: dark)");
  const on = () => applyTheme(readThemePreference());
  mq.addEventListener?.("change", on);
  return () => mq.removeEventListener?.("change", on);
}

function safeStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

/** Script inline para o <head>: aplica o tema antes da primeira pintura. */
export const themeBootScript = `(function(){try{var p=localStorage.getItem('${THEME_KEY}');if(p!=='light'&&p!=='dark')p='auto';var d=p==='auto'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):p;document.documentElement.dataset.appearance=d;document.documentElement.dataset.appearancePref=p;}catch(e){document.documentElement.dataset.appearance='light';}})();`;
