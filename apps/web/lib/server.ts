// Code serveur uniquement : ne jamais importer depuis un composant client.
import type { NextRequest } from "next/server";

export const API_URL = (process.env.API_URL ?? "http://localhost:8001").replace(/\/$/, "");
export const COOKIE_NAME = "msl_token";
export const COOKIE_SECURE = process.env.COOKIE_SECURE === "true";
export const SESSION_SECONDS = 60 * 60; // aligné sur JWT_EXPIRE_MINUTES=60

/** Protection CSRF : une requête qui modifie doit venir de notre propre site. */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
