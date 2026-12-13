"use client";

import { useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  isGoogleSignInReady,
  observeJanVoiceUser,
  signInWithGoogle,
  signOutJanVoice,
} from "@/services/firebaseClient";

function GoogleMark() {
  return (
    <svg className="profileGoogleMark" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.7-.4-4H24v7.6h11a9.4 9.4 0 0 1-4.1 6.2v5h6.7c3.9-3.6 6-8.8 6-14.8Z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.7-5c-1.8 1.2-4 2-6.8 2-5.2 0-9.6-3.5-11.2-8.1H5.9v5.1A20 20 0 0 0 24 44Z" />
      <path fill="#FBBC05" d="M12.8 28.1a12 12 0 0 1 0-7.7v-5.1H5.9a20 20 0 0 0 0 17.9l6.9-5.1Z" />
      <path fill="#EA4335" d="M24 12.3c3 0 5.7 1 7.8 3.1l5.9-5.8C34.1 6.2 29.5 4 24 4A20 20 0 0 0 5.9 15.3l6.9 5.1c1.6-4.6 6-8.1 11.2-8.1Z" />
    </svg>
  );
}

function initials(user: User | null): string {
  const name = user?.displayName?.trim();
  return name ? name.slice(0, 1).toLocaleUpperCase() : "G";
}

function friendlyError(error: unknown): string {
  const code = (error as { code?: string })?.code;
  if (code === "auth/unauthorized-domain") {
    return "This website domain still needs to be added to Firebase Authentication's authorized domains.";
  }
  if (code === "auth/network-request-failed") {
    return "Google sign-in could not connect. Check your internet connection and try again.";
  }
  if (error instanceof Error) return error.message;
  return "Google sign-in could not be completed. Please try again.";
}

export default function ProfileMenu() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [googleSignInReady, setGoogleSignInReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setGoogleSignInReady(isGoogleSignInReady());
    return observeJanVoiceUser(setUser);
  }, []);

  useEffect(() => {
    if (!open) return;
    const closeIfOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", closeIfOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeIfOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  async function handleSignIn() {
    setBusy(true);
    setMessage("");
    try {
      const signedInUser = await signInWithGoogle();
      if (signedInUser) {
        setUser(signedInUser);
        setMessage("Your Google account is connected.");
      } else {
        setMessage("Continue the Google sign-in in the page that just opened.");
      }
    } catch (error) {
      setMessage(friendlyError(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    setMessage("");
    try {
      await signOutJanVoice();
      setUser(null);
      setMessage("You are signed out of your Google profile.");
    } catch (error) {
      setMessage(friendlyError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="profileMenu" ref={rootRef}>
      <button
        className="profileTrigger"
        type="button"
        aria-label={user ? `Open profile for ${user.displayName || user.email || "your account"}` : "Open JanVoice profile and Google sign-in"}
        aria-expanded={open}
        aria-controls="janvoice-profile-panel"
        onClick={() => {
          setMessage("");
          setOpen((current) => !current);
        }}
      >
        {user?.photoURL ? (
          <img src={user.photoURL} alt="" referrerPolicy="no-referrer" />
        ) : user ? (
          <span aria-hidden="true">{initials(user)}</span>
        ) : (
          <GoogleMark />
        )}
      </button>

      {open && (
        <section className="profilePanel" id="janvoice-profile-panel" aria-label="JanVoice profile">
          <div className="profilePanelHead">
            <div className="profileAvatar" aria-hidden="true">
              {user?.photoURL ? (
                <img src={user.photoURL} alt="" referrerPolicy="no-referrer" />
              ) : user ? (
                initials(user)
              ) : (
                <GoogleMark />
              )}
            </div>
            <div>
              <small>JANVOICE · PROFILE</small>
              <h2>{user?.displayName || (user?.isAnonymous ? "Guest profile" : "Your profile")}</h2>
              {user?.email && <p className="profileEmail">{user.email}</p>}
            </div>
          </div>

          <div className="profileStatus">
            <span className={user ? "profileStatusDot isConnected" : "profileStatusDot"} />
            {user ? (user.isAnonymous ? "Guest session on this browser" : "Google account connected") : "No Google account connected"}
          </div>

          {user ? (
            <button className="profileAction profileSignOut" type="button" onClick={handleSignOut} disabled={busy}>
              {busy ? "Signing out…" : "Sign out"}
            </button>
          ) : (
            <button className="profileAction profileSignIn" type="button" onClick={handleSignIn} disabled={busy}>
              <GoogleMark />
              {busy ? "Connecting…" : "Continue with Google"}
            </button>
          )}

          {!googleSignInReady && (
            <p className="profileSetupNote">
              Google sign-in is not enabled for this deployment yet. Firebase web settings and the Google provider must both be configured before an account can connect.
            </p>
          )}
          {message && <p className="profileMessage" role="status">{message}</p>}
          <p className="profilePrivacy">Your profile controls account access. JanVoice never asks for your Google password.</p>
        </section>
      )}
    </div>
  );
}
