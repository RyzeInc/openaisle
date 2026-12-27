"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type TabId = "scan" | "basket" | "search" | "posts" | "menu";

type TabsCtx = {
  activeTab: TabId;
  setActiveTab: (t: TabId) => void;
};

const TabsContext = createContext<TabsCtx | null>(null);

export function useTabs(): TabsCtx {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error("useTabs must be used inside <TabShell />");
  return ctx;
}

/** For a screen that's also a page of its own, without tabs. */
export const useTabsIfAny = () => useContext(TabsContext);

function readHashTab(): TabId | null {
  const hash = window.location.hash || "";
  const m = hash.match(/^#(scan|basket|search|posts|menu)$/);
  return (m?.[1] as TabId) ?? null;
}

function writeHashTab(tab: TabId) {
  const next = `#${tab}`;
  if (window.location.hash === next) return;
  history.pushState(null, "", next);
}

function TabPane({
  id,
  activeTab,
  children,
}: {
  id: TabId;
  activeTab: TabId;
  children: React.ReactNode;
}) {
  const active = activeTab === id;
  return (
    <section
      aria-hidden={!active}
      className={[
        "absolute inset-0 overflow-auto overscroll-contain",
        "transition-transform transition-opacity duration-200 ease-out",
        active
          ? "opacity-100 translate-x-0 pointer-events-auto"
          : "opacity-0 translate-x-3 pointer-events-none",
      ].join(" ")}
    >
      {children}
    </section>
  );
}

export function TabShell({
  initialTab = "scan",
  renderTabBar,
  tabs,
}: {
  initialTab?: TabId;
  renderTabBar: () => React.ReactNode;
  tabs: Record<TabId, React.ReactNode>;
}) {
  // Always start with initialTab on both server and client to avoid hydration mismatch
  const [activeTab, setActiveTabState] = useState<TabId>(initialTab);

  // Sync with URL hash after hydration (client-only)
  useEffect(() => {
    const hashTab = readHashTab();
    if (hashTab && hashTab !== activeTab) {
      setActiveTabState(hashTab);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Preserve scroll per tab (best-effort)
  const lastScrollY = useRef<Record<TabId, number>>({
    scan: 0,
    basket: 0,
    search: 0,
    posts: 0,
    menu: 0,
  });
  const prevTab = useRef<TabId>(activeTab);

  const setActiveTab = React.useCallback((t: TabId) => {
    setActiveTabState((prev) => {
      if (prev === t) return prev;
      // Schedule hash update after render to avoid side effects during render
      queueMicrotask(() => {
        try {
          writeHashTab(t);
        } catch {
          // ignore
        }
      });
      return t;
    });
  }, []);

  useEffect(() => {
    const onHash = () => {
      const next = readHashTab();
      if (next) setActiveTabState(next);
    };

    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const prev = prevTab.current;
    lastScrollY.current[prev] = window.scrollY || 0;
    prevTab.current = activeTab;

    requestAnimationFrame(() => {
      const y = lastScrollY.current[activeTab] ?? 0;
      window.scrollTo(0, y);
    });
  }, [activeTab]);

  const ctxValue = useMemo(() => ({ activeTab, setActiveTab }), [activeTab, setActiveTab]);

  /**
   * Reserve space for the fixed tab bar:
   * - 72px bar height
   * - + iOS safe area inset bottom
   */
  const TAB_BAR_HEIGHT = 72;

  return (
    <TabsContext.Provider value={ctxValue}>
      <div className="fixed inset-0 bg-[#F4EFE6] flex flex-col">
        <div
          className="relative flex-1 min-h-0"
          style={{
            paddingBottom: `calc(${TAB_BAR_HEIGHT}px + env(safe-area-inset-bottom))`,
          }}
        >
          <div className="relative w-full h-full">
            <TabPane id="scan" activeTab={activeTab}>
              {tabs.scan}
            </TabPane>
            <TabPane id="basket" activeTab={activeTab}>
              {tabs.basket}
            </TabPane>
            <TabPane id="search" activeTab={activeTab}>
              {tabs.search}
            </TabPane>
            <TabPane id="posts" activeTab={activeTab}>
              {tabs.posts}
            </TabPane>
            <TabPane id="menu" activeTab={activeTab}>
              {tabs.menu}
            </TabPane>
          </div>
        </div>

        <div className="fixed bottom-0 left-0 right-0 z-50">
          {renderTabBar()}
        </div>
      </div>
    </TabsContext.Provider>
  );
}
