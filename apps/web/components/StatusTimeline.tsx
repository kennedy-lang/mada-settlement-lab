"use client";

import { useI18n } from "./AppProviders";
import { Check } from "./Icons";

const FLOW = ["RECU", "EN_VALIDATION", "ACCEPTE", "CONSOLIDE"];

export default function StatusTimeline({ status }: { status: string }) {
  const { tOpt } = useI18n();
  const steps = status === "REJETE" ? ["RECU", "EN_VALIDATION", "REJETE"] : FLOW;
  const found = steps.indexOf(status);
  const current = found < 0 ? 0 : found;

  return (
    <ol className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-2">
      {steps.map((s, i) => {
        const reached = i <= current;
        const rejected = s === "REJETE";
        const dot = rejected
          ? "border-bad bg-bad-bg text-bad"
          : reached
            ? "border-ok bg-ok-bg text-ok"
            : "border-line text-muted";
        return (
          <li
            key={s}
            aria-current={i === current ? "step" : undefined}
            className="flex items-center gap-2 sm:flex-1 sm:last:flex-none"
          >
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold ${dot}`}>
              {reached && !rejected ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <span className={`text-sm ${i === current ? "font-semibold" : "text-muted"}`}>
              {tOpt(`status.${s}`) ?? s}
            </span>
            {i < steps.length - 1 && (
              <span className={`hidden h-0.5 flex-1 sm:block ${i < current ? "bg-ok" : "bg-line"}`} aria-hidden="true" />
            )}
          </li>
        );
      })}
    </ol>
  );
}
