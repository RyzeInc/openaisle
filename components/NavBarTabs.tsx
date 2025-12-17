"use client";

import { NotebookPen, Search, ScanLine, Store, User } from "lucide-react";

import { useTabs, type TabId } from "@/components/tabs/TabShell";

function TabButton({ id, children }: { id: TabId; children: React.ReactNode }) {
  const { activeTab, setActiveTab } = useTabs();
  const active = activeTab === id;

  return (
    <button
      type="button"
      onClick={() => setActiveTab(id)}
      className={[
        "flex items-center justify-center",
        active ? "text-black" : "text-black/55",
      ].join(" ")}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </button>
  );
}

export function NavBarTabs() {
  const { activeTab } = useTabs();

  const scanActive = activeTab === "scan";

  return (
    <nav className="h-14 bg-white text-black flex items-center justify-around border-t border-zinc-200">
      <TabButton id="posts">
        <NotebookPen className="w-5 h-5" />
      </TabButton>

      <TabButton id="search">
        <Search className="w-5 h-5" />
      </TabButton>

      <TabButton id="scan">
        <div
          className={[
            "w-9 h-9 rounded-full flex items-center justify-center shadow-md",
            scanActive ? "bg-black text-white" : "bg-white text-black border border-black/20",
          ].join(" ")}
        >
          <ScanLine className="w-5 h-5" />
        </div>
      </TabButton>

      <TabButton id="basket">
        <Store className="w-5 h-5" />
      </TabButton>

      <TabButton id="menu">
        <User className="w-5 h-5" />
      </TabButton>
    </nav>
  );
}
