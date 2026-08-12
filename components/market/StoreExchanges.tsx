"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Store, MapPin, Package, TrendingUp, TrendingDown, BarChart2 } from "lucide-react";
import { cn } from "@/lib/utils";

// Default chain logos (fallback)
const chainLogos: Record<string, string> = {
  publix: "🟢",
  "whole-foods": "🍃",
  walmart: "⭐",
  target: "🎯",
  kroger: "🔵",
  safeway: "🛒",
  "trader-joes": "🌺",
  costco: "📦",
  aldi: "🅰️",
  wegmans: "🛒",
};

interface StoreExchangeCardProps {
  name: string;
  slug: string;
  logoUrl: string | null;
  locations: number;
  productsTracked: number;
  avgPriceCents: number | null;
  pricingTier: string | null;
  avgVsMarket: number | null;
  liquidity: number | null;
}

function StoreExchangeCard({
  name,
  slug,
  logoUrl,
  locations,
  productsTracked,
  avgPriceCents,
  pricingTier,
  avgVsMarket,
  liquidity,
}: StoreExchangeCardProps) {
  const logo = chainLogos[slug] || "🏪";
  const hasData = productsTracked > 0;
  const isAboveMarket = avgVsMarket !== null && avgVsMarket > 0;
  const isBelowMarket = avgVsMarket !== null && avgVsMarket < 0;

  // Pricing tier colors
  const tierColors: Record<string, string> = {
    premium: "bg-purple-100 text-purple-700",
    mainstream: "bg-blue-100 text-blue-700",
    value: "bg-emerald-100 text-emerald-700",
    discount: "bg-orange-100 text-orange-700",
    online: "bg-zinc-100 text-zinc-700",
  };

  return (
    <div
      className={cn(
        "group p-4 rounded-lg border transition-all cursor-pointer",
        "hover:shadow-md hover:border-zinc-300",
        hasData ? "bg-white border-zinc-200" : "bg-zinc-50/50 border-zinc-200/50"
      )}
    >
      {/* Header: Logo + Name */}
      <div className="flex items-center gap-3 mb-3">
        <div
          className={cn(
            "w-10 h-10 rounded-lg flex items-center justify-center text-xl",
            hasData ? "bg-zinc-100" : "bg-zinc-100/50"
          )}
        >
          {logoUrl ? (
            <img src={logoUrl} alt={name} className="w-6 h-6 object-contain" />
          ) : (
            <span>{logo}</span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-zinc-900 text-sm truncate">{name}</div>
          <div className="flex items-center gap-1 text-xs text-zinc-500">
            <MapPin className="w-3 h-3" />
            {locations > 0 ? `${locations} locations` : "No locations"}
          </div>
        </div>
      </div>

      {/* Stats */}
      {hasData ? (
        <div className="space-y-2">
          {/* Average price */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-500">Avg Price</span>
            <span className="font-semibold text-zinc-900 tabular-nums">
              ${avgPriceCents !== null ? (avgPriceCents / 100).toFixed(2) : "—"}
            </span>
          </div>

          {/* vs Market */}
          {avgVsMarket !== null && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-500">vs Market</span>
              <span
                className={cn(
                  "flex items-center gap-1 text-xs font-semibold tabular-nums",
                  isAboveMarket && "text-red-600",
                  isBelowMarket && "text-emerald-600",
                  !isAboveMarket && !isBelowMarket && "text-zinc-500"
                )}
              >
                {isAboveMarket && <TrendingUp className="w-3 h-3" />}
                {isBelowMarket && <TrendingDown className="w-3 h-3" />}
                {isAboveMarket ? "+" : ""}
                {(avgVsMarket * 100).toFixed(1)}%
              </span>
            </div>
          )}

          {/* Products tracked */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-500">Products</span>
            <span className="text-xs font-medium text-zinc-700">{productsTracked}</span>
          </div>

          {/* Pricing tier badge */}
          {pricingTier && (
            <div className="pt-2">
              <span
                className={cn(
                  "inline-flex px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wide",
                  tierColors[pricingTier] || "bg-zinc-100 text-zinc-600"
                )}
              >
                {pricingTier}
              </span>
            </div>
          )}

          {/* Liquidity bar */}
          {liquidity !== null && (
            <div className="pt-1">
              <div className="flex items-center gap-2">
                <BarChart2 className="w-3 h-3 text-zinc-400" />
                <div className="flex-1 h-1.5 bg-zinc-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 rounded-full transition-all"
                    style={{ width: `${Math.min(100, liquidity * 100)}%` }}
                  />
                </div>
                <span className="text-[10px] text-zinc-500 tabular-nums">
                  {Math.round(liquidity * 100)}%
                </span>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-3">
          <Package className="w-5 h-5 mx-auto mb-1 text-zinc-300" />
          <p className="text-xs text-zinc-400">No price data yet</p>
        </div>
      )}
    </div>
  );
}

function StoreExchangeCardSkeleton() {
  return (
    <div className="p-4 rounded-lg border border-zinc-200 bg-zinc-50">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 bg-zinc-200 rounded-lg animate-pulse" />
        <div className="flex-1">
          <div className="w-24 h-4 bg-zinc-200 rounded animate-pulse mb-1" />
          <div className="w-16 h-3 bg-zinc-200 rounded animate-pulse" />
        </div>
      </div>
      <div className="space-y-2">
        <div className="w-full h-4 bg-zinc-200 rounded animate-pulse" />
        <div className="w-3/4 h-4 bg-zinc-200 rounded animate-pulse" />
      </div>
    </div>
  );
}

export function StoreExchanges() {
  const exchanges = useQuery(api.market.getStoreExchanges);
  const isLoading = exchanges === undefined;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-zinc-900">Store Exchanges</h2>
          <p className="text-xs text-zinc-500">Compare prices across chains</p>
        </div>
        {/* Comparing a real basket across stores lives in the Basket tab —
            send people there instead of dead-ending on a decorative link. */}
        <Link
          href="/scan#basket"
          className="text-xs font-medium text-blue-600 hover:text-blue-700"
        >
          Compare your basket →
        </Link>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 gap-3">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => <StoreExchangeCardSkeleton key={i} />)
        ) : !exchanges || exchanges.length === 0 ? (
          <div className="text-center py-8 text-zinc-500">
            <Store className="w-8 h-8 mx-auto mb-2 text-zinc-300" />
            <p className="text-sm font-medium">No store data yet</p>
            <p className="text-xs mt-1">Add stores to see comparisons</p>
          </div>
        ) : (
          exchanges.map((ex) => (
            <StoreExchangeCard
              key={ex.chainId}
              name={ex.name}
              slug={ex.slug}
              logoUrl={ex.logoUrl}
              locations={ex.locations}
              productsTracked={ex.productsTracked}
              avgPriceCents={ex.avgPriceCents}
              pricingTier={ex.pricingTier}
              avgVsMarket={ex.avgVsMarket}
              liquidity={ex.liquidity}
            />
          ))
        )}
      </div>
    </div>
  );
}

/**
 * Compact horizontal list version
 */
export function StoreExchangesCompact() {
  const exchanges = useQuery(api.market.getStoreExchanges);

  if (!exchanges || exchanges.length === 0) return null;

  return (
    <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
      {exchanges.slice(0, 6).map((ex) => {
        const logo = chainLogos[ex.slug] || "🏪";
        return (
          <div
            key={ex.chainId}
            className="flex items-center gap-2 px-3 py-2 bg-white border border-zinc-200 rounded-lg whitespace-nowrap text-sm"
          >
            <span className="text-lg">{logo}</span>
            <span className="font-medium text-zinc-800">{ex.name}</span>
            {ex.avgPriceCents !== null && (
              <span className="text-zinc-500 tabular-nums">
                ${(ex.avgPriceCents / 100).toFixed(2)} avg
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
