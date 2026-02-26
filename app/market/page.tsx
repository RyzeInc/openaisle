"use client";

import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import {
  TickerRibbon,
  MarketHero,
  CategorySectors,
  PriceMovers,
  TopProductsTable,
  StoreExchanges,
  ActivityFeed,
} from "@/components/market";
import { LeaderboardWidget } from "@/components/leaderboard";
import {
  BarChart3,
  Home,
  Search,
  Scan,
  ShoppingCart,
  Bell,
  Settings,
  ChevronLeft,
  RefreshCw,
  Trophy,
} from "lucide-react";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { ConfidencePriceSample } from "@/components/market/ConfidencePriceSample";

// Market-specific sidebar sections
const marketSidebarSections = [
  { title: "Exchanges", id: "exchanges", icon: BarChart3 },
  { title: "Leaderboard", id: "leaderboard", icon: Trophy },
  { title: "Watchlist", id: "watchlist", icon: Search },
  { title: "Alerts", id: "alerts", icon: Bell },
];

function Sidebar() {
  const [activeSection, setActiveSection] = useState<string>("exchanges");

  return (
    <aside className="w-72 bg-zinc-950 text-white flex flex-col h-screen fixed left-0 top-0 border-r border-zinc-800 overflow-hidden z-40">
      {/* Logo/Header - Fixed height */}
      <div className="h-16 px-6 flex items-center border-b border-zinc-800 flex-shrink-0">
        <Link href="/" className="flex items-center gap-3 group w-full">
          <div className="w-9 h-9 bg-emerald-500 rounded-lg flex items-center justify-center group-hover:bg-emerald-600 transition-colors flex-shrink-0">
            <span className="text-lg">📊</span>
          </div>
          <div className="flex-1 min-w-0">
            <span className="font-bold text-base block truncate">Market</span>
            <span className="text-xs text-zinc-500">Premium</span>
          </div>
        </Link>
      </div>

      {/* Market Navigation - Scrollable */}
      <nav className="flex-1 overflow-y-auto py-4 space-y-2">
        {/* Store Exchanges Section */}
        <div className="px-3 mb-4">
          <button
            onClick={() => setActiveSection("exchanges")}
            className={cn(
              "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors mb-3",
              activeSection === "exchanges"
                ? "text-emerald-400 bg-zinc-800/50"
                : "text-zinc-400 hover:text-white hover:bg-zinc-800/30"
            )}
          >
            <BarChart3 className="w-4 h-4 flex-shrink-0" />
            <span>Market Exchanges</span>
          </button>

          {activeSection === "exchanges" && (
            <div className="pl-2 space-y-2 animate-in fade-in duration-200">
              <StoreExchanges />
            </div>
          )}
        </div>

        {/* Leaderboard Section */}
        <div className="px-3 mb-4">
          <button
            onClick={() => setActiveSection("leaderboard")}
            className={cn(
              "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors mb-3",
              activeSection === "leaderboard"
                ? "text-emerald-400 bg-zinc-800/50"
                : "text-zinc-400 hover:text-white hover:bg-zinc-800/30"
            )}
          >
            <Trophy className="w-4 h-4 flex-shrink-0" />
            <span>Top Contributors</span>
          </button>

          {activeSection === "leaderboard" && (
            <div className="pl-2 animate-in fade-in duration-200">
              <LeaderboardWidget period="week" limit={10} />
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="mx-3 border-t border-zinc-800/50" />

        {/* Quick Tools */}
        <div className="px-3">
          <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider px-3 py-2">
            Tools
          </h4>
          <ul className="space-y-1">
            <li>
              <button
                onClick={() => setActiveSection("alerts")}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                  activeSection === "alerts"
                    ? "text-emerald-400 bg-zinc-800/50"
                    : "text-zinc-400 hover:text-white hover:bg-zinc-800/30"
                )}
              >
                <Bell className="w-4 h-4 flex-shrink-0" />
                <span>Price Alerts</span>
              </button>
            </li>
            <li>
              <button
                onClick={() => setActiveSection("watchlist")}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                  activeSection === "watchlist"
                    ? "text-emerald-400 bg-zinc-800/50"
                    : "text-zinc-400 hover:text-white hover:bg-zinc-800/30"
                )}
              >
                <Search className="w-4 h-4 flex-shrink-0" />
                <span>Watchlist</span>
              </button>
            </li>
            <li>
              <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-zinc-400 hover:text-white hover:bg-zinc-800/30 transition-colors">
                <Settings className="w-4 h-4 flex-shrink-0" />
                <span>Settings</span>
              </button>
            </li>
          </ul>
        </div>
      </nav>

      {/* User section - Fixed height */}
      <div className="h-20 px-4 py-3 border-t border-zinc-800 flex flex-col justify-center flex-shrink-0">
        <SignedIn>
          <div className="flex items-center gap-2">
            <UserButton afterSignOutUrl="/" />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium truncate text-white">Account</div>
              <div className="text-xs text-zinc-500">Premium Access</div>
            </div>
          </div>
        </SignedIn>
        <SignedOut>
          <SignInButton mode="modal">
            <button className="w-full px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-medium transition-colors">
              Sign In
            </button>
          </SignInButton>
        </SignedOut>
      </div>

      {/* Footer note - Fixed height */}
      <div className="h-12 px-4 py-2 border-t border-zinc-800 flex items-center justify-center flex-shrink-0">
        <Link href="/" className="text-xs text-zinc-500 hover:text-zinc-400 transition-colors font-medium">
          ← Back to App
        </Link>
      </div>
    </aside>
  );
}

function TopBar() {
  const [refreshing, setRefreshing] = useState(false);
  const [currentTime, setCurrentTime] = useState<string>("—:—");
  const [mounted, setMounted] = useState(false);

  // Client-only time to avoid hydration mismatch
  useEffect(() => {
    setMounted(true);
    const updateTime = () => {
      setCurrentTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    };
    updateTime();
    const interval = setInterval(updateTime, 60000);
    return () => clearInterval(interval);
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 1000);
  };

  return (
    <header className="h-16 bg-white border-b border-zinc-200 flex items-center justify-between px-8 flex-shrink-0">
      {/* Left: breadcrumb */}
      <div className="flex items-center gap-2 text-sm">
        <Link href="/" className="text-zinc-500 hover:text-zinc-700 transition-colors">
          <ChevronLeft className="w-4 h-4" />
        </Link>
        <span className="text-zinc-300">/</span>
        <span className="font-semibold text-zinc-900">Market Intelligence</span>
      </div>

      {/* Center: Market status */}
      <div className="flex items-center gap-3 text-sm">
        <div className="flex items-center gap-2 px-3 py-1 bg-emerald-50 rounded-full border border-emerald-200">
          <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
          <span className="text-emerald-700 font-medium">Market Open</span>
        </div>
        <span className="text-zinc-400">•</span>
        <span className="text-zinc-600 font-mono text-xs min-w-[50px]">
          {mounted ? currentTime : "—:—"}
        </span>
      </div>

      {/* Right: actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={handleRefresh}
          className="p-2 hover:bg-zinc-100 rounded-lg transition-colors duration-200"
          title="Refresh data"
        >
          <RefreshCw className={cn("w-4 h-4 text-zinc-600", refreshing && "animate-spin")} />
        </button>
        <button className="p-2 hover:bg-zinc-100 rounded-lg transition-colors duration-200 relative" title="Notifications">
          <Bell className="w-4 h-4 text-zinc-600" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
        </button>
        <button className="p-2 hover:bg-zinc-100 rounded-lg transition-colors duration-200" title="Market settings">
          <Settings className="w-4 h-4 text-zinc-600" />
        </button>
      </div>
    </header>
  );
}

export default function MarketPage() {
  return (
    <div className="flex h-screen bg-zinc-50 overflow-hidden">
      {/* Sidebar */}
      <Sidebar />

      {/* Main content area */}
      <div className="flex-1 flex flex-col ml-72 min-w-0">
        {/* Ticker ribbon at very top */}
        <TickerRibbon />

        {/* Top bar */}
        <TopBar />

        {/* Main content - Scrollable with proper bounding */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden">
          <div className="h-full flex flex-col">
            {/* Content container with max-width bounding */}
            <div className="flex-1 px-8 py-8">
              <div className="max-w-[1600px] mx-auto space-y-8">
                {/* Hero stats */}
                <section className="animate-in fade-in slide-in-from-top-2 duration-500">
                  <MarketHero />
                </section>

                {/* Category sectors */}
                <section className="animate-in fade-in slide-in-from-top-2 duration-500 delay-100">
                  <CategorySectors />
                </section>

                {/* Price movers */}
                <section className="animate-in fade-in slide-in-from-top-2 duration-500 delay-200">
                  <div className="mb-4">
                    <h2 className="text-xl font-bold text-zinc-900">Price Movers</h2>
                    <p className="text-sm text-zinc-500">Biggest price changes this week</p>
                  </div>
                  <PriceMovers />
                </section>

                {/* Price Confidence Scores - Sample Integration */}
                <section className="animate-in fade-in slide-in-from-top-2 duration-500 delay-300">
                  <ConfidencePriceSample />
                </section>

                {/* Two-column: Top Products + Activity Feed */}
                <section className="animate-in fade-in slide-in-from-top-2 duration-500 delay-400">
                  <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                    <div className="xl:col-span-2">
                      <TopProductsTable />
                    </div>
                    <div className="xl:col-span-1">
                      <ActivityFeed />
                    </div>
                  </div>
                </section>

                {/* Footer spacing */}
                <div className="h-8" />
              </div>
            </div>

            {/* Footer - Sticky to bottom */}
            <footer className="border-t border-zinc-200 bg-white px-8 py-4 flex-shrink-0 mt-auto">
              <div className="max-w-[1600px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="font-medium text-zinc-700">© 2026 OpenAisle</span>
                  <span className="text-zinc-300">•</span>
                  <div className="flex items-center gap-4">
                    <Link href="/" className="hover:text-zinc-700 transition-colors">
                      About
                    </Link>
                    <Link href="/" className="hover:text-zinc-700 transition-colors">
                      Privacy
                    </Link>
                    <Link href="/" className="hover:text-zinc-700 transition-colors">
                      Terms
                    </Link>
                  </div>
                </div>
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <span>Live data</span>
                  <span>•</span>
                  <span className="font-mono text-zinc-400">v0.1.0-beta</span>
                </div>
              </div>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}
