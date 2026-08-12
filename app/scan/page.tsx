"use client";

import { TabShell } from "@/components/tabs/TabShell";
import { NavBarTabs } from "@/components/NavBarTabs";
import { OnboardingManager } from "@/components/onboarding/OnboardingManager";

import ScanTab from "./ScanTab";
import BasketTab from "@/components/basket/BasketTab";
import PostsTab from "@/components/posts/PostsTab";
import SearchTab from "@/components/search/SearchTab";
import ProfileTab from "@/components/profile/ProfileTab";

export default function ScanPage() {
  return (
    <>
      {/*
        Mounted here rather than in the root layout so the walkthrough only
        appears over the app itself, never over the marketing pages.
      */}
      <OnboardingManager />

      <TabShell
        initialTab="scan"
        renderTabBar={() => <NavBarTabs />}
        tabs={{
          scan: <ScanTab />,
          basket: <BasketTab />,
          search: <SearchTab />,
          posts: <PostsTab />,
          menu: <ProfileTab />,
        }}
      />
    </>
  );
}
