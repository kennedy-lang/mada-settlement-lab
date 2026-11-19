// Liste blanche des routes accessibles depuis le navigateur (testée par Vitest).
const ALLOWED_ROOTS = new Set(["submissions", "records", "audit", "users", "stats", "organizations"]);
// "admin" n'est autorisé que pour ces deux sous-chemins ; l'API vérifie en plus le rôle (403).
const ADMIN_SUBPATHS = new Set(["organizations", "users"]);
const SEGMENT_RE = /^[A-Za-z0-9_-]+$/;

export function isAllowed(segments: string[]): boolean {
  if (segments.length === 0 || !segments.every((s) => SEGMENT_RE.test(s))) return false;
  if (segments[0] === "admin") return segments.length === 2 && ADMIN_SUBPATHS.has(segments[1]);
  return ALLOWED_ROOTS.has(segments[0]);
}
