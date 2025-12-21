"use client";

import { TabShell } from "@/components/tabs/TabShell";
import { NavBarTabs } from "@/components/NavBarTabs";

import ScanTab from "./ScanTab";
import BasketTab from "@/components/basket/BasketTab";
import PostsTab from "@/components/posts/PostsTab";
import SearchTab from "@/components/search/SearchTab";
import ProfileTab from "@/components/profile/ProfileTab";

export default function ScanPage() {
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
