"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useI18n } from "@/components/AppProviders";
import { useUser } from "@/components/UserContext";
import { Alert, Field, Loading, PageHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { fmtAmount } from "@/lib/format";
import type { Org, RecordRow, SummaryRow } from "@/lib/types";

const PAGE = 50;
const INDICATORS = ["", "DEPOSITS", "LOANS", "NPL_RATIO"];

type Filters = { period: string; indicator: string; org: string };
type Result = { key: string; rows: RecordRow[]; summary: SummaryRow[] };

export default function RecordsPage() {
  const user = useUser();
  const { t, lang } = useI18n();
  const readAll = user.role !== "declarant";
  const [draft, setDraft] = useState<Filters>({ period: "", indicator: "", org: "" });
  const [applied, setApplied] = useState<Filters>({ period: "", indicator: "", org: "" });
  const [offset, setOffset] = useState(0);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  const key = JSON.stringify([applied, offset]);

  useEffect(() => {
    if (!readAll) return;
    let cancelled = false;
    (async () => {
      try {
        const list = await api<Org[]>("organizations");
        if (!cancelled) setOrgs(list);
      } catch {
        // Le filtre par organisation reste simplement vide.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [readAll]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const qs = new URLSearchParams({ limit: String(PAGE), offset: String(offset) });
        if (applied.period) qs.set("period", applied.period);
        if (applied.indicator) qs.set("indicator_code", applied.indicator);
        if (applied.org) qs.set("organization_id", applied.org);
        const [rows, summary] = await Promise.all([
          api<RecordRow[]>(`records?${qs.toString()}`),
          api<SummaryRow[]>("records/summary"),
        ]);
        if (!cancelled) {
          setResult({ key, rows, summary });
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof ApiError ? e.message : "");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applied, offset, key]);

  const loading = result === null || result.key !== key;
  const orgCode = (id: string) => orgs.find((o) => o.id === id)?.code ?? id.slice(0, 8);

  function apply(e: React.FormEvent) {
    e.preventDefault();
    setApplied(draft);
    setOffset(0);
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t("rec.title")} />

      <form onSubmit={apply} className="card grid items-end gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t("rec.period")}>
          <input
            value={draft.period}
            onChange={(e) => setDraft({ ...draft, period: e.target.value })}
            pattern="^\d{4}-(0[1-9]|1[0-2])$"
            placeholder="2026-02"
            className="field"
          />
        </Field>
        <Field label={t("rec.indicator")}>
          <select value={draft.indicator} onChange={(e) => setDraft({ ...draft, indicator: e.target.value })} className="field">
            {INDICATORS.map((i) => (
              <option key={i} value={i}>
                {i === "" ? t("common.all") : i}
              </option>
            ))}
          </select>
        </Field>
        {readAll && (
          <Field label={t("rec.org")}>
            <select value={draft.org} onChange={(e) => setDraft({ ...draft, org: e.target.value })} className="field">
              <option value="">{t("rec.allOrgs")}</option>
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.code}
                </option>
              ))}
            </select>
          </Field>
        )}
        <button type="submit" className="btn btn-primary">
          {t("common.apply")}
        </button>
      </form>

      {error !== null && <Alert kind="error">{error || t("err.load")}</Alert>}
      {loading && error === null && <Loading />}

      {result && !loading && (
        <>
          <section className="card">
            <h2 className="border-b border-line px-4 py-3 text-base font-semibold">{t("rec.lines")}</h2>
            {result.rows.length === 0 ? (
              <p className="p-4 text-sm text-muted">{t("rec.noRows")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[40rem] text-sm">
                  <thead className="bg-soft">
                    <tr>
                      <th className="th">{t("rec.col.period")}</th>
                      <th className="th">{t("rec.col.indicator")}</th>
                      <th className="th text-right">{t("rec.col.amount")}</th>
                      <th className="th">{t("rec.col.currency")}</th>
                      {readAll && <th className="th">{t("rec.col.org")}</th>}
                      <th className="th">{t("rec.col.submission")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {result.rows.map((r) => (
                      <tr key={`${r.submission_id}-${r.row_number}`}>
                        <td className="td">{r.period}</td>
                        <td className="td font-mono text-xs">{r.indicator_code}</td>
                        <td className="td text-right tabular-nums">{fmtAmount(r.amount, lang)}</td>
                        <td className="td">{r.currency}</td>
                        {readAll && <td className="td">{orgCode(r.organization_id)}</td>}
                        <td className="td">
                          <Link href={`/submissions/${r.submission_id}`} className="link font-mono text-xs">
                            {t("rec.rowOf", { id: r.submission_id.slice(0, 8), n: r.row_number })}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm">
              <button type="button" onClick={() => setOffset(Math.max(0, offset - PAGE))} disabled={offset === 0} className="btn">
                {t("common.previous")}
              </button>
              {result.rows.length > 0 && (
                <span className="text-muted">
                  {t("rec.range", { from: offset + 1, to: offset + result.rows.length })}
                </span>
              )}
              <button type="button" onClick={() => setOffset(offset + PAGE)} disabled={result.rows.length < PAGE} className="btn">
                {t("common.next")}
              </button>
            </div>
          </section>

          <section className="card">
            <h2 className="border-b border-line px-4 py-3 text-base font-semibold">{t("rec.summary")}</h2>
            <p className="px-4 pt-3 text-xs text-muted">{t("rec.ratioNote")}</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-sm">
                <thead>
                  <tr>
                    <th className="th">{t("rec.col.period")}</th>
                    <th className="th">{t("rec.col.indicator")}</th>
                    <th className="th">{t("rec.col.currency")}</th>
                    <th className="th text-right">{t("rec.col.count")}</th>
                    <th className="th text-right">{t("rec.col.total")}</th>
                    <th className="th text-right">{t("rec.col.avg")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {result.summary.map((s) => (
                    <tr key={`${s.period}-${s.indicator_code}-${s.currency}`}>
                      <td className="td">{s.period}</td>
                      <td className="td font-mono text-xs">{s.indicator_code}</td>
                      <td className="td">{s.currency}</td>
                      <td className="td text-right tabular-nums">{s.lines}</td>
                      <td className="td text-right tabular-nums">{s.total === null ? "-" : fmtAmount(s.total, lang)}</td>
                      <td className="td text-right tabular-nums">{fmtAmount(Number(s.average).toFixed(4), lang)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
