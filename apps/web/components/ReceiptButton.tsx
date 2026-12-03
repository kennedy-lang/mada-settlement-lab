"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { saveBlob } from "@/lib/download";
import { useI18n } from "./AppProviders";

export default function ReceiptButton({ id }: { id: string }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const receipt = await api<unknown>(`submissions/${id}/receipt`);
      saveBlob(JSON.stringify(receipt, null, 2), `receipt-${id.slice(0, 8)}.json`, "application/json");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" onClick={download} disabled={busy} className="btn h-8 px-3 text-xs" title={t("det.receipt.hint")}>
        {t("det.receipt.download")}
      </button>
      {failed && (
        <span role="alert" className="text-xs text-bad">
          {t("det.receipt.failed")}
        </span>
      )}
    </span>
  );
}
