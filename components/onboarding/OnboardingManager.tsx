"use client";

import { useEffect, useState } from "react";
import { OnboardingFlow } from "./OnboardingFlow";
import { useUser } from "@clerk/nextjs";

export function OnboardingManager() {
  const { isLoaded, user } = useUser();
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isLoaded) return;

    if (!user) {
      setIsLoading(false);
      return;
    }

    /**
     * Shown once per account, tracked in localStorage.
     *
     * There used to be an additional "created within the last 5 minutes"
     * condition, which meant anyone who signed up and arrived even slightly
     * later never saw it. The seen-key alone is enough to prevent repeats.
     */
    const onboardingKey = `onboarding_seen_${user.id}`;
    if (!localStorage.getItem(onboardingKey)) {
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
