import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AppProviders from "@/components/AppProviders";
import AuditVerifier from "@/components/AuditVerifier";
import { api } from "@/lib/api";

vi.mock("@/lib/api", () => ({
  api: vi.fn(),
  ApiError: class ApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  },
}));

const apiMock = vi.mocked(api);
const HASH = "a".repeat(64);
const HEAD = { seq: 42, event_hash: HASH };
const OK = { ok: true, count: 42, break_seq: null, reason: null, detail: null, head_seq: 42, head_hash: HASH, duration_s: 0.12 };
const BROKEN = { ...OK, ok: false, count: 2, break_seq: 3, reason: "EVENT_HASH_MISMATCH", detail: "evenement modifie" };

function setup(verifyResult: unknown) {
  apiMock.mockReset();
  apiMock.mockImplementation((async (path: string) => {
    if (path.startsWith("audit/head")) return HEAD;
    if (path.startsWith("audit/verify")) return verifyResult;
    throw new Error("appel inattendu : " + path);
  }) as never);
  render(
    <AppProviders lang="fr" theme="light">
      <AuditVerifier />
    </AppProviders>,
  );
}

const verifyButton = () => screen.getByRole("button", { name: /Vérifier la chaîne/ });

describe("AuditVerifier", () => {
  beforeEach(() => {
    apiMock.mockReset();
  });

  it("affiche la tête de chaîne puis une chaîne intacte", async () => {
    setup(OK);
    expect(await screen.findByText("42")).toBeInTheDocument();
    fireEvent.click(verifyButton());
    expect(await screen.findByText("Chaîne intacte")).toBeInTheDocument();
    expect(apiMock).toHaveBeenCalledWith("audit/verify");
  });

  it("signale l'index de rupture", async () => {
    setup(BROKEN);
    await screen.findByText("42");
    fireEvent.click(verifyButton());
    expect(await screen.findByText("Rupture détectée à l'index 3")).toBeInTheDocument();
    expect(screen.getByText(/Événement modifié/)).toBeInTheDocument();
  });

  it("transmet l'ancre à l'API", async () => {
    setup(OK);
    await screen.findByText("42");
    fireEvent.click(screen.getByRole("button", { name: /Utiliser la tête actuelle/ }));
    fireEvent.click(verifyButton());
    await screen.findByText("Chaîne intacte");
    expect(apiMock).toHaveBeenCalledWith(`audit/verify?expect_seq=42&expect_hash=${HASH}`);
  });

  it("refuse une ancre invalide sans appeler l'API", async () => {
    setup(OK);
    await screen.findByText("42");
    fireEvent.change(screen.getByLabelText(/N° attendu/), { target: { value: "abc" } });
    fireEvent.click(verifyButton());
    expect(await screen.findByText(/Ancre invalide/)).toBeInTheDocument();
    await waitFor(() => {
      expect(apiMock.mock.calls.some((c) => String(c[0]).startsWith("audit/verify"))).toBe(false);
    });
  });
});
