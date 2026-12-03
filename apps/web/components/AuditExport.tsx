"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { saveBlob } from "@/lib/download";
import { useI18n } from "./AppProviders";

export default function AuditExport() {
  const { t } = useI18n();
  const [busy, setBusy] = useState<"json" | "csv" | null>(null);
  const [failed, setFailed] = useState(false);
  const day = () => new Date().toISOString().slice(0, 10);

  async function exportJson() {
    setBusy("json");
    setFailed(false);
    try {
      const report = await api<unknown>("audit/report");
      saveBlob(JSON.stringify(report, null, 2), `audit-report-${day()}.json`, "application/json");
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  }

  async function exportCsv() {
    setBusy("csv");
    setFailed(false);
    try {
      const res = await fetch("/api/msl/audit/report/csv", { cache: "no-store" });
      if (res.status === 401) {
        window.location.replace("/login");
        return;
      }
      if (!res.ok) throw new Error("export");
      saveBlob(await res.blob(), `audit-events-${day()}.csv`, "text/csv");
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={exportJson} disabled={busy !== null} className="btn h-8 px-3 text-xs">
        {t("audit.export.json")}
      </button>
      <button type="button" onClick={exportCsv} disabled={busy !== null} className="btn h-8 px-3 text-xs">
        {t("audit.export.csv")}
      </button>
      {failed && (
        <span role="alert" className="text-xs text-bad">
          {t("audit.export.failed")}
        </span>
      )}
    </div>
  );
}
