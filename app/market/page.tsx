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
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";
import { ErrorBoundary } from "@/components/ui/error";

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
  const [currentTime, setCurrentTime] = useState<string>("—:—");
  const [mounted, setMounted] = useState(false);

  /**
   * Whether the market has seen a scan lately. Previously hardcoded to "Open",
   * which said the same thing on a dead deployment as on a busy one.
   */
  const stats = useQuery(api.market.getHeadlineStats, {});
  const isActive = (stats?.obs24h ?? 0) > 0;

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

      {/* Center: Market status, derived from real scan activity */}
      <div className="flex items-center gap-3 text-sm">
        <div
          className={cn(
            "flex items-center gap-2 px-3 py-1 rounded-full border",
            isActive
              ? "bg-emerald-50 border-emerald-200"
              : "bg-zinc-100 border-zinc-200"
          )}
        >
          <div
            className={cn(
              "w-2 h-2 rounded-full",
              isActive ? "bg-emerald-500 animate-pulse" : "bg-zinc-400"
            )}
          />
          <span
            className={cn(
              "font-medium tabular-nums",
              isActive ? "text-emerald-700" : "text-zinc-600"
            )}
          >
            {stats === undefined
              ? "Checking activity…"
              : isActive
                ? `${stats.obs24h.toLocaleString()} prices today`
                : "No scans in 24h"}
          </span>
        </div>
        <span className="text-zinc-400">•</span>
        <span className="text-zinc-600 font-mono text-xs min-w-[50px]">
          {mounted ? currentTime : "—:—"}
        </span>
      </div>

      {/*
        Right: no refresh control by design — every figure on this page is a
        live Convex subscription, so there is nothing for a refresh to do.
      */}
      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <span className="relative flex size-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
          <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
        </span>
        Live
      </div>
    </header>
  );
}

export default function MarketPage() {
  return (
    /**
     * One boundary around the whole dashboard: none of these widgets handled a
     * failed query, so a thrown error rendered as a permanent loading skeleton.
     */
    <ErrorBoundary
      fallback={
        <div className="flex h-screen items-center justify-center bg-zinc-50 px-6">
          <div className="max-w-sm text-center">
            <h1 className="text-lg font-semibold text-zinc-900">
              Market data didn&apos;t load
            </h1>
            <p className="mt-2 text-sm text-zinc-500">
              Something went wrong fetching the latest prices. Reload to try again.
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
              >
                Reload
              </button>
              <Link
                href="/scan"
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
              >
                Back to app
              </Link>
            </div>
          </div>
        </div>
      }
    >
      <MarketDashboard />
    </ErrorBoundary>
  );
}

function MarketDashboard() {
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
