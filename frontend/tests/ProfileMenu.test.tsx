import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProfileMenu from "@/app/ProfileMenu";

const firebaseMock = vi.hoisted(() => ({
  googleReady: vi.fn(),
  observe: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("@/services/firebaseClient", () => ({
  isGoogleSignInReady: firebaseMock.googleReady,
  observeJanVoiceUser: firebaseMock.observe,
  signInWithGoogle: firebaseMock.signIn,
  signOutJanVoice: firebaseMock.signOut,
}));

describe("JanVoice profile menu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firebaseMock.googleReady.mockReturnValue(true);
    firebaseMock.observe.mockImplementation((listener: (user: null) => void) => {
      listener(null);
      return () => undefined;
    });
  });

  it("opens from the circular Google control and shows the signed-in account", async () => {
    firebaseMock.signIn.mockResolvedValue({
      displayName: "Akshith Jakkaraju",
      email: "akshith@example.com",
      photoURL: null,
      isAnonymous: false,
    });

    render(<ProfileMenu />);
    fireEvent.click(screen.getByRole("button", { name: /open janvoice profile/i }));
    expect(screen.getByRole("region", { name: "JanVoice profile" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /continue with google/i }));

    await waitFor(() => {
      expect(screen.getByText("Akshith Jakkaraju")).toBeTruthy();
      expect(screen.getByText("akshith@example.com")).toBeTruthy();
      expect(screen.getByText("Google account connected")).toBeTruthy();
    });
    expect(firebaseMock.signIn).toHaveBeenCalledOnce();
  });

  it("explains when Firebase web settings are missing", async () => {
    firebaseMock.googleReady.mockReturnValue(false);
    firebaseMock.signIn.mockRejectedValue(new Error("Firebase settings are missing."));

    render(<ProfileMenu />);
    fireEvent.click(screen.getByRole("button", { name: /open janvoice profile/i }));
    expect(screen.getByText(/Google sign-in is not enabled for this deployment yet/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /continue with google/i }));

    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Firebase settings are missing"));
    expect(firebaseMock.signIn).toHaveBeenCalledOnce();
  });
});
