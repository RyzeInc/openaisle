"use client";

import { useEffect, useState } from "react";
import { OnboardingFlow } from "./OnboardingFlow";
import { useUser } from "@clerk/nextjs";

export function OnboardingManager() {
  const { isLoaded, user } = useUser();
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isLoaded || !user) return;

    // Check if user has seen onboarding (stored in localStorage)
    const onboardingKey = `onboarding_seen_${user.id}`;
    const seen = localStorage.getItem(onboardingKey);

    // Check if this is first login (metadata or user creation time is very recent)
    const userCreatedAt = user.createdAt?.getTime() || 0;
    const now = Date.now();
    const isNewUser = (now - userCreatedAt) < 5 * 60 * 1000; // Within 5 minutes

    if (!seen && isNewUser) {
      setHasSeenOnboarding(false);
    }

    setIsLoading(false);
  }, [isLoaded, user]);

  const handleOnboardingComplete = () => {
    if (user) {
      const onboardingKey = `onboarding_seen_${user.id}`;
      localStorage.setItem(onboardingKey, "true");
      setHasSeenOnboarding(true);
    }
  };

  if (isLoading) return null;
  if (hasSeenOnboarding) return null;

  return <OnboardingFlow onComplete={handleOnboardingComplete} />;
}
