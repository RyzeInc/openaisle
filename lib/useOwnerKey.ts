"use client";

import { useEffect, useMemo, useState } from "react";

/**
 * Stable owner key used to associate basket/scans when user isn't authenticated.
 * Stored in localStorage. Safe to use in client components only.
 */
export function useOwnerKey() {
  const [key, setKey] = useState<string>("");

  useEffect(() => {
    try {
      const storageKey = "oa_owner_key";
      let existing = window.localStorage.getItem(storageKey);
      if (!existing) {
        // crypto.randomUUID is available in modern browsers
        existing = `anon_${crypto.randomUUID()}`;
        window.localStorage.setItem(storageKey, existing);
      }
      setKey(existing);
    } catch {
      // Fallback (e.g., private mode restrictions)
      setKey(`anon_${Date.now()}`);
    }
  }, []);

  return useMemo(() => key, [key]);
}
