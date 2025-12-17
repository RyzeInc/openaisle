"use client";

import { useTabs, type TabId } from "@/components/tabs/TabShell";

function TabButton({ id, label }: { id: TabId; label: string }) {
  const { activeTab, setActiveTab } = useTabs();
  const active = activeTab === id;

  return (
    <button
      type="button"
      onClick={() => setActiveTab(id)}
      className={[
        "w-full h-full flex flex-col items-center justify-center gap-1",
        "text-xs text-white",
        active ? "opacity-100" : "opacity-60",
      ].join(" ")}
    >
      <div>{label}</div>
      <div className={active ? "h-1 w-6 rounded-full bg-white" : "h-1 w-6 rounded-full bg-transparent"} />
    </button>
  );
}

export function NavBarTabs() {
  return (
    <nav className="bg-black/80 backdrop-blur border-t border-white/10">
      <div className="h-[calc(56px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] grid grid-cols-5">
        <TabButton id="scan" label="Scan" />
        <TabButton id="basket" label="Basket" />
        <TabButton id="search" label="Search" />
        <TabButton id="posts" label="Posts" />
        <TabButton id="menu" label="Profile" />
      </div>
    </nav>
  );
}
