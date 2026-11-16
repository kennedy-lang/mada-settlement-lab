// Utilisable côté serveur et côté client.
export const LANGS = ["mg", "fr", "en"] as const; // ordre d'affichage : Malagasy en premier
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "fr";
export const LANG_COOKIE = "msl_lang";
export const THEME_COOKIE = "msl_theme";
export type Theme = "light" | "dark";

export const LANG_NAMES: Record<Lang, string> = {
  mg: "Malagasy",
  fr: "Français",
  en: "English",
};

// Valeurs lues dans un cookie : toujours validées contre une liste blanche.
export function parseLang(v: string | null | undefined): Lang {
  return (LANGS as readonly string[]).includes(v ?? "") ? (v as Lang) : DEFAULT_LANG;
}

export function parseTheme(v: string | null | undefined): Theme {
  return v === "dark" ? "dark" : "light";
}

/** Préférence non sensible (langue, thème) : cookie lisible par le serveur, 1 an. */
export function writePreferenceCookie(name: string, value: string): void {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}
