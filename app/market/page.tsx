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
} from "lucide-react";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";

// Sidebar navigation items
const navItems = [
  { icon: Home, label: "Home", href: "/" },
  { icon: BarChart3, label: "Market", href: "/market", active: true },
  { icon: Search, label: "Search", href: "/search" },
  { icon: Scan, label: "Scan", href: "/scan" },
  { icon: ShoppingCart, label: "Basket", href: "/pwa" },
];

function Sidebar() {
  return (
    <aside className="w-64 bg-zinc-950 text-white flex flex-col h-screen sticky top-0">
      {/* Logo */}
      <div className="p-6 border-b border-zinc-800">
        <Link href="/" className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center">
            <span className="text-xl">🛒</span>
          </div>
          <div>
            <span className="font-bold text-lg">OpenAisle</span>
            <div className="text-xs text-zinc-500">Market Intelligence</div>
          </div>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4">
        <ul className="space-y-1 px-3">
          {navItems.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  item.active
                    ? "bg-zinc-800 text-white"
                    : "text-zinc-400 hover:text-white hover:bg-zinc-800/50"
                )}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </Link>
            </li>
          ))}
        </ul>

        {/* Divider */}
        <div className="my-4 mx-6 border-t border-zinc-800" />

        {/* Store Exchanges sidebar preview */}
        <div className="px-3">
          <h3 className="px-3 text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-2">
            Exchanges
          </h3>
          <StoreExchanges />
        </div>
      </nav>

      {/* User section */}
      <div className="p-4 border-t border-zinc-800">
        <SignedIn>
          <div className="flex items-center gap-3">
            <UserButton afterSignOutUrl="/" />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">My Account</div>
              <div className="text-xs text-zinc-500">Settings & Preferences</div>
            </div>
          </div>
        </SignedIn>
        <SignedOut>
          <SignInButton mode="modal">
            <button className="w-full px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition-colors">
              Sign In
            </button>
          </SignInButton>
        </SignedOut>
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
    <header className="h-14 bg-white border-b border-zinc-200 flex items-center justify-between px-6 sticky top-0 z-20">
      {/* Left: breadcrumb */}
      <div className="flex items-center gap-2 text-sm">
        <Link href="/" className="text-zinc-500 hover:text-zinc-700">
          <ChevronLeft className="w-4 h-4" />
        </Link>
        <span className="text-zinc-400">/</span>
        <span className="font-medium text-zinc-900">Market</span>
      </div>

      {/* Center: Market status */}
      <div className="flex items-center gap-2 text-sm">
        <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
        <span className="text-zinc-600">Market Open</span>
        <span className="text-zinc-400">•</span>
        <span className="text-zinc-500 tabular-nums min-w-[60px]">
          {mounted ? currentTime : "—:—"}
        </span>
      </div>

      {/* Right: actions */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleRefresh}
          className="p-2 hover:bg-zinc-100 rounded-lg transition-colors"
        >
          <RefreshCw className={cn("w-4 h-4 text-zinc-600", refreshing && "animate-spin")} />
        </button>
        <button className="p-2 hover:bg-zinc-100 rounded-lg transition-colors relative">
          <Bell className="w-4 h-4 text-zinc-600" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
        </button>
        <button className="p-2 hover:bg-zinc-100 rounded-lg transition-colors">
          <Settings className="w-4 h-4 text-zinc-600" />
        </button>
      </div>
    </header>
  );
}

export default function MarketPage() {
  return (
    <div className="flex min-h-screen bg-[#F4EFE6]">
      {/* Sidebar */}
      <Sidebar />

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Ticker ribbon at very top */}
        <TickerRibbon />

        {/* Top bar */}
        <TopBar />

        {/* Main content */}
        <main className="flex-1 p-6 overflow-auto">
          <div className="max-w-7xl mx-auto space-y-8">
            {/* Hero stats */}
            <section>
              <MarketHero />
            </section>

            {/* Category sectors */}
            <section>
              <CategorySectors />
            </section>

            {/* Price movers */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-bold text-zinc-900">Price Movers</h2>
                  <p className="text-xs text-zinc-500">Biggest price changes this week</p>
                </div>
              </div>
              <PriceMovers />
            </section>

            {/* Two-column: Top Products + Activity Feed */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <TopProductsTable />
              </div>
              <div className="lg:col-span-1">
                <ActivityFeed />
              </div>
            </section>
          </div>
        </main>

        {/* Footer */}
        <footer className="border-t border-zinc-200 bg-white px-6 py-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between text-xs text-zinc-500">
            <div className="flex items-center gap-4">
              <span>© 2026 OpenAisle</span>
              <span>•</span>
              <Link href="/about" className="hover:text-zinc-700">
                About
              </Link>
              <Link href="/privacy" className="hover:text-zinc-700">
                Privacy
              </Link>
              <Link href="/terms" className="hover:text-zinc-700">
                Terms
              </Link>
            </div>
            <div className="flex items-center gap-2">
              <span>Data updated continuously</span>
              <span>•</span>
              <span className="font-mono">v0.1.0-beta</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
