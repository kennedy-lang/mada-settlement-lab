const STYLES: Record<string, string> = {
  RECU: "bg-slate-100 text-slate-700",
  EN_VALIDATION: "bg-blue-100 text-blue-800",
  ACCEPTE: "bg-emerald-100 text-emerald-800",
  REJETE: "bg-red-100 text-red-800",
  CONSOLIDE: "bg-teal-100 text-teal-800",
};

export default function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${STYLES[status] ?? "bg-slate-100 text-slate-700"}`}
    >
      {status}
    </span>
  );
}
