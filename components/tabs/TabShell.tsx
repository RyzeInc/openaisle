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
        "absolute inset-0",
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
  const [activeTab, setActiveTabState] = useState<TabId>(initialTab);

  // Preserve scroll position per tab (best-effort)
  const lastScrollY = useRef<Record<TabId, number>>({
    scan: 0,
    basket: 0,
    search: 0,
    posts: 0,
    menu: 0,
  });
  const prevTab = useRef<TabId>(activeTab);

  const setActiveTab = (t: TabId) => {
    if (t === activeTab) return;
    writeHashTab(t);
    setActiveTabState(t);
  };

  useEffect(() => {
    const t = readHashTab();
    if (t) setActiveTabState(t);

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

  // ✅ Keep bottom tab bar UNDER the iOS keyboard (do NOT float above it)
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;

    const setKbOffset = () => {
      if (!vv) {
        root.style.setProperty("--oa-kb-offset", "0px");
        return;
      }

      // Amount of screen "covered" by keyboard in px (best-effort)
      const keyboardPx = Math.max(
        0,
        window.innerHeight - (vv.height + vv.offsetTop)
      );

      // Push the tab bar DOWN by keyboard height so it ends up under the keyboard
      root.style.setProperty("--oa-kb-offset", `${keyboardPx}px`);
    };

    setKbOffset();

    if (!vv) return;

    vv.addEventListener("resize", setKbOffset);
    vv.addEventListener("scroll", setKbOffset);

    return () => {
      vv.removeEventListener("resize", setKbOffset);
      vv.removeEventListener("scroll", setKbOffset);
      root.style.removeProperty("--oa-kb-offset");
    };
  }, []);

  const ctxValue = useMemo(() => ({ activeTab, setActiveTab }), [activeTab]);

  return (
    <TabsContext.Provider value={ctxValue}>
      <div className="relative min-h-dvh">
        {/* Content padding accounts for tabbar height + safe area */}
        <div className="relative min-h-dvh pb-[calc(56px+env(safe-area-inset-bottom))]">
          <div className="relative min-h-dvh">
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

        {/* Tab bar stays fixed, but is pushed UNDER the keyboard when it opens */}
        <div
          className="fixed bottom-0 left-0 right-0 z-50"
          style={{
            transform: "translateY(var(--oa-kb-offset, 0px))",
          }}
        >
          {renderTabBar()}
        </div>
      </div>
    </TabsContext.Provider>
  );
}
