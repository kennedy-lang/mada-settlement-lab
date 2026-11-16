"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import {
  LANG_COOKIE,
  THEME_COOKIE,
  writePreferenceCookie,
  type Lang,
  type Theme,
} from "@/lib/i18n/config";
import { MESSAGES, type MessageKey } from "@/lib/i18n/messages";

type Vars = Record<string, string | number>;

type I18n = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: MessageKey, vars?: Vars) => string;
  /** Renvoie null si la clé n'existe pas (ex. code de règle inconnu). */
  tOpt: (key: string, vars?: Vars) => string | null;
};

type ThemeCtx = { theme: Theme; toggle: () => void };

const I18nCtx = createContext<I18n | null>(null);
const ThemeContext = createContext<ThemeCtx | null>(null);

function fill(text: string, vars?: Vars): string {
  if (!vars) return text;
  let out = text;
  for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  return out;
}

export default function AppProviders({
  lang: initialLang,
  theme: initialTheme,
  children,
}: {
  lang: Lang;
  theme: Theme;
  children: React.ReactNode;
}) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [theme, setTheme] = useState<Theme>(initialTheme);

  const setLang = useCallback((next: Lang) => {
    writePreferenceCookie(LANG_COOKIE, next);
    document.documentElement.lang = next;
    setLangState(next);
  }, []);

  const toggle = useCallback(() => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    writePreferenceCookie(THEME_COOKIE, next);
    setTheme(next);
  }, [theme]);

  const i18n = useMemo<I18n>(() => {
    const dict = MESSAGES[lang] as Record<string, string>;
    return {
      lang,
      setLang,
      t: (key, vars) => fill(dict[key] ?? key, vars),
      tOpt: (key, vars) => (key in dict ? fill(dict[key], vars) : null),
    };
  }, [lang, setLang]);

  const themeValue = useMemo<ThemeCtx>(() => ({ theme, toggle }), [theme, toggle]);

  return (
    <I18nCtx.Provider value={i18n}>
      <ThemeContext.Provider value={themeValue}>{children}</ThemeContext.Provider>
    </I18nCtx.Provider>
  );
}

export function useI18n(): I18n {
  const ctx = useContext(I18nCtx);
  if (!ctx) throw new Error("useI18n doit être utilisé dans AppProviders");
  return ctx;
}

export function useTheme(): ThemeCtx {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme doit être utilisé dans AppProviders");
  return ctx;
}
