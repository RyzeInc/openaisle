"use client";

import { useCallback, useEffect, useState } from "react";

export type UserCoords = { lat: number; lng: number };

/**
 * The browser's current position, requested once on mount.
 *
 * Deliberately quiet: a refusal or failure resolves to `null` rather than an
 * error state, because every caller's fallback is simply "don't show
 * distances". Callers that need to explain the failure should ask for the
 * position themselves.
 */
export function useUserLocation(): UserCoords | null {
  const [coords, setCoords] = useState<UserCoords | null>(null);

  const request = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      (position) =>
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        }),
      () => setCoords(null),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 }
    );
  }, []);

  useEffect(() => {
    request();
  }, [request]);

  return coords;
}
