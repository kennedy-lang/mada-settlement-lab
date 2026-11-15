"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useUser } from "./UserContext";

const ROLE_LABELS: Record<string, string> = {
  declarant: "Déclarant",
  analyste: "Analyste",
  auditeur: "Auditeur",
  admin: "Administrateur",
};

export default function NavBar() {
  const user = useUser();
  const router = useRouter();
  const pathname = usePathname();

  const links = [{ href: "/submissions", label: "Dépôts" }];

  async function logout() {
    await fetch("/api/session/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-6">
          <span className="text-sm font-semibold text-slate-900">Mada Settlement Lab</span>
          <nav className="flex gap-4 text-sm">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={
                  pathname.startsWith(l.href)
                    ? "font-medium text-blue-700"
                    : "text-slate-600 hover:text-slate-900"
                }
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-slate-600">
            {user.email} <span className="text-slate-400">({ROLE_LABELS[user.role] ?? user.role})</span>
          </span>
          <button
            onClick={logout}
            className="rounded border border-slate-300 px-3 py-1 text-slate-700 hover:bg-slate-100"
          >
            Déconnexion
          </button>
        </div>
      </div>
    </header>
  );
}
