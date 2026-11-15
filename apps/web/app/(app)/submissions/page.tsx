"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import StatusBadge from "@/components/StatusBadge";
import UploadBox from "@/components/UploadBox";
import { useUser } from "@/components/UserContext";
import { api, ApiError } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import type { Submission } from "@/lib/types";

const STATUSES = ["", "RECU", "EN_VALIDATION", "ACCEPTE", "REJETE", "CONSOLIDE"];

export default function SubmissionsPage() {
  const user = useUser();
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
        if (!cancelled) setError(e instanceof ApiError ? e.message : "Chargement impossible");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [filter, reloadKey]);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Dépôts</h1>

      {user.role === "declarant" && <UploadBox onDone={() => setReloadKey((k) => k + 1)} />}

      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-base font-semibold">
            {user.role === "declarant" ? "Mes dépôts" : "Tous les dépôts"}
          </h2>
          <label className="flex items-center gap-2 text-sm">
            Statut
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="rounded border border-slate-300 px-2 py-1 text-sm"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s === "" ? "Tous" : s}</option>
              ))}
            </select>
          </label>
        </div>

        {error && (
          <p role="alert" className="m-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}
        {items === null && !error && <p className="p-4 text-sm text-slate-500">Chargement...</p>}
        {items !== null && items.length === 0 && (
          <p className="p-4 text-sm text-slate-500">Aucun dépôt.</p>
        )}
        {items !== null && items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2">Fichier</th>
                  <th className="px-4 py-2">Statut</th>
                  <th className="px-4 py-2">Reçu le</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody>
                {items.map((s) => (
                  <tr key={s.id} className="border-t border-slate-100">
                    <td className="px-4 py-2">{s.filename}</td>
                    <td className="px-4 py-2"><StatusBadge status={s.status} /></td>
                    <td className="px-4 py-2 text-slate-600">{fmtDate(s.received_at)}</td>
                    <td className="px-4 py-2 text-right">
                      <Link href={`/submissions/${s.id}`} className="text-blue-700 hover:underline">
                        Détail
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
