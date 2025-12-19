"use client";

import { TabShell } from "@/components/tabs/TabShell";
import { NavBarTabs } from "@/components/NavBarTabs";

import ScanTab from "./ScanTab";
import PostsTab from "@/components/posts/PostsTab";
import SearchTab from "@/components/search/SearchTab";

function BasketTab() {
  return (
    <main className="min-h-dvh bg-zinc-50 text-zinc-950 p-4">
      Basket (placeholder)
    </main>
  );
}

function ProfileTab() {
  return (
    <main className="min-h-dvh bg-zinc-50 text-zinc-950 p-4">
      Profile (placeholder)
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
