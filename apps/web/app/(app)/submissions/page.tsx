"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useI18n } from "@/components/AppProviders";
import StatusBadge from "@/components/StatusBadge";
import UploadBox from "@/components/UploadBox";
import { useUser } from "@/components/UserContext";
import { Alert, Loading, PageHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import type { Submission } from "@/lib/types";

const STATUSES = ["", "RECU", "EN_VALIDATION", "ACCEPTE", "REJETE", "CONSOLIDE"];

export default function SubmissionsPage() {
  const user = useUser();
  const { t, tOpt, lang } = useI18n();
  const [items, setItems] = useState<Submission[] | null>(null);
  const [filter, setFilter] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const qs = new URLSearchParams({ limit: "100" });
        if (filter) qs.set("status_filter", filter);
        const data = await api<Submission[]>(`submissions?${qs.toString()}`);
        if (!cancelled) {
          setItems(data);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof ApiError ? e.message : "");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [filter, reloadKey]);

  return (
    <div className="space-y-6">
      <PageHeader title={t("sub.title")} />

      {user.role === "declarant" && <UploadBox onDone={() => setReloadKey((k) => k + 1)} />}

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 className="text-base font-semibold">
            {user.role === "declarant" ? t("sub.mine") : t("sub.all")}
          </h2>
          <label className="flex items-center gap-2 text-sm">
            {t("common.status")}
            <select value={filter} onChange={(e) => setFilter(e.target.value)} className="field w-auto py-1">
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s === "" ? t("common.all") : (tOpt(`status.${s}`) ?? s)}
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
        {items === null && error === null && <Loading />}
        {items !== null && items.length === 0 && <p className="p-4 text-sm text-muted">{t("sub.empty")}</p>}
        {items !== null && items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-sm">
              <thead className="bg-soft">
                <tr>
                  <th className="th">{t("common.file")}</th>
                  <th className="th">{t("common.status")}</th>
                  <th className="th">{t("sub.received")}</th>
                  <th className="th" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((s) => (
                  <tr key={s.id}>
                    <td className="td break-all">{s.filename}</td>
                    <td className="td">
                      <StatusBadge status={s.status} />
                    </td>
                    <td className="td whitespace-nowrap text-muted">{fmtDate(s.received_at, lang)}</td>
                    <td className="td text-right">
                      <Link href={`/submissions/${s.id}`} className="link">
                        {t("common.details")}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
