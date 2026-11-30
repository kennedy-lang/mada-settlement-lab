import { describe, expect, it } from "vitest";
import { LANGS, type Lang } from "@/lib/i18n/config";
import { MESSAGES } from "@/lib/i18n/messages";

const dict = (l: Lang) => MESSAGES[l] as Record<string, string>;
const placeholders = (s: string) => (s.match(/\{[a-z]+\}/gi) ?? []).sort().join(",");

describe("dictionnaires", () => {
  it("expose les trois langues, malagasy en premier", () => {
    expect([...LANGS]).toEqual(["mg", "fr", "en"]);
  });

  it.each(["en", "mg"] as const)("%s a exactement les mêmes clés que fr", (lang) => {
    expect(Object.keys(dict(lang)).sort()).toEqual(Object.keys(dict("fr")).sort());
  });

  it("aucune traduction n'est vide", () => {
    for (const lang of LANGS) {
      for (const [key, value] of Object.entries(dict(lang))) {
        expect(value.trim(), `${lang}:${key}`).not.toBe("");
      }
    }
  });

  it("les variables {x} sont identiques dans les trois langues", () => {
    for (const [key, value] of Object.entries(dict("fr"))) {
      expect(placeholders(dict("en")[key]), `en:${key}`).toBe(placeholders(value));
      expect(placeholders(dict("mg")[key]), `mg:${key}`).toBe(placeholders(value));
    }
  });
});
