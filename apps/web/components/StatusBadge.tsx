"use client";

import { useI18n } from "./AppProviders";

const STYLES: Record<string, string> = {
  RECU: "bg-idle-bg text-idle",
  EN_VALIDATION: "bg-info-bg text-info",
  ACCEPTE: "bg-ok-bg text-ok",
  REJETE: "bg-bad-bg text-bad",
  CONSOLIDE: "bg-done-bg text-done",
};

export default function StatusBadge({ status }: { status: string }) {
  const { tOpt } = useI18n();
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${STYLES[status] ?? "bg-idle-bg text-idle"}`}
    >
      {tOpt(`status.${status}`) ?? status}
    </span>
  );
}
