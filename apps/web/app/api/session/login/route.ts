import { NextRequest, NextResponse } from "next/server";
import { API_URL, COOKIE_NAME, COOKIE_SECURE, SESSION_SECONDS, sameOrigin } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ detail: "Origine non autorisée" }, { status: 403 });
  }
  let body: { email?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ detail: "Requête invalide" }, { status: 400 });
  }
  const email = String(body.email ?? "").slice(0, 200);
  const password = String(body.password ?? "").slice(0, 200);
  if (!email || !password) {
    return NextResponse.json({ detail: "Email et mot de passe requis" }, { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ username: email, password }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return NextResponse.json({ detail: "API injoignable" }, { status: 502 });
  }

  if (upstream.status === 401 || upstream.status === 403 || upstream.status === 429) {
    const err = await upstream.json().catch(() => null);
    return NextResponse.json(
      { detail: typeof err?.detail === "string" ? err.detail : "Connexion refusée" },
      { status: upstream.status },
    );
  }
  if (!upstream.ok) {
    return NextResponse.json({ detail: "Connexion impossible" }, { status: 502 });
  }

  const data = (await upstream.json()) as { access_token?: string };
  if (!data.access_token) {
    return NextResponse.json({ detail: "Réponse inattendue de l'API" }, { status: 502 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_NAME, data.access_token, {
    httpOnly: true,
    sameSite: "strict",
    secure: COOKIE_SECURE,
    path: "/",
    maxAge: SESSION_SECONDS,
  });
  return res;
}
