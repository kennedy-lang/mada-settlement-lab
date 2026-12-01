"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/components/AppProviders";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
import { Alert, Field } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/session/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        setError(
          res.status === 401 ? t("login.invalid") : res.status === 403 ? t("login.disabled") : res.status === 429 ? t("login.locked") : t("login.unreachable"),
        );
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError(t("login.unreachable"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <div className="absolute right-4 top-4 flex items-center gap-2">
        <LanguageSwitcher />
        <ThemeToggle />
      </div>

      <div className="flex items-center gap-3">
        <Logo className="h-10 w-10" />
        <div>
          <h1 className="text-xl font-semibold">{t("app.name")}</h1>
          <p className="text-sm text-muted">{t("app.tagline")}</p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="card mt-8 space-y-4 p-6">
        <h2 className="text-lg font-semibold">{t("login.title")}</h2>
        <Field label={t("login.email")}>
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="field"
          />
        </Field>
        <Field label={t("login.password")}>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field"
          />
        </Field>
        {error && <Alert kind="error">{error}</Alert>}
        <button type="submit" disabled={busy} className="btn btn-primary w-full">
          {busy ? t("login.busy") : t("login.submit")}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-muted">{t("app.disclaimer")}</p>
    </main>
  );
}
