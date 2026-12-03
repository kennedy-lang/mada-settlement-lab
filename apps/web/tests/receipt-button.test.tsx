import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AppProviders from "@/components/AppProviders";
import ReceiptButton from "@/components/ReceiptButton";
import { api } from "@/lib/api";

vi.mock("@/lib/api", () => ({
  api: vi.fn(),
  ApiError: class ApiError extends Error {},
}));

const ID = "11111111-2222-3333-4444-555555555555";

describe("ReceiptButton", () => {
  it("télécharge l'accusé signé", async () => {
    vi.mocked(api).mockResolvedValue({ receipt: { submission_id: ID }, signature: { value: "x" } } as never);
    const create = vi.fn(() => "blob:test");
    Object.defineProperty(URL, "createObjectURL", { value: create, configurable: true, writable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: vi.fn(), configurable: true, writable: true });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(
      <AppProviders lang="fr" theme="light">
        <ReceiptButton id={ID} />
      </AppProviders>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Télécharger l'accusé de réception/ }));

    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(api).toHaveBeenCalledWith(`submissions/${ID}/receipt`);
    expect(create).toHaveBeenCalled();
    click.mockRestore();
  });

  it("affiche une erreur si le téléchargement échoue", async () => {
    vi.mocked(api).mockRejectedValue(new Error("boom"));
    render(
      <AppProviders lang="fr" theme="light">
        <ReceiptButton id={ID} />
      </AppProviders>,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Téléchargement impossible");
  });
});
