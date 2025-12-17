"use client";

import { TabShell } from "@/components/tabs/TabShell";
import { NavBarTabs } from "@/components/NavBarTabs";
import ScanTab from "./ScanTab";

function BasketTab() {
  return <div className="p-4">Basket (placeholder)</div>;
}
function SearchTab() {
  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold">Search</h1>
      <p className="opacity-70">Placeholder to test tab switching + state.</p>
      <div className="mt-4 space-y-2">
        {Array.from({ length: 40 }).map((_, i) => (
          <div key={i} className="rounded-lg border p-3">
            Search row {i + 1}
          </div>
        ))}
      </div>
    </div>
  );
}
function PostsTab() {
  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold">Posts</h1>
      <p className="opacity-70">Placeholder to test tab switching + scroll preserve.</p>
      <div className="mt-4 space-y-2">
        {Array.from({ length: 40 }).map((_, i) => (
          <div key={i} className="rounded-lg border p-3">
            Post card {i + 1}
          </div>
        ))}
      </div>
    </div>
  );
}
function ProfileTab() {
  return <div className="p-4">Profile (placeholder)</div>;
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
