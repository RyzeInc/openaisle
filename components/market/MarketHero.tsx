"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { TrendingUp, TrendingDown, Activity, BarChart3, Store, Package, Eye } from "lucide-react";
import { cn } from "@/lib/utils";

function StatCardLarge({
  label,
  value,
  subValue,
  delta,
  deltaLabel,
  icon: Icon,
  isLoading,
}: {
  label: string;
  value: string;
  subValue?: string;
  delta?: number;
  deltaLabel?: string;
  icon: React.ElementType;
  isLoading?: boolean;
}) {
  const isUp = delta !== undefined && delta > 0;
  const isDown = delta !== undefined && delta < 0;

  if (isLoading) {
    return (
      <div className="relative bg-white rounded-xl border border-zinc-200 p-6 overflow-hidden">
        <div className="absolute inset-0 opacity-20">
          <div className="h-full w-full bg-zinc-100 animate-pulse" />
        </div>
        <div className="relative z-10">
          <div className="w-32 h-4 bg-zinc-200 rounded animate-pulse mb-3" />
          <div className="w-40 h-10 bg-zinc-200 rounded animate-pulse mb-2" />
          <div className="w-24 h-3 bg-zinc-200 rounded animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative bg-white rounded-xl border border-zinc-200 p-6 overflow-hidden group hover:border-zinc-300 transition-colors">
      {/* Content */}
      <div className="relative z-10">
        {/* Header with icon */}
        <div className="flex items-center gap-2 mb-2">
          <Icon className="w-4 h-4 text-zinc-400" />
          <span className="text-xs font-medium text-zinc-500 uppercase tracking-wide">
            {label}
          </span>
        </div>

        {/* Big number */}
        <div className="flex items-baseline gap-3 mb-1">
          <span className="text-4xl font-bold text-zinc-900 tracking-tight tabular-nums">
            {value}
          </span>
          {delta !== undefined && (
            <span
              className={cn(
                "flex items-center gap-0.5 text-sm font-semibold tabular-nums",
                isUp && "text-emerald-600",
                isDown && "text-red-600",
                !isUp && !isDown && "text-zinc-400"
              )}
            >
              {isUp && <TrendingUp className="w-3.5 h-3.5" />}
              {isDown && <TrendingDown className="w-3.5 h-3.5" />}
              {isUp && "+"}
              {delta.toFixed(1)}%
            </span>
          )}
        </div>

        {/* Sub-text */}
        <div className="flex items-center gap-2 text-xs text-zinc-500">
          {subValue && <span>{subValue}</span>}
          {deltaLabel && <span className="text-zinc-400">• {deltaLabel}</span>}
        </div>
      </div>
    </div>
  );
}

function StatCardSmall({
  label,
  value,
  icon: Icon,
  isLoading,
}: {
  label: string;
  value: string;
  icon: React.ElementType;
  isLoading?: boolean;
}) {
  if (isLoading) {
    return (
      <div className="bg-zinc-50 rounded-lg border border-zinc-200 p-4">
        <div className="w-20 h-3 bg-zinc-200 rounded animate-pulse mb-2" />
        <div className="w-16 h-6 bg-zinc-200 rounded animate-pulse" />
      </div>
    );
  }

  return (
    <div className="bg-zinc-50 rounded-lg border border-zinc-200 p-4 hover:bg-zinc-100 transition-colors">
      <div className="flex items-center gap-1.5 mb-1">
        <Icon className="w-3.5 h-3.5 text-zinc-400" />
        <span className="text-[10px] font-medium text-zinc-500 uppercase tracking-wide">
          {label}
        </span>
      </div>
      <span className="text-xl font-bold text-zinc-800 tabular-nums">{value}</span>
    </div>
  );
}

export function MarketHero() {
  const stats = useQuery(api.market.getHeadlineStats);
  const isLoading = stats === undefined;

  const avgPrice = stats ? `$${(stats.avgPriceCents / 100).toFixed(2)}` : "$0.00";
  const minPrice = stats?.minPriceCents ? `$${(stats.minPriceCents / 100).toFixed(2)}` : "$0.00";
  const maxPrice = stats?.maxPriceCents ? `$${(stats.maxPriceCents / 100).toFixed(2)}` : "$0.00";

  return (
    <div className="space-y-4">
      {/* Main headline row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCardLarge
          label="Average Tracked Price"
          value={avgPrice}
          subValue={`Range: ${minPrice} – ${maxPrice}`}
          icon={BarChart3}
          isLoading={isLoading}
        />

        <StatCardLarge
          label="Products Tracked"
          value={stats?.totalProducts.toLocaleString() ?? "0"}
          subValue={`${stats?.totalStoreProducts.toLocaleString() ?? 0} store listings`}
          icon={Package}
          isLoading={isLoading}
        />

        <StatCardLarge
          label="24h Observations"
          value={stats?.obs24h.toLocaleString() ?? "0"}
          subValue={`${stats?.totalObservations.toLocaleString() ?? 0} all time`}
          delta={stats?.obsDelta}
          deltaLabel="vs prior 24h"
          icon={Eye}
          isLoading={isLoading}
        />

        <StatCardLarge
          label="Price Changes"
          value={stats?.changes24h.toLocaleString() ?? "0"}
          subValue={`${stats?.changes7d.toLocaleString() ?? 0} this week`}
          icon={Activity}
          isLoading={isLoading}
        />
      </div>

      {/* Secondary stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <StatCardSmall
          label="Chains"
          value={stats?.totalChains.toLocaleString() ?? "0"}
          icon={Store}
          isLoading={isLoading}
        />
        <StatCardSmall
          label="Locations"
          value={stats?.totalLocations.toLocaleString() ?? "0"}
          icon={Store}
          isLoading={isLoading}
        />
        <StatCardSmall
          label="Contributors"
          value={stats?.contributors7d.toLocaleString() ?? "0"}
          icon={Activity}
          isLoading={isLoading}
        />
        <StatCardSmall
          label="Avg Spread"
          value={stats?.maxPriceCents && stats?.minPriceCents 
            ? `$${((stats.maxPriceCents - stats.minPriceCents) / 100).toFixed(2)}`
            : "$0.00"}
          icon={BarChart3}
          isLoading={isLoading}
        />
        <StatCardSmall
          label="Data Coverage"
          value={stats?.totalProducts ? `${Math.min(100, Math.round((stats.totalStoreProducts / (stats.totalProducts * 5)) * 100))}%` : "0%"}
          icon={Eye}
          isLoading={isLoading}
        />
        <StatCardSmall
          label="Market Status"
          value={stats?.obs24h && stats.obs24h > 10 ? "Active" : "Building"}
          icon={Activity}
          isLoading={isLoading}
        />
      </div>
    </div>
  );
}

/**
 * Compact version for embedding
 */
export function MarketHeroCompact() {
  const stats = useQuery(api.market.getHeadlineStats);
  const avgPrice = stats ? `$${(stats.avgPriceCents / 100).toFixed(2)}` : "—";

  return (
    <div className="flex items-center gap-6 text-sm">
      <div className="flex items-center gap-2">
        <span className="text-zinc-500">Avg Price</span>
        <span className="font-semibold text-zinc-900">{avgPrice}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-zinc-500">Products</span>
        <span className="font-semibold text-zinc-900">{stats?.totalProducts ?? 0}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-zinc-500">24h Scans</span>
        <span className="font-semibold text-zinc-900">{stats?.obs24h ?? 0}</span>
      </div>
    </div>
  );
}
