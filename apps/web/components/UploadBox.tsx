"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { UploadResult } from "@/lib/types";
import { useI18n } from "./AppProviders";
import { Upload } from "./Icons";
import StatusBadge from "./StatusBadge";
import { Alert } from "./ui";

const MAX_BYTES = 5 * 1024 * 1024; // confort uniquement : le serveur reste l'autorité

export default function UploadBox({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadResult | null>(null);

  function onDrop(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0 && input.current) {
      input.current.files = files;
      setFileName(files[0].name);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    const file = input.current?.files?.[0];
    if (!file) return setError(t("sub.upload.noFile"));
    if (!file.name.toLowerCase().endsWith(".csv")) return setError(t("sub.upload.badType"));
    if (file.size > MAX_BYTES) return setError(t("sub.upload.tooBig"));

    const form = new FormData();
    form.append("file", file);
    setBusy(true);
    try {
      const r = await api<UploadResult>("submissions", { method: "POST", body: form });
      setResult(r);
      setFileName(null);
      if (input.current) input.current.value = "";
      onDone();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(
          err.status === 409
            ? t("sub.upload.duplicate")
            : err.status === 413
              ? t("sub.upload.tooBig")
              : err.status === 415
                ? t("sub.upload.badType")
                : t("sub.upload.failed"),
        );
      } else {
        setError(t("sub.upload.failed"));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card p-5">
      <h2 className="text-base font-semibold">{t("sub.upload.title")}</h2>
      <p className="mt-1 text-sm text-muted">{t("sub.upload.hint")}</p>

      <form onSubmit={submit} className="mt-4 space-y-4">
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center text-sm transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand ${
            dragging ? "border-brand bg-soft" : "border-line hover:bg-soft"
          }`}
        >
          <Upload className="h-6 w-6 text-muted" />
          <span className="font-medium">{fileName ?? t("sub.upload.drop")}</span>
          <input
            ref={input}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
          />
        </label>
        <button type="submit" disabled={busy} className="btn btn-primary w-full sm:w-auto">
          {busy ? t("sub.upload.sending") : t("sub.upload.send")}
        </button>
      </form>

      {error && (
        <div className="mt-4">
          <Alert kind="error">{error}</Alert>
        </div>
      )}

      {result && (
        <div className="mt-4 rounded-lg bg-soft px-4 py-3 text-sm">
          <p className="flex flex-wrap items-center gap-2">
            <StatusBadge status={result.status} />
            <span className="break-all font-medium">{result.filename}</span>
          </p>
          <p className={`mt-2 ${result.error_count > 0 ? "text-bad" : "text-ok"}`}>
            {result.error_count > 0
              ? t("sub.upload.rejected", { n: result.error_count })
              : t("sub.upload.accepted", { n: result.records_consolidated })}
          </p>
          <Link href={`/submissions/${result.id}`} className="link mt-2 inline-block">
            {t("sub.upload.seeDetail")}
          </Link>
        </div>
      )}
    </section>
  );
}
