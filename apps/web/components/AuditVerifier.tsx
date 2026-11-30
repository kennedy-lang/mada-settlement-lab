"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Head, VerifyResult } from "@/lib/types";
import { useI18n } from "./AppProviders";
import { Alert, CopyButton, Field } from "./ui";

const HASH_RE = /^[0-9a-f]{64}$/i;
const SEQ_RE = /^[1-9]\d{0,14}$/;

export default function AuditVerifier() {
  const { t, tOpt } = useI18n();
  const [head, setHead] = useState<Head | null>(null);
  const [headError, setHeadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [anchorSeq, setAnchorSeq] = useState("");
  const [anchorHash, setAnchorHash] = useState("");
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const h = await api<Head>("audit/head");
        if (!cancelled) {
          setHead(h);
          setHeadError(false);
        }
      } catch {
        if (!cancelled) setHeadError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function fillFromHead() {
    if (!head) return;
    setAnchorSeq(String(head.seq));
    setAnchorHash(head.event_hash);
    setError(null);
  }

  function downloadAnchor() {
    if (!head) return;
    const data = { seq: head.seq, event_hash: head.event_hash, exported_at: new Date().toISOString() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-anchor-${head.seq}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function verify() {
    setError(null);
    setResult(null);
    let qs = "";
    if (anchorSeq.trim() !== "" || anchorHash.trim() !== "") {
      const seq = anchorSeq.trim();
      const hash = anchorHash.trim().toLowerCase();
      if (!SEQ_RE.test(seq) || !HASH_RE.test(hash)) {
        setError(t("audit.anchor.invalid"));
        return;
      }
      qs = `?${new URLSearchParams({ expect_seq: seq, expect_hash: hash }).toString()}`;
    }
    setBusy(true);
    try {
      const r = await api<VerifyResult>(`audit/verify${qs}`);
      setResult(r);
      setReloadKey((k) => k + 1); // la vérification est elle-même journalisée : on rafraîchit la tête
    } catch (e) {
      setError(e instanceof ApiError && e.status === 403 ? t("audit.restricted") : t("err.load"));
    } finally {
      setBusy(false);
    }
  }

  const noHead = !head || head.seq === 0;

  return (
    <section className="card p-5">
      <h2 className="text-base font-semibold">{t("audit.head.title")}</h2>
      {headError && (
        <div className="mt-3">
          <Alert kind="error">{t("err.load")}</Alert>
        </div>
      )}
      {head && (
        <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-[10rem_1fr]">
          <div>
            <dt className="text-muted">{t("audit.head.seq")}</dt>
            <dd className="mt-0.5 font-mono text-sm">{head.seq}</dd>
          </div>
          <div>
            <dt className="text-muted">{t("audit.head.hash")}</dt>
            <dd className="mt-0.5 flex items-center gap-2">
              <span className="break-all font-mono text-xs">{head.event_hash}</span>
              <CopyButton value={head.event_hash} />
            </dd>
          </div>
        </dl>
      )}

      <div className="mt-6 border-t border-line pt-5">
        <h3 className="text-sm font-semibold">{t("audit.anchor.title")}</h3>
        <p className="mt-1 text-xs text-muted">{t("audit.anchor.hint")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn" disabled={noHead} onClick={fillFromHead}>
            {t("audit.anchor.use")}
          </button>
          <button type="button" className="btn" disabled={noHead} onClick={downloadAnchor}>
            {t("audit.anchor.download")}
          </button>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-[10rem_1fr]">
          <Field label={t("audit.anchor.seq")}>
            <input
              inputMode="numeric"
              value={anchorSeq}
              onChange={(e) => setAnchorSeq(e.target.value)}
              autoComplete="off"
              className="field"
            />
          </Field>
          <Field label={t("audit.anchor.hash")}>
            <input
              value={anchorHash}
              onChange={(e) => setAnchorHash(e.target.value)}
              spellCheck={false}
              autoComplete="off"
              className="field font-mono text-xs"
            />
          </Field>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" onClick={verify} disabled={busy} className="btn btn-primary">
          {busy ? t("audit.verify.busy") : t("audit.verify.button")}
        </button>
        <span className="text-xs text-muted">{t("audit.verify.logged")}</span>
      </div>

      {error && (
        <div className="mt-4">
          <Alert kind="error">{error}</Alert>
        </div>
      )}

      {result &&
        (result.ok ? (
          <div role="status" className="mt-4 rounded-lg bg-ok-bg px-4 py-3 text-ok">
            <p className="font-semibold">{t("audit.verify.ok")}</p>
            <p className="text-sm">{t("audit.verify.okDetail", { n: result.count, s: result.duration_s })}</p>
          </div>
        ) : (
          <div role="alert" className="mt-4 rounded-lg bg-bad-bg px-4 py-3 text-bad">
            <p className="font-semibold">{t("audit.verify.broken", { n: result.break_seq ?? "?" })}</p>
            {result.reason && <p className="text-sm">{tOpt(`audit.reason.${result.reason}`) ?? result.reason}</p>}
            <p className="text-sm">{t("audit.verify.verifiedBefore", { n: result.count })}</p>
            {result.detail && (
              <p className="mt-1 text-xs">
                {t("det.technical")} : {result.detail}
              </p>
            )}
          </div>
        ))}
    </section>
  );
}
