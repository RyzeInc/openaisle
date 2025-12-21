"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useMemo, useState } from "react";

const DEVICE_KEY = "oa.deviceId";

/** Stable owner key for Convex rows: userId when signed in; otherwise deviceId. */
export function useOwnerKey(): string | null {
  const { userId } = useAuth();
  const [deviceId, setDeviceId] = useState<string | null>(null);

  useEffect(() => {
    if (userId) return;

    try {
      const existing = window.localStorage.getItem(DEVICE_KEY);
      if (existing) {
        setDeviceId(existing);
        return;
      }
      const created = `device_${crypto.randomUUID()}`;
      window.localStorage.setItem(DEVICE_KEY, created);
      setDeviceId(created);
    } catch {
      setDeviceId("device_fallback");
    }
  }, [userId]);

  return useMemo(() => userId ?? deviceId, [userId, deviceId]);
}
