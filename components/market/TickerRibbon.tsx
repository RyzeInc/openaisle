"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

interface TickerItem {
  id: string;
  symbol: string;
  name: string;
  valueCents: number;
  change: number;
  direction: "up" | "down" | "flat";
}

function TickerItemDisplay({ item }: { item: TickerItem }) {
  const isUp = item.direction === "up";
  const isDown = item.direction === "down";
  const price = (item.valueCents / 100).toFixed(2);
  const changeAbs = Math.abs(item.change).toFixed(2);

  return (
    <div className="flex items-center gap-3 px-6 py-2 border-r border-zinc-800/50 whitespace-nowrap">
      {/* Symbol */}
      <span className="font-mono font-bold text-white tracking-tight">
        {item.symbol}
      </span>

      {/* Price */}
      <span className="font-mono text-zinc-300 tabular-nums">
        ${price}
      </span>

      {/* Change */}
      <span
        className={cn(
          "flex items-center gap-1 font-mono text-sm tabular-nums",
          isUp && "text-emerald-400",
          isDown && "text-red-400",
          !isUp && !isDown && "text-zinc-500"
        )}
      >
        {isUp && <TrendingUp className="w-3.5 h-3.5" />}
        {isDown && <TrendingDown className="w-3.5 h-3.5" />}
        {!isUp && !isDown && <Minus className="w-3.5 h-3.5" />}
        {isUp && "+"}
        {isDown && "-"}
        {changeAbs}%
      </span>
    </div>
  );
}

function TickerPlaceholder() {
  return (
    <div className="flex items-center gap-3 px-6 py-2 border-r border-zinc-800/50 whitespace-nowrap">
      <div className="w-14 h-4 bg-zinc-800 rounded animate-pulse" />
      <div className="w-12 h-4 bg-zinc-800 rounded animate-pulse" />
      <div className="w-16 h-4 bg-zinc-800 rounded animate-pulse" />
    </div>
  );
}

export function TickerRibbon() {
  const tickers = useQuery(api.market.getTickerRibbon);
  const isLoading = tickers === undefined;

  // Double the items for seamless infinite scroll
  const items = tickers ?? [];
  const doubledItems = [...items, ...items];

  return (
    <div className="relative w-full bg-zinc-950 border-b border-zinc-800 overflow-hidden">
      {/* Gradient fade edges */}
      <div className="absolute left-0 top-0 bottom-0 w-16 bg-gradient-to-r from-zinc-950 to-transparent z-10 pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-zinc-950 to-transparent z-10 pointer-events-none" />

      {/* Scrolling container */}
      <div
        className={cn(
          "flex",
          !isLoading && items.length > 0 && "animate-ticker"
        )}
        style={{
          // Width: items × ~200px each, doubled
          width: isLoading ? "auto" : `${doubledItems.length * 200}px`,
        }}
      >
        {isLoading ? (
          // Loading state — show 8 placeholders
          Array.from({ length: 8 }).map((_, i) => (
            <TickerPlaceholder key={i} />
          ))
        ) : items.length === 0 ? (
          // Empty state — aspirational placeholders
          <div className="flex items-center px-6 py-2 text-zinc-500 text-sm">
            <span className="animate-pulse">
              Price indices loading... Track prices to see market data
            </span>
          </div>
        ) : (
          // Real data — doubled for infinite scroll
          doubledItems.map((item, i) => (
            <TickerItemDisplay key={`${item.id}-${i}`} item={item} />
          ))
        )}
      </div>

      {/* Ticker animation */}
      <style jsx>{`
        @keyframes ticker-scroll {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        .animate-ticker {
          animation: ticker-scroll 30s linear infinite;
        }
        .animate-ticker:hover {
          animation-play-state: paused;
        }
      `}</style>
    </div>
  );
}

/**
 * Compact ticker for embedding in other views
 */
export function TickerRibbonCompact() {
  const tickers = useQuery(api.market.getTickerRibbon);
  const items = tickers ?? [];

  if (items.length === 0) return null;

  return (
    <div className="flex items-center gap-4 text-xs font-mono overflow-hidden">
      {items.slice(0, 5).map((item) => {
        const isUp = item.direction === "up";
        const isDown = item.direction === "down";
        return (
          <div key={item.id} className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-semibold text-zinc-700">{item.symbol}</span>
            <span
              className={cn(
                isUp && "text-emerald-600",
                isDown && "text-red-600",
                !isUp && !isDown && "text-zinc-400"
              )}
            >
              {isUp && "↑"}
              {isDown && "↓"}
              {Math.abs(item.change).toFixed(1)}%
            </span>
          </div>
        );
      })}
    </div>
  );
}
