import type { Metadata } from "next";
import { cookies } from "next/headers";
import AppProviders from "@/components/AppProviders";
import { LANG_COOKIE, THEME_COOKIE, parseLang, parseTheme } from "@/lib/i18n/config";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mada Settlement Lab",
  description:
    "Plateforme sécurisée de contrôle qualité, de traçabilité et d'audit des données financières (projet académique, données fictives).",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Langue et thème viennent d'un cookie, validés par liste blanche : pas de flash au chargement.
  const jar = await cookies();
  const lang = parseLang(jar.get(LANG_COOKIE)?.value);
  const theme = parseTheme(jar.get(THEME_COOKIE)?.value);

  return (
    <html lang={lang} className={theme === "dark" ? "dark" : undefined} suppressHydrationWarning>
      <body className="min-h-screen bg-page text-fg antialiased">
        <AppProviders lang={lang} theme={theme}>
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
