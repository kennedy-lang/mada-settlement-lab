"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/components/AppProviders";
import AuditExport from "@/components/AuditExport";
import AuditVerifier from "@/components/AuditVerifier";
import { useUser } from "@/components/UserContext";
import { Alert, CopyButton, Loading, PageHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import type { AuditEvent } from "@/lib/types";

const PAGE = 25;
const ACTIONS = [
  "",
  "LOGIN_SUCCESS",
  "LOGIN_FAILED",
  "LOGIN_LOCKED",
  "USER_CREATED",
  "ORGANIZATION_CREATED",
  "SUBMISSION_RECEIVED",
  "SUBMISSION_VALIDATED",
  "SUBMISSION_CONSOLIDATED",
  "SUBMISSION_CONSOLIDATION_FAILED",
  "SUBMISSION_DUPLICATE",
  "ACCESS_DENIED",
  "AUDIT_VERIFIED",
  "RECEIPT_ISSUED",
  "AUDIT_REPORT_EXPORTED",
];
const OUTCOME_STYLE: Record<string, string> = {
  SUCCESS: "bg-ok-bg text-ok",
  FAILURE: "bg-bad-bg text-bad",
  DENIED: "bg-info-bg text-info",
};
const short = (v: string | null) => (v ? v.slice(0, 8) : "-");

export default function AuditPage() {
  const user = useUser();
  const { t, tOpt, lang } = useI18n();
  const allowed = user.role === "auditeur" || user.role === "admin";
  const [events, setEvents] = useState<AuditEvent[] | null>(null);
  const [filter, setFilter] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    (async () => {
      try {
        const qs = new URLSearchParams({ limit: String(PAGE) });
        if (filter) qs.set("action", filter);
        const rows = await api<AuditEvent[]>(`audit/events?${qs.toString()}`);
        if (!cancelled) {
          setEvents(rows);
          setHasMore(rows.length === PAGE);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof ApiError ? e.message : "");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [filter, allowed]);

  async function loadMore() {
    if (!events || events.length === 0) return;
    setLoadingMore(true);
    try {
      const qs = new URLSearchParams({ limit: String(PAGE), before_seq: String(events[events.length - 1].seq) });
      if (filter) qs.set("action", filter);
      const rows = await api<AuditEvent[]>(`audit/events?${qs.toString()}`);
      setEvents((prev) => [...(prev ?? []), ...rows]);
      setHasMore(rows.length === PAGE);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "");
    } finally {
      setLoadingMore(false);
    }
  }

  if (!allowed) return <Alert kind="error">{t("audit.restricted")}</Alert>;

  return (
    <div className="space-y-6">
      <PageHeader title={t("audit.title")} subtitle={t("audit.subtitle")} />

      <AuditVerifier />

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-base font-semibold">{t("audit.events.title")}</h2>
            <AuditExport />
          </div>
          <label className="flex items-center gap-2 text-sm">
            {t("audit.events.filter")}
            <select value={filter} onChange={(e) => setFilter(e.target.value)} className="field w-auto py-1">
              {ACTIONS.map((a) => (
                <option key={a} value={a}>
                  {a === "" ? t("common.all") : (tOpt(`audit.action.${a}`) ?? a)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {error !== null && (
          <div className="m-4">
            <Alert kind="error">{error || t("err.load")}</Alert>
          </div>
        )}
        {events === null && error === null && <Loading />}
        {events !== null && events.length === 0 && <p className="p-4 text-sm text-muted">{t("audit.events.empty")}</p>}
        {events !== null && events.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-sm">
              <thead className="bg-soft">
                <tr>
                  <th className="th">{t("audit.col.seq")}</th>
                  <th className="th">{t("audit.col.time")}</th>
                  <th className="th">{t("audit.col.action")}</th>
                  <th className="th">{t("audit.col.outcome")}</th>
                  <th className="th">{t("audit.col.actor")}</th>
                  <th className="th">{t("audit.col.resource")}</th>
                  <th className="th">{t("audit.payload")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {events.map((e) => (
                  <tr key={e.seq}>
                    <td className="td tabular-nums">{e.seq}</td>
                    <td className="td whitespace-nowrap text-muted">{fmtDate(e.timestamp, lang)}</td>
                    <td className="td">
                      <span>{tOpt(`audit.action.${e.action}`) ?? e.action}</span>
                      <span className="block font-mono text-xs text-muted">{e.action}</span>
                    </td>
                    <td className="td">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${OUTCOME_STYLE[e.outcome] ?? "bg-idle-bg text-idle"}`}
                      >
                        {tOpt(`audit.outcome.${e.outcome}`) ?? e.outcome}
                      </span>
                    </td>
                    <td className="td font-mono text-xs">{short(e.actor_id)}</td>
                    <td className="td">
                      <span className="text-xs">{e.resource_type}</span>
                      {e.resource_id && <span className="block font-mono text-xs text-muted">{short(e.resource_id)}</span>}
                    </td>
                    <td className="td">
                      <details>
                        <summary className="cursor-pointer text-xs text-brand">{t("audit.payload")}</summary>
                        <pre className="mt-2 max-w-xs overflow-x-auto rounded bg-soft p-2 text-xs">
                          {JSON.stringify(e.payload, null, 2)}
                        </pre>
                        <p className="mt-2 flex items-center gap-1 font-mono text-xs text-muted">
                          {e.event_hash.slice(0, 16)}...
                          <CopyButton value={e.event_hash} />
                        </p>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {hasMore && (
          <div className="border-t border-line px-4 py-3 text-center">
            <button type="button" onClick={loadMore} disabled={loadingMore} className="btn">
              {loadingMore ? t("common.loading") : t("audit.events.more")}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
