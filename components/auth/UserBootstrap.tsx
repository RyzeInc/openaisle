"use client";

import { useEffect, useRef } from "react";
import { useUser } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";

/**
 * Ensures the signed-in Clerk user has:
 * - users row (immutable core identity)
 * - profiles row (public pseudonymous identity)
 * - userStats row (points/stats)
 *
 * Keeps this logic out of individual tabs/components.
 */
export default function UserBootstrap() {
  const { isSignedIn, isLoaded } = useUser();
  const ensure = useMutation(api.users.ensureMyUser);
  const ran = useRef(false);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      ran.current = false;
      return;
    }
    if (ran.current) return;
    ran.current = true;
    void ensure();
  }, [isLoaded, isSignedIn, ensure]);

  return null;
}
