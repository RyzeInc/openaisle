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
  setPaneRef,
  children,
}: {
  id: TabId;
  activeTab: TabId;
  setPaneRef: (id: TabId, el: HTMLDivElement | null) => void;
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
      <div
        ref={(el) => setPaneRef(id, el)}
        className="h-full w-full overflow-y-auto overscroll-contain"
      >
        {children}
      </div>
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

  const paneRefs = useRef<Record<TabId, HTMLDivElement | null>>({
    scan: null,
    basket: null,
    search: null,
    posts: null,
    menu: null,
  });

  const lastScrollTop = useRef<Record<TabId, number>>({
    scan: 0,
    basket: 0,
    search: 0,
    posts: 0,
    menu: 0,
  });

  const prevTab = useRef<TabId>(activeTab);

  const setPaneRef = (id: TabId, el: HTMLDivElement | null) => {
    paneRefs.current[id] = el;
  };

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
    const prevPane = paneRefs.current[prev];
    if (prevPane) lastScrollTop.current[prev] = prevPane.scrollTop;

    prevTab.current = activeTab;

    requestAnimationFrame(() => {
      const nextPane = paneRefs.current[activeTab];
      if (!nextPane) return;
      const y = lastScrollTop.current[activeTab] ?? 0;
      nextPane.scrollTop = y;
    });
  }, [activeTab]);

  const ctxValue = useMemo(() => ({ activeTab, setActiveTab }), [activeTab]);

  return (
    <TabsContext.Provider value={ctxValue}>
      <div className="relative min-h-dvh">
        {/* Leave room for bottom nav + iOS home indicator */}
        <div className="relative min-h-dvh pb-[calc(56px+env(safe-area-inset-bottom))]">
          <div className="relative min-h-dvh">
            <TabPane id="scan" activeTab={activeTab} setPaneRef={setPaneRef}>
              {tabs.scan}
            </TabPane>
            <TabPane id="basket" activeTab={activeTab} setPaneRef={setPaneRef}>
              {tabs.basket}
            </TabPane>
            <TabPane id="search" activeTab={activeTab} setPaneRef={setPaneRef}>
              {tabs.search}
            </TabPane>
            <TabPane id="posts" activeTab={activeTab} setPaneRef={setPaneRef}>
              {tabs.posts}
            </TabPane>
            <TabPane id="menu" activeTab={activeTab} setPaneRef={setPaneRef}>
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
