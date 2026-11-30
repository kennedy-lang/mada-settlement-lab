"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useI18n } from "./AppProviders";
import { MenuIcon, XIcon } from "./Icons";
import LanguageSwitcher from "./LanguageSwitcher";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import { useUser } from "./UserContext";

export default function NavBar() {
  const user = useUser();
  const { t, tOpt } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const links = [
    { href: "/dashboard", label: t("nav.dashboard") },
    { href: "/submissions", label: t("nav.submissions") },
    { href: "/records", label: t("nav.records") },
    ...(user.role === "auditeur" || user.role === "admin" ? [{ href: "/audit", label: t("nav.audit") }] : []),
    ...(user.role === "admin" ? [{ href: "/admin", label: t("nav.admin") }] : []),
  ];

  async function logout() {
    await fetch("/api/session/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const linkClass = (href: string) =>
    `rounded-lg px-3 py-2 text-sm ${
      pathname.startsWith(href) ? "bg-soft font-semibold text-fg" : "text-muted hover:bg-soft hover:text-fg"
    }`;

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-brand-solid focus:px-3 focus:py-2 focus:text-on-brand"
      >
        {t("common.skip")}
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="flex items-center gap-2 font-semibold">
              <Logo />
              <span className="hidden sm:inline">{t("app.name")}</span>
            </Link>
            <nav aria-label={t("nav.main")} className="hidden items-center gap-1 lg:flex">
              {links.map((l) => (
                <Link key={l.href} href={l.href} className={linkClass(l.href)} aria-current={pathname.startsWith(l.href) ? "page" : undefined}>
                  {l.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="hidden items-center gap-2 lg:flex">
            <LanguageSwitcher />
            <ThemeToggle />
            <div className="max-w-[16rem] px-2 text-right text-xs leading-tight">
              <p className="truncate font-medium">{user.email}</p>
              <p className="text-muted">{tOpt(`role.${user.role}`) ?? user.role}</p>
            </div>
            <button type="button" onClick={logout} className="btn h-9">
              {t("nav.logout")}
            </button>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <LanguageSwitcher />
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              className="btn-icon"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={t("nav.menu")}
            >
              {open ? <XIcon className="h-4 w-4" /> : <MenuIcon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {open && (
          <div id="mobile-menu" className="border-t border-line bg-card lg:hidden">
            <nav aria-label={t("nav.main")} className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3">
              {links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className={linkClass(l.href)}
                  aria-current={pathname.startsWith(l.href) ? "page" : undefined}
                >
                  {l.label}
                </Link>
              ))}
              <div className="mt-2 flex items-center justify-between gap-3 border-t border-line pt-3">
                <div className="min-w-0 text-xs leading-tight">
                  <p className="truncate font-medium">{user.email}</p>
                  <p className="text-muted">{tOpt(`role.${user.role}`) ?? user.role}</p>
                </div>
                <button type="button" onClick={logout} className="btn h-9">
                  {t("nav.logout")}
                </button>
              </div>
            </nav>
          </div>
        )}
      </header>
    </>
  );
}
