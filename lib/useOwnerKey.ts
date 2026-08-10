"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "oa_owner_key";

function readOrCreateAnonKey(): string {
  const fallback = () => `anon_${Date.now()}`;

  if (typeof window === "undefined") return fallback();

  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing) return existing;

    const hasRandomUUID =
      typeof crypto !== "undefined" &&
      typeof (crypto as unknown as { randomUUID?: () => string }).randomUUID === "function";
    const rand = hasRandomUUID
      ? (crypto as unknown as { randomUUID: () => string }).randomUUID()
      : String(Date.now());

    const created = `anon_${rand}`;
    window.localStorage.setItem(STORAGE_KEY, created);
    return created;
  } catch {
    return fallback();
  }
}

export type OwnerKeyState = {
  /**
   * The value to pass to Convex as `ownerKey`.
   *
   * `undefined` when signed in — the server derives identity from the Clerk
   * token instead (see convex/lib/auth.ts resolveOwner). Passing a key here
   * while signed in would be ignored anyway; omitting it keeps the contract
   * honest.
   */
  ownerKey: string | undefined;
  /** The device key itself, regardless of auth state. Used to claim on sign-in. */
  anonKey: string;
  /** False until Clerk has loaded. Gate queries on this, not on `ownerKey`. */
  ready: boolean;
  isSignedIn: boolean;
};

/**
 * Identifies the current shopper.
 *
 * Signed out: a stable per-device `anon_*` key in localStorage, so baskets and
 * scans survive a refresh. Signed in: nothing — identity comes from the Clerk
 * token server-side, which is what makes contributions actually attach to the
 * user's account.
 */
export function useOwnerKey(): OwnerKeyState {
  const { isLoaded, isSignedIn } = useAuth();
  const [anonKey] = useState<string>(readOrCreateAnonKey);

  useEffect(() => {
    try {
      if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, anonKey);
    } catch {
      // localStorage unavailable (private mode / disabled). The in-memory key
      // still works for this session.
    }
  }, [anonKey]);

  return useMemo(
    () => ({
      ownerKey: isSignedIn ? undefined : anonKey,
      anonKey,
      ready: isLoaded,
      isSignedIn: !!isSignedIn,
    }),
    [anonKey, isLoaded, isSignedIn]
  );
}
