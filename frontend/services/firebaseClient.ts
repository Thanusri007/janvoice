"use client";

import { getApp, getApps, initializeApp } from "firebase/app";
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  linkWithPopup,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signInAnonymously,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";

let authInstance: Auth | null | undefined;
let anonymousSignIn: Promise<User> | null = null;

export function isFirebaseAuthConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  );
}

export function isGoogleSignInReady(): boolean {
  return isFirebaseAuthConfigured() && process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";
}

export function getJanVoiceAuth(): Auth | null {
  if (authInstance !== undefined) return authInstance;
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID;
  const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;
  if (!apiKey || !projectId || !appId || !authDomain) {
    authInstance = null;
    return null;
  }

  const config = { apiKey, projectId, appId, authDomain };
  const app = getApps().length ? getApp() : initializeApp(config);
  authInstance = getAuth(app);
  return authInstance;
}

export function observeJanVoiceUser(onUser: (user: User | null) => void): () => void {
  const auth = getJanVoiceAuth();
  if (!auth) {
    onUser(null);
    return () => undefined;
  }
  return onAuthStateChanged(auth, onUser, () => onUser(null));
}

export async function signInWithGoogle(): Promise<User | null> {
  const auth = getJanVoiceAuth();
  if (!auth) {
    throw new Error(
      "Google sign-in is not configured yet. Finish Firebase setup and add the Firebase web app settings before deploying.",
    );
  }
  if (!isGoogleSignInReady()) {
    throw new Error(
      "Google sign-in is not enabled for this deployment yet. Finish Firebase Google provider setup, then rebuild the site.",
    );
  }

  await setPersistence(auth, browserLocalPersistence);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  try {
    if (auth.currentUser?.isAnonymous) {
      try {
        return (await linkWithPopup(auth.currentUser, provider)).user;
      } catch (error) {
        const code = (error as { code?: string }).code;
        if (code !== "auth/credential-already-in-use" && code !== "auth/email-already-in-use") {
          throw error;
        }
      }
    }
    return (await signInWithPopup(auth, provider)).user;
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, provider);
      return null;
    }
    if (code === "auth/popup-closed-by-user") {
      throw new Error("Google sign-in was closed before it finished. Try again when you are ready.");
    }
    throw error;
  }
}

export async function signOutJanVoice(): Promise<void> {
  const auth = getJanVoiceAuth();
  if (!auth) return;
  await signOut(auth);
}

async function getCurrentUser(auth: Auth): Promise<User> {
  if (auth.currentUser) return auth.currentUser;
  const restored = await new Promise<User | null>((resolve) => {
    let unsubscribe: () => void = () => {};
    unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        unsubscribe();
        resolve(user);
      },
      () => {
        unsubscribe();
        resolve(null);
      },
    );
  });
  if (restored) return restored;
  if (!anonymousSignIn) {
    anonymousSignIn = signInAnonymously(auth).then((credential) => credential.user);
  }
  try {
    return await anonymousSignIn;
  } finally {
    anonymousSignIn = null;
  }
}

export async function janVoiceFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  // The local development API stores records in SQLite and does not accept Firebase
  // identity tokens. Skip Firebase anonymous sign-in entirely on the local app.
  const isLocal =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
  const civicEndpoint =
    typeof input === "string" &&
    new URL(input, typeof window !== "undefined" ? window.location.origin : "http://localhost").pathname.startsWith("/api/v1/");
  if (isLocal && !civicEndpoint) return fetch(input, init);

  const auth = getJanVoiceAuth();
  if (!auth) {
    throw new Error("JanVoice sign-in is not configured yet. Please try again later.");
  }

  let user: User;
  try {
    user = await getCurrentUser(auth);
  } catch {
    throw new Error("JanVoice could not start a secure session. Please check your connection and try again.");
  }
  const token = await user.getIdToken();
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}
