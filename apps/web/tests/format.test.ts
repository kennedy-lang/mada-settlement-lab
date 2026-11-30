import { describe, expect, it } from "vitest";
import { fmtAmount, fmtDate } from "@/lib/format";

describe("fmtAmount", () => {
  it("groupe les milliers et retire les zéros inutiles (français)", () => {
    expect(fmtAmount("1500000.5000", "fr")).toBe("1\u202f500\u202f000,5");
  });
  it("utilise les séparateurs anglais", () => {
    expect(fmtAmount("1500000.5000", "en")).toBe("1,500,000.5");
  });
  it("conserve le signe et les entiers", () => {
    expect(fmtAmount("-250", "fr")).toBe("-250");
    expect(fmtAmount("1000", "mg")).toBe("1\u202f000");
  });
  it("renvoie la valeur d'origine si ce n'est pas un décimal", () => {
    expect(fmtAmount("abc", "fr")).toBe("abc");
    expect(fmtAmount("1e5", "fr")).toBe("1e5");
  });
  it("ne passe pas par un flottant", () => {
    expect(fmtAmount("12345678901234567890.1234", "en")).toBe("12,345,678,901,234,567,890.1234");
  });
});

describe("fmtDate", () => {
  it("renvoie un tiret pour une valeur absente ou invalide", () => {
    expect(fmtDate(null, "fr")).toBe("-");
    expect(fmtDate("pas une date", "fr")).toBe("-");
  });
  it("formate une date valide", () => {
    for (const lang of ["fr", "en", "mg"] as const) {
      const out = fmtDate("2026-11-14T09:34:45Z", lang);
      expect(out).not.toBe("-");
      expect(out).toContain("2026");
    }
  });
});
