"use client";

import { useEffect, useState } from "react";

const CURRENT_KEY = "oa.store.current";
const COMPARE_KEY = "oa.store.compare";

/**
 * Lightweight store state (localStorage-first).
 * Later you can sync this to Convex userStoreState for cross-device.
 */
export function useLocalStoreIds() {
  const [currentStoreId, setCurrentStoreId] = useState<string | null>(null);
  const [compareStoreId, setCompareStoreId] = useState<string | null>(null);

  useEffect(() => {
    try {
      setCurrentStoreId(window.localStorage.getItem(CURRENT_KEY));
      setCompareStoreId(window.localStorage.getItem(COMPARE_KEY));
    } catch {
      // ignore
    }
  }, []);

  function setCurrent(id: string | null) {
    setCurrentStoreId(id);
    try {
      if (id) window.localStorage.setItem(CURRENT_KEY, id);
      else window.localStorage.removeItem(CURRENT_KEY);
    } catch {}
  }

  function setCompare(id: string | null) {
    setCompareStoreId(id);
    try {
      if (id) window.localStorage.setItem(COMPARE_KEY, id);
      else window.localStorage.removeItem(COMPARE_KEY);
    } catch {}
  }

  return { currentStoreId, compareStoreId, setCurrent, setCompare };
}
