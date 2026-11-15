export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function messageOf(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d) => (d && typeof d === "object" && "msg" in d ? String((d as { msg: unknown }).msg) : ""))
      .filter(Boolean)
      .join(" ; ") || "Données invalides";
  }
  return "Erreur inattendue";
}

/** Appelle l'API via le proxy Next.js (le jeton reste dans un cookie httpOnly). */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api/msl/${path}`, { ...init, cache: "no-store" });
  if (res.status === 401) {
    if (typeof window !== "undefined") window.location.replace("/login");
    throw new ApiError(401, "Session expirée");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, messageOf(data?.detail));
  return data as T;
}
