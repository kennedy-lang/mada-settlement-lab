import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import AppProviders from "@/components/AppProviders";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import StatusBadge from "@/components/StatusBadge";
import StatusTimeline from "@/components/StatusTimeline";
import ThemeToggle from "@/components/ThemeToggle";
import type { Lang, Theme } from "@/lib/i18n/config";

function renderWith(ui: ReactElement, lang: Lang = "fr", theme: Theme = "light") {
  return render(
    <AppProviders lang={lang} theme={theme}>
      {ui}
    </AppProviders>,
  );
}

describe("StatusBadge", () => {
  it("affiche le libellé traduit", () => {
    renderWith(<StatusBadge status="CONSOLIDE" />, "fr");
    expect(screen.getByText("Consolidé")).toBeInTheDocument();
  });
  it("change de langue", () => {
    renderWith(<StatusBadge status="CONSOLIDE" />, "mg");
    expect(screen.getByText("Natambatra")).toBeInTheDocument();
  });
  it("affiche le code brut pour un statut inconnu", () => {
    renderWith(<StatusBadge status="AUTRE" />);
    expect(screen.getByText("AUTRE")).toBeInTheDocument();
  });
});

describe("StatusTimeline", () => {
  it("affiche 4 étapes pour un dépôt consolidé", () => {
    renderWith(<StatusTimeline status="CONSOLIDE" />);
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });
  it("affiche 3 étapes et marque la dernière pour un dépôt rejeté", () => {
    renderWith(<StatusTimeline status="REJETE" />);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[2]).toHaveAttribute("aria-current", "step");
  });
});

describe("LanguageSwitcher", () => {
  it("liste Malagasy, Français puis English", () => {
    renderWith(<LanguageSwitcher />);
    fireEvent.click(screen.getByRole("button"));
    const labels = screen.getAllByRole("menuitemradio").map((el) => el.textContent);
    expect(labels).toEqual(["Malagasy", "Français", "English"]);
  });

  it("change la langue du document et mémorise le choix dans un cookie", () => {
    renderWith(<LanguageSwitcher />);
    fireEvent.click(screen.getByRole("button"));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Malagasy" }));
    expect(document.documentElement.lang).toBe("mg");
    expect(document.cookie).toContain("msl_lang=mg");
  });
});

describe("ThemeToggle", () => {
  it("bascule le mode sombre et mémorise le choix", () => {
    renderWith(<ThemeToggle />);
    const button = screen.getByRole("button", { name: "Passer en mode sombre" });
    fireEvent.click(button);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.cookie).toContain("msl_theme=dark");
    expect(screen.getByRole("button", { name: "Passer en mode clair" })).toBeInTheDocument();
  });
});
