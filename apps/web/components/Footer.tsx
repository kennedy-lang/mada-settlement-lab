"use client";

import { useI18n } from "./AppProviders";

export default function Footer() {
  const { t } = useI18n();
  return (
    <footer className="border-t border-line py-6 text-center text-xs text-muted">
      <p>{t("app.disclaimer")}</p>
    </footer>
  );
}
