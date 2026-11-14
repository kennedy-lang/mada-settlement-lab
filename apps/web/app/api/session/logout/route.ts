import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, COOKIE_SECURE, sameOrigin } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ detail: "Origine non autorisée" }, { status: 403 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: COOKIE_SECURE,
    path: "/",
    maxAge: 0,
  });
  return res;
}
