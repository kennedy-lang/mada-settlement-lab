"use client";

import { useState } from "react";
import { useI18n } from "./AppProviders";
import { Check, Copy } from "./Icons";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Alert({
  kind,
  children,
}: {
  kind: "error" | "success";
  children: React.ReactNode;
}) {
  const style = kind === "error" ? "bg-bad-bg text-bad" : "bg-ok-bg text-ok";
  return (
    <p role={kind === "error" ? "alert" : "status"} className={`rounded-lg px-3 py-2 text-sm ${style}`}>
      {children}
    </p>
  );
}

export function Loading() {
  const { t } = useI18n();
  return (
    <p className="flex items-center gap-2 p-4 text-sm text-muted" role="status">
      <span
        className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-line border-t-brand"
        aria-hidden="true"
      />
      {t("common.loading")}
    </p>
  );
}

export function Skeleton({ className = "h-20" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-soft ${className}`} aria-hidden="true" />;
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <div className="mt-1 font-normal">{children}</div>
    </label>
  );
}

export function CopyButton({ value }: { value: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Presse-papiers indisponible (contexte non sécurisé) : on ne fait rien.
    }
  }

  return (
    <button type="button" onClick={copy} className="btn-icon h-7 w-7" aria-label={t("common.copy")} title={t("common.copy")}>
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span className="sr-only" role="status">{copied ? t("common.copied") : ""}</span>
    </button>
  );
}
