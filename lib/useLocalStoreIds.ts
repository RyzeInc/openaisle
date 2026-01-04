"use client";

import { useState } from "react";

const STORAGE_KEY = "oa_store_ids";

export function useLocalStoreIds() {
  const [currentStoreId, setCurrentStoreId] = useState<string | null>(() => {
    try {
      const raw = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        return parsed.currentStoreId ?? null;
      }
    } catch {
      // ignore
    }
    return null;
  });

  const setCurrent = (storeId: string | null) => {
    setCurrentStoreId(storeId);
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ currentStoreId: storeId }));
      }
    } catch {
      // ignore
    }
  };

  return { currentStoreId, setCurrent };
}
