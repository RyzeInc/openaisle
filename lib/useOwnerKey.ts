"use client";

import { useEffect, useMemo, useState } from "react";

/**
 * Stable owner key used to associate basket/scans when user isn't authenticated.
 * Stored in localStorage. Safe to use in client components only.
 */
export function useOwnerKey() {
  const keyState = useState<string>(() => {
    try {
      const storageKey = "oa_owner_key";
      let existing = typeof window !== "undefined" ? window.localStorage.getItem(storageKey) : null;
      if (!existing) {
        const hasRandomUUID = typeof crypto !== "undefined" && typeof (crypto as unknown as { randomUUID?: () => string }).randomUUID === "function";
        const rand = hasRandomUUID ? (crypto as unknown as { randomUUID: () => string }).randomUUID() : String(Date.now());
        existing = `anon_${rand}`;
        if (typeof window !== "undefined") window.localStorage.setItem(storageKey, existing);
      }
      return existing ?? `anon_${Date.now()}`;
    } catch {
      return `anon_${Date.now()}`;
    }
  });
  const key = keyState[0];

  useEffect(() => {
    // keep localStorage in sync if key changes
    try {
      if (typeof window !== "undefined") window.localStorage.setItem("oa_owner_key", key);
    } catch {
      // ignore
    }
  }, [key]);

  return useMemo(() => key, [key]);
}
