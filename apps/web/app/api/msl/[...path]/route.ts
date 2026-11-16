import { NextRequest, NextResponse } from "next/server";
import { API_URL, COOKIE_NAME, sameOrigin } from "@/lib/server";

export const dynamic = "force-dynamic";

// Familles de routes accessibles depuis le navigateur.
const ALLOWED_ROOTS = new Set(["submissions", "records", "audit", "users", "stats", "organizations"]);
// "admin" n'est autorisé que pour ces deux sous-chemins ; l'API vérifie en plus le rôle (403).
const ADMIN_SUBPATHS = new Set(["organizations", "users"]);
const SEGMENT_RE = /^[A-Za-z0-9_-]+$/;
const MAX_BODY = 6 * 1024 * 1024; // l'API refuse au-delà de 5 Mo de fichier

function problem(status: number, detail: string) {
  return NextResponse.json({ detail }, { status });
}

function isAllowed(segments: string[]): boolean {
  if (segments.length === 0 || !segments.every((s) => SEGMENT_RE.test(s))) return false;
  if (segments[0] === "admin") return segments.length === 2 && ADMIN_SUBPATHS.has(segments[1]);
  return ALLOWED_ROOTS.has(segments[0]);
}

async function handle(req: NextRequest): Promise<NextResponse> {
  const path = req.nextUrl.pathname.replace(/^\/api\/msl\/?/, "");
  const segments = path.split("/").filter(Boolean);
  if (!isAllowed(segments)) return problem(404, "Ressource inconnue");

  const isRead = req.method === "GET";
  if (!isRead && !sameOrigin(req)) return problem(403, "Origine non autorisée");

  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) return problem(401, "Non authentifié");

  const headers = new Headers({ Authorization: `Bearer ${token}` });
  let body: ArrayBuffer | undefined;
  if (!isRead) {
    if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) {
      return problem(413, "Requête trop volumineuse");
    }
    body = await req.arrayBuffer();
    if (body.byteLength > MAX_BODY) return problem(413, "Requête trop volumineuse");
    const contentType = req.headers.get("content-type");
    if (contentType) headers.set("Content-Type", contentType);
  }

  // Les collections de l'API sont déclarées avec un "/" final (ex. /submissions/).
  const upstreamPath = segments.length === 1 ? `${segments[0]}/` : segments.join("/");
  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/${upstreamPath}${req.nextUrl.search}`, {
      method: req.method,
      headers,
      body,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    return problem(502, "API injoignable");
  }
  if (upstream.status >= 300 && upstream.status < 400) {
    return problem(502, "Redirection inattendue de l'API");
  }
  const payload = await upstream.arrayBuffer();
  return new NextResponse(payload, {
    status: upstream.status,
    headers: { "Content-Type": upstream.headers.get("content-type") ?? "application/json" },
  });
}

export { handle as GET, handle as POST };
