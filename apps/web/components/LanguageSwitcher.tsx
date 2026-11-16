"use client";

import { useEffect, useRef, useState } from "react";
import { LANGS, LANG_NAMES } from "@/lib/i18n/config";
import { useI18n } from "./AppProviders";
import { Check, Globe } from "./Icons";

export default function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="btn h-9 px-2.5"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t("lang.label")} : ${LANG_NAMES[lang]}`}
        title={t("lang.label")}
      >
        <Globe className="h-4 w-4" />
        <span className="text-xs font-semibold">{lang.toUpperCase()}</span>
      </button>
      {open && (
        <ul role="menu" className="absolute right-0 z-40 mt-2 w-44 overflow-hidden rounded-lg border border-line bg-card shadow-lg">
          {LANGS.map((code) => (
            <li key={code} role="none">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={code === lang}
                onClick={() => {
                  setLang(code);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-soft"
              >
                <span>{LANG_NAMES[code]}</span>
                {code === lang && <Check className="h-4 w-4 text-brand" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
