"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { UploadResult } from "@/lib/types";
import StatusBadge from "./StatusBadge";

const MAX_BYTES = 5 * 1024 * 1024; // confort uniquement : le serveur reste l'autorité

export default function UploadBox({ onDone }: { onDone: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadResult | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    const file = input.current?.files?.[0];
    if (!file) return setError("Choisissez un fichier .csv");
    if (!file.name.toLowerCase().endsWith(".csv")) return setError("Seuls les fichiers .csv sont acceptés");
    if (file.size > MAX_BYTES) return setError("Fichier trop volumineux (max 5 Mo)");

    const form = new FormData();
    form.append("file", file);
    setBusy(true);
    try {
      const r = await api<UploadResult>("submissions", { method: "POST", body: form });
      setResult(r);
      if (input.current) input.current.value = "";
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Échec du dépôt");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="text-base font-semibold">Déposer une déclaration</h2>
      <p className="mt-1 text-sm text-slate-600">
        Fichier CSV (colonnes : period, indicator_code, amount, currency), 5 Mo maximum.
      </p>
      <form onSubmit={submit} className="mt-4 flex flex-wrap items-center gap-3">
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          aria-label="Fichier CSV"
          className="text-sm"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
        >
          {busy ? "Envoi..." : "Envoyer"}
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      {result && (
        <div className="mt-4 rounded bg-slate-50 px-3 py-3 text-sm">
          <p className="flex items-center gap-2">
            <StatusBadge status={result.status} />
            <span>{result.filename}</span>
          </p>
          {result.error_count > 0 ? (
            <p className="mt-1 text-red-700">
              {result.error_count} anomalie(s) détectée(s) : le fichier est rejeté.
            </p>
          ) : (
            <p className="mt-1 text-emerald-700">
              Fichier conforme, {result.records_consolidated} ligne(s) consolidée(s).
            </p>
          )}
          <Link href={`/submissions/${result.id}`} className="mt-2 inline-block text-blue-700 hover:underline">
            Voir le détail et la traçabilité
          </Link>
        </div>
      )}
    </section>
  );
}
