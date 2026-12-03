"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useI18n } from "@/components/AppProviders";
import StatusBadge from "@/components/StatusBadge";
import ReceiptButton from "@/components/ReceiptButton";
import StatusTimeline from "@/components/StatusTimeline";
import { Alert, CopyButton, Loading } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import type { ErrorsReport, Quality, SubmissionDetail } from "@/lib/types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Loaded = { detail: SubmissionDetail; errors: ErrorsReport; quality: Quality };

export default function SubmissionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, tOpt, lang } = useI18n();
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<{ status: number } | null>(null);

  useEffect(() => {
    if (!UUID_RE.test(id)) return;
    let cancelled = false;
    (async () => {
      try {
        const detail = await api<SubmissionDetail>(`submissions/${id}`);
        const [errors, quality] = await Promise.all([
          api<ErrorsReport>(`submissions/${id}/errors`),
          api<Quality>(`submissions/${id}/quality`),
        ]);
        if (!cancelled) {
          setData({ detail, errors, quality });
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError({ status: e instanceof ApiError ? e.status : 0 });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!UUID_RE.test(id)) return <Alert kind="error">{t("det.invalidId")}</Alert>;

  return (
    <div className="space-y-6">
      <Link href="/submissions" className="link text-sm">
        ← {t("common.back")}
      </Link>

      {error && <Alert kind="error">{error.status === 404 ? t("det.notFound") : t("err.load")}</Alert>}
      {!data && !error && <Loading />}

      {data && (
        <>
          <section className="card p-5">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="break-all text-xl font-semibold">{data.detail.filename}</h1>
              <StatusBadge status={data.detail.status} />
              <ReceiptButton id={data.detail.id} />
            </div>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted">{t("det.traceId")}</dt>
                <dd className="mt-0.5 flex items-center gap-2">
                  <span className="break-all font-mono text-xs">{data.detail.id}</span>
                  <CopyButton value={data.detail.id} />
                </dd>
              </div>
              <div>
                <dt className="text-muted">{t("det.checksum")}</dt>
                <dd className="mt-0.5 flex items-center gap-2">
                  <span className="break-all font-mono text-xs">{data.detail.checksum}</span>
                  <CopyButton value={data.detail.checksum} />
                </dd>
              </div>
              <div>
                <dt className="text-muted">{t("det.receivedAt")}</dt>
                <dd>{fmtDate(data.detail.received_at, lang)}</dd>
              </div>
              <div>
                <dt className="text-muted">{t("det.processedAt")}</dt>
                <dd>{fmtDate(data.detail.processed_at, lang)}</dd>
              </div>
            </dl>
          </section>

          <section className="card p-5">
            <h2 className="mb-4 text-base font-semibold">{t("det.workflow")}</h2>
            <StatusTimeline status={data.detail.status} />
          </section>

          <section className="card p-5">
            <h2 className="text-base font-semibold">{t("det.quality")}</h2>
            <p className={`mt-2 text-sm font-medium ${data.quality.conforme ? "text-ok" : "text-bad"}`}>
              {data.quality.conforme ? t("det.compliant") : t("det.nonCompliant")} -{" "}
              {t("det.anomalies", { n: data.quality.anomalies })}
            </p>
            {Object.keys(data.quality.anomalies_par_regle).length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2 text-xs">
                {Object.entries(data.quality.anomalies_par_regle).map(([rule, n]) => (
                  <li key={rule} className="rounded-full bg-soft px-2.5 py-1 font-mono">
                    {rule} : {n}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {data.errors.error_count > 0 && (
            <section className="card">
              <h2 className="border-b border-line px-5 py-3 text-base font-semibold">
                {t("det.report", { n: data.errors.error_count })}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[40rem] text-sm">
                  <thead className="bg-soft">
                    <tr>
                      <th className="th">{t("det.col.row")}</th>
                      <th className="th">{t("det.col.field")}</th>
                      <th className="th">{t("det.col.rule")}</th>
                      <th className="th">{t("det.col.message")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.errors.errors.map((er, i) => {
                      const label = tOpt(`rule.${er.rule_code}`);
                      return (
                        <tr key={i}>
                          <td className="td">{er.row_number === 0 ? t("det.wholeFile") : er.row_number}</td>
                          <td className="td font-mono text-xs">{er.field ?? "-"}</td>
                          <td className="td font-mono text-xs">{er.rule_code}</td>
                          <td className="td">
                            {label ?? er.message}
                            {label && lang !== "fr" && (
                              <span className="mt-0.5 block text-xs text-muted">
                                {t("det.technical")} : {er.message}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
