"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { OnboardingFlow } from "./OnboardingFlow";
import { useUser } from "@clerk/nextjs";

const KEY = "onboarding_seen_";
const storageKey = (userId: string) => `${KEY}${userId}`;

/**
 * Shows the first-run walkthrough once per account.
 *
 * Read through `useSyncExternalStore` rather than an effect so the very first
 * client render already knows the answer — an effect-based version briefly
 * mounted the app underneath and then threw the walkthrough over the top of it.
 *
 * There used to be an extra "account created in the last 5 minutes" condition,
 * which meant anyone who signed up and arrived even slightly later never saw
 * this at all. The seen-key alone is enough to prevent repeats.
 */
export function OnboardingManager() {
  const { isLoaded, user } = useUser();
  const userId = user?.id;

  const seen = useSyncExternalStore(
    subscribeToStorage,
    () => (userId ? window.localStorage.getItem(storageKey(userId)) !== null : true),
    () => true // Server render: assume seen, so nothing flashes during hydration.
  );

  if (!isLoaded || !userId || seen) return null;

  return (
    <OnboardingFlow
      onComplete={() => {
        window.localStorage.setItem(storageKey(userId), "true");
        // Notify this tab; `storage` only fires in other tabs.
        window.dispatchEvent(new Event("onboarding-seen"));
      }}
    />
  );
}

/**
 * True once the walkthrough isn't going to cover the app, so it's a good time
 * to ask for the camera. Doesn't wait for the account on a phone that has seen
 * it, or for long when the account can't be reached.
 */
export function useWelcomeDone(): boolean {
  const { isLoaded, user } = useUser();
  const userId = user?.id;
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setWaited(true), 3000);
    return () => window.clearTimeout(timer);
  }, []);
  const seen = useSyncExternalStore(
    subscribeToStorage,
    () => (userId ? window.localStorage.getItem(storageKey(userId)) !== null : Object.keys(window.localStorage).some((key) => key.startsWith(KEY))),
    () => false,
  );
  return seen || (isLoaded ? !userId : waited);
}

function subscribeToStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("onboarding-seen", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("onboarding-seen", onChange);
  };
}
