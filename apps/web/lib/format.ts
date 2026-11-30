import type { Lang } from "@/lib/i18n/config";

function dateLocale(lang: Lang): string {
  try {
    return Intl.DateTimeFormat.supportedLocalesOf([lang]).length > 0 ? lang : "fr";
  } catch {
    return "fr";
  }
}

export function fmtDate(iso: string | null, lang: Lang): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString(dateLocale(lang), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/** Met en forme un montant décimal fourni sous forme de chaîne, sans passer par un flottant. */
export function fmtAmount(v: string, lang: Lang): string {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(v);
  if (!m) return v;
  const group = lang === "en" ? "," : "\u202f";
  const decimal = lang === "en" ? "." : ",";
  const int = m[2].replace(/\B(?=(\d{3})+(?!\d))/g, group);
  const frac = (m[3] ?? "").replace(/0+$/, "");
  return `${m[1]}${int}${frac ? decimal + frac : ""}`;
}
