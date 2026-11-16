"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/components/AppProviders";
import { useUser } from "@/components/UserContext";
import { Alert, PageHeader, Skeleton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { Overview } from "@/lib/types";

const ORDER = ["RECU", "EN_VALIDATION", "ACCEPTE", "REJETE", "CONSOLIDE"];
const BAR: Record<string, string> = {
  RECU: "bg-muted",
  EN_VALIDATION: "bg-info",
  ACCEPTE: "bg-ok",
  REJETE: "bg-bad",
  CONSOLIDE: "bg-done",
};

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export default function DashboardPage() {
  const user = useUser();
  const { t, tOpt } = useI18n();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const d = await api<Overview>("stats/overview");
        if (!cancelled) {
          setData(d);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof ApiError ? e.message : "");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const max = data ? Math.max(1, ...Object.values(data.by_status)) : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("dash.title")}
        subtitle={user.role === "declarant" ? t("dash.scopeOrg") : t("dash.scopeAll")}
        actions={
          <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="btn">
            {t("common.refresh")}
          </button>
        }
      />

      {error !== null && <Alert kind="error">{error || t("err.load")}</Alert>}

      {!data && error === null && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton />
          <Skeleton />
          <Skeleton />
        </div>
      )}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Stat label={t("dash.received")} value={String(data.total)} />
            <Stat
              label={t("dash.rejectRate")}
              value={data.rejection_rate_pct === null ? "-" : `${data.rejection_rate_pct} %`}
              hint={t("dash.rejectHint")}
            />
            <Stat label={t("dash.records")} value={String(data.records_total)} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="card p-5">
              <h2 className="text-base font-semibold">{t("dash.byStatus")}</h2>
              {data.total === 0 ? (
                <p className="mt-3 text-sm text-muted">{t("dash.noSubmissions")}</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {ORDER.map((s) => {
                    const n = data.by_status[s] ?? 0;
                    return (
                      <li key={s} className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-3 text-sm sm:grid-cols-[9rem_1fr_3rem]">
                        <span className="truncate">{tOpt(`status.${s}`) ?? s}</span>
                        <div className="h-3 rounded-full bg-soft">
                          <div className={`h-3 rounded-full ${BAR[s]}`} style={{ width: `${(n / max) * 100}%` }} />
                        </div>
                        <span className="text-right tabular-nums">{n}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="card p-5">
              <h2 className="text-base font-semibold">{t("dash.topRules")}</h2>
              {data.top_rules.length === 0 ? (
                <p className="mt-3 text-sm text-muted">{t("dash.noRules")}</p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr>
                        <th className="py-1 pr-3 text-left text-xs font-semibold uppercase tracking-wide text-muted">
                          {t("dash.col.rule")}
                        </th>
                        <th className="py-1 text-right text-xs font-semibold uppercase tracking-wide text-muted">
                          {t("dash.col.count")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {data.top_rules.map((r) => (
                        <tr key={r.rule_code}>
                          <td className="py-2 pr-3">
                            <span className="font-mono text-xs">{r.rule_code}</span>
                            {tOpt(`rule.${r.rule_code}`) && (
                              <span className="block text-xs text-muted">{tOpt(`rule.${r.rule_code}`)}</span>
                            )}
                          </td>
                          <td className="py-2 text-right tabular-nums">{r.count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
