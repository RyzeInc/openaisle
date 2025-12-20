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

type IconType = React.ComponentType<{ className?: string }>;

function TabButton({
  id,
  label,
  Icon,
  isCenter = false,
}: {
  id: TabId;
  label: string;
  Icon: IconType;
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
            // “floating” center action
            "flex items-center justify-center rounded-full",
            "h-14 w-14 -mt-4",
            "shadow-lg",
            "border border-black/10",
            "bg-[#F4EFE6]",
            active ? "ring-2 ring-black/15" : "opacity-95",
          ].join(" ")}
        >
          <Icon className="h-7 w-7 text-black/80" />
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setActiveTab(id)}
      className={[
        "w-full h-full flex flex-col items-center justify-center",
        "gap-1 select-none",
        "text-[11px] leading-none",
        "text-black/70",
        active ? "text-black" : "",
      ].join(" ")}
      aria-current={active ? "page" : undefined}
    >
      <Icon className={active ? "h-5 w-5 text-black" : "h-5 w-5 text-black/55"} />
      <div className={active ? "font-medium" : ""}>{label}</div>
      <div
        className={
          active
            ? "h-1 w-6 rounded-full bg-black/60"
            : "h-1 w-6 rounded-full bg-transparent"
        }
      />
    </button>
  );
}

export function NavBarTabs() {
  return (
    <nav
      className={[
        // cream/tan “app chrome”
        "bg-[#F4EFE6]/95 backdrop-blur",
        "border-t border-black/10",
      ].join(" ")}
      style={{
        // keeps it “below” iOS home indicator area
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      <div
        className={[
          // taller + less cramped
          "grid grid-cols-5",
          "h-[72px]", // <- taller than 56
        ].join(" ")}
      >
        <TabButton id="basket" label="Basket" Icon={ShoppingBasket} />
        <TabButton id="search" label="Search" Icon={Search} />
        <TabButton id="scan" label="Scan" Icon={ScanLine} isCenter />
        <TabButton id="posts" label="Posts" Icon={MessageSquareText} />
        <TabButton id="menu" label="Profile" Icon={User} />
      </div>
    </nav>
  );
}
