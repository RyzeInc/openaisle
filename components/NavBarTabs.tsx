"use client";

import React from "react";
import { useTabs, type TabId } from "@/components/tabs/TabShell";
import {
  ScanLine,
  ShoppingBasket,
  Search,
  MessageSquareText,
  User,
} from "lucide-react";

function TabButton({
  id,
  label,
  Icon,
  isCenter = false,
}: {
  id: TabId;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  isCenter?: boolean;
}) {
  const { activeTab, setActiveTab } = useTabs();
  const active = activeTab === id;

  if (isCenter) {
    return (
      <button
        type="button"
        onClick={() => setActiveTab(id)}
        className="w-full h-full flex items-center justify-center"
        aria-label={label}
      >
        <div
          className={[
            "flex items-center justify-center rounded-full",
            "h-12 w-12 -mt-3",
            "border border-white/15 bg-white/10 backdrop-blur",
            active ? "opacity-100" : "opacity-80",
          ].join(" ")}
        >
          <Icon className="h-6 w-6 text-white" />
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setActiveTab(id)}
      className={[
        "w-full h-full flex flex-col items-center justify-center gap-1",
        "text-[11px] leading-none text-white select-none",
        active ? "opacity-100" : "opacity-55",
      ].join(" ")}
    >
      <Icon className="h-5 w-5" />
      <div>{label}</div>
      <div
        className={
          active
            ? "h-1 w-6 rounded-full bg-white"
            : "h-1 w-6 rounded-full bg-transparent"
        }
      />
    </button>
  );
}

export function NavBarTabs() {
  return (
    <nav className="bg-black/80 backdrop-blur border-t border-white/10">
      <div className="h-[calc(56px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] grid grid-cols-5">
        <TabButton id="basket" label="Basket" Icon={ShoppingBasket} />
        <TabButton id="search" label="Search" Icon={Search} />
        <TabButton id="scan" label="Scan" Icon={ScanLine} isCenter />
        <TabButton id="posts" label="Posts" Icon={MessageSquareText} />
        <TabButton id="menu" label="Profile" Icon={User} />
      </div>
    </nav>
  );
}
