"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import StatusBadge from "@/components/StatusBadge";
import { api, ApiError } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import type { ErrorsReport, Quality, SubmissionDetail } from "@/lib/types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Loaded = { detail: SubmissionDetail; errors: ErrorsReport; quality: Quality };

export default function SubmissionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);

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
        if (!cancelled) setError(e instanceof ApiError ? e.message : "Chargement impossible");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!UUID_RE.test(id)) return <p className="text-sm text-red-700">Identifiant invalide.</p>;

  return (
    <div className="space-y-6">
      <Link href="/submissions" className="text-sm text-blue-700 hover:underline">
        Retour aux dépôts
      </Link>

      {error && (
        <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}
      {!data && !error && <p className="text-sm text-slate-500">Chargement...</p>}

      {data && (
        <>
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-semibold">{data.detail.filename}</h1>
              <StatusBadge status={data.detail.status} />
            </div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Identifiant de traçabilité</dt>
                <dd className="break-all font-mono text-xs">{data.detail.id}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Empreinte SHA-256 du fichier</dt>
                <dd className="break-all font-mono text-xs">{data.detail.checksum}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Reçu le</dt>
                <dd>{fmtDate(data.detail.received_at)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Traité le</dt>
                <dd>{fmtDate(data.detail.processed_at)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold">Contrôle qualité</h2>
            <p
              className={`mt-2 text-sm font-medium ${data.quality.conforme ? "text-emerald-700" : "text-red-700"}`}
            >
              {data.quality.conforme ? "Déclaration conforme" : "Déclaration non conforme"}
              {" - "}
              {data.quality.anomalies} anomalie(s)
            </p>
            {Object.keys(data.quality.anomalies_par_regle).length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2 text-xs">
                {Object.entries(data.quality.anomalies_par_regle).map(([rule, n]) => (
                  <li key={rule} className="rounded bg-slate-100 px-2 py-1 font-mono">
                    {rule} : {n}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {data.errors.error_count > 0 && (
            <section className="rounded-lg border border-slate-200 bg-white">
              <h2 className="border-b border-slate-200 px-5 py-3 text-base font-semibold">
                Rapport d&apos;erreurs ({data.errors.error_count})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2">Ligne</th>
                      <th className="px-4 py-2">Champ</th>
                      <th className="px-4 py-2">Règle</th>
                      <th className="px-4 py-2">Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.errors.errors.map((er, i) => (
                      <tr key={i} className="border-t border-slate-100 align-top">
                        <td className="px-4 py-2">{er.row_number === 0 ? "Fichier" : er.row_number}</td>
                        <td className="px-4 py-2 font-mono text-xs">{er.field ?? "-"}</td>
                        <td className="px-4 py-2 font-mono text-xs">{er.rule_code}</td>
                        <td className="px-4 py-2">{er.message}</td>
                      </tr>
                    ))}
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
