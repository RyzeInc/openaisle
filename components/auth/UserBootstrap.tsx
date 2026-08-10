"use client";

import { useEffect, useRef } from "react";
import { useUser } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useOwnerKey } from "@/lib/useOwnerKey";

/**
 * Ensures the signed-in Clerk user has:
 * - users row (immutable core identity)
 * - profiles row (public pseudonymous identity)
 * - userStats row (points/stats)
 *
 * Then claims anything this device accumulated while signed out, so a user's
 * basket and past scans survive signing in.
 *
 * Keeps this logic out of individual tabs/components.
 */
export default function UserBootstrap() {
  const { isSignedIn, isLoaded } = useUser();
  const ensure = useMutation(api.users.ensureMyUser);
  const claim = useMutation(api.baskets.claimAnonymousOwner);
  const { anonKey } = useOwnerKey();
  const ran = useRef(false);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      ran.current = false;
      return;
    }
    if (ran.current) return;
    ran.current = true;

    void (async () => {
      await ensure();

      try {
        // Large scan histories are re-keyed in batches; keep going until done.
        // Bounded so a pathological history can't spin here forever.
        for (let pass = 0; pass < 20; pass++) {
          const result = await claim({ anonKey });
          if (!result.remaining) break;
        }
      } catch (error) {
        // Claiming is best-effort: failing it must not block sign-in. The
        // device keeps its anon key, so a later session can retry.
        console.error("Failed to claim anonymous data:", error);
      }
    })();
  }, [isLoaded, isSignedIn, ensure, claim, anonKey]);

  return null;
}
