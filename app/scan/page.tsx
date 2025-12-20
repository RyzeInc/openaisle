"use client";

import { TabShell } from "@/components/tabs/TabShell";
import { NavBarTabs } from "@/components/NavBarTabs";

import ScanTab from "./ScanTab";
import PostsTab from "@/components/posts/PostsTab";
import SearchTab from "@/components/search/SearchTab";
import ProfileTab from "@/components/profile/ProfileTab";

function BasketTab() {
  return (
    <main className="min-h-dvh bg-zinc-50 text-zinc-950 p-4">
      Basket (placeholder)
    </main>
  );
}

export default function ScanRoot() {
  return (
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
  );
}
