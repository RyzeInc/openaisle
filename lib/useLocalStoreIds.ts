"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "oa_store_ids";

export function useLocalStoreIds() {
  const [currentStoreId, setCurrentStoreId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setCurrentStoreId(parsed.currentStoreId ?? null);
      }
    } catch {
      // ignore
    }
  }, []);

  const setCurrent = (storeId: string | null) => {
    setCurrentStoreId(storeId);
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ currentStoreId: storeId })
      );
    } catch {
      // ignore
    }
  };

  return { currentStoreId, setCurrent };
}
