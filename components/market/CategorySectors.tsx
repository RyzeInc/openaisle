"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { TrendingUp, TrendingDown, Minus, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Area, AreaChart, ResponsiveContainer } from "recharts";

// Emoji map for category display
const categoryEmojis: Record<string, string> = {
  // Fixed core grocery (always first)
  "produce": "🥬",
  "dairy-eggs": "🥛",
  "bread-bakery": "🍞",
  "meat-seafood": "🥩",
  "pantry": "🥫",
  // Dynamic sectors (sorted by activity)
  "beverages": "🥤",
  "snacks": "🍿",
  "frozen": "🧊",
  "deli": "🥗",
  "baby-infant": "🍼",
  "personal-care": "🧴",
  "household": "🧹",
  "pet-supplies": "🐾",
  "health-wellness": "💊",
  "electronics": "🔋",
};

// Fake sparkline patterns for each category
function generateSparkline(seed: number): { v: number }[] {
  const base = 100 + (seed * 17) % 50;
  return Array.from({ length: 20 }, (_, i) => ({
    v: base + Math.sin(i * 0.5 + seed) * 15 + Math.random() * 5,
  }));
}

interface SectorCardProps {
  name: string;
  slug: string;
  value: number;
  change: number;
  direction: "up" | "down" | "flat";
  products: number;
  observations: number;
  index: number;
}

function SectorCard({
  name,
  slug,
  value,
  change,
  direction,
  products,
  observations,
  index,
}: SectorCardProps) {
  const emoji = categoryEmojis[slug] || "📦";
  const isUp = direction === "up";
  const isDown = direction === "down";
  const sparklineData = generateSparkline(index);
  const sparklineColor = isUp ? "#10b981" : isDown ? "#ef4444" : "#6b7280";

  const hasData = value > 0 || products > 0;

  return (
    <div
      className={cn(
        "relative group rounded-xl border p-4 overflow-hidden transition-all cursor-pointer",
        "hover:shadow-md hover:border-zinc-300",
        hasData ? "bg-white border-zinc-200" : "bg-zinc-50 border-zinc-200/50"
      )}
    >
      {/* Background sparkline */}
      <div className="absolute inset-0 opacity-20">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={sparklineData} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={`sectorGrad-${slug}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={sparklineColor} stopOpacity={0.4} />
                <stop offset="100%" stopColor={sparklineColor} stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area
              type="monotone"
              dataKey="v"
              stroke={sparklineColor}
              strokeWidth={1}
              fill={`url(#sectorGrad-${slug})`}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Content */}
      <div className="relative z-10">
        {/* Header: emoji + name */}
        <div className="flex items-center gap-2 mb-3">
          <span className="text-2xl">{emoji}</span>
          <span className="font-semibold text-zinc-900 text-sm truncate">{name}</span>
        </div>

        {/* Index value or placeholder */}
        <div className="flex items-baseline gap-2 mb-2">
          {hasData ? (
            <>
              <span className="text-2xl font-bold text-zinc-900 tabular-nums">
                {value > 0 ? value.toFixed(2) : "—"}
              </span>
              <span
                className={cn(
                  "flex items-center gap-0.5 text-xs font-semibold tabular-nums",
                  isUp && "text-emerald-600",
                  isDown && "text-red-600",
                  !isUp && !isDown && "text-zinc-400"
                )}
              >
                {isUp && <TrendingUp className="w-3 h-3" />}
                {isDown && <TrendingDown className="w-3 h-3" />}
                {!isUp && !isDown && <Minus className="w-3 h-3" />}
                {isUp && "+"}
                {Math.abs(change).toFixed(1)}%
              </span>
            </>
          ) : (
            <span className="text-lg font-medium text-zinc-400">Coming soon</span>
          )}
        </div>

        {/* Stats row */}
        <div className="flex items-center justify-between text-[10px] text-zinc-500">
          <span>{products > 0 ? `${products} products` : "No products yet"}</span>
          <ChevronRight className="w-3 h-3 text-zinc-400 opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
      </div>
    </div>
  );
}

function SectorCardSkeleton() {
  return (
    <div className="relative rounded-xl border border-zinc-200 bg-zinc-50 p-4 overflow-hidden">
      <div className="relative z-10">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 bg-zinc-200 rounded animate-pulse" />
          <div className="w-20 h-4 bg-zinc-200 rounded animate-pulse" />
        </div>
        <div className="w-16 h-6 bg-zinc-200 rounded animate-pulse mb-2" />
        <div className="w-24 h-3 bg-zinc-200 rounded animate-pulse" />
      </div>
    </div>
  );
}

// Number of sectors to show by default (5 fixed + 7 dynamic)
const DEFAULT_VISIBLE_SECTORS = 12;

export function CategorySectors() {
  const sectors = useQuery(api.market.getCategorySectors);
  const isLoading = sectors === undefined;
  const [showAll, setShowAll] = useState(false);

  const visibleSectors = showAll 
    ? sectors 
    : sectors?.slice(0, DEFAULT_VISIBLE_SECTORS);
  
  const hasMore = (sectors?.length ?? 0) > DEFAULT_VISIBLE_SECTORS;

  return (
    <div className="space-y-4">
      {/* Section header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-zinc-900">Category Sectors</h2>
          <p className="text-xs text-zinc-500">Price indices by grocery category</p>
        </div>
        {hasMore && (
          <button 
            onClick={() => setShowAll(!showAll)}
            className="text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            {showAll ? "Show Less ←" : "View All →"}
          </button>
        )}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
        {isLoading
          ? Array.from({ length: DEFAULT_VISIBLE_SECTORS }).map((_, i) => <SectorCardSkeleton key={i} />)
          : visibleSectors?.map((sector, i) => (
              <SectorCard
                key={sector.id}
                name={sector.name}
                slug={sector.slug}
                value={sector.value}
                change={sector.change}
                direction={sector.direction}
                products={sector.products}
                observations={sector.observations}
                index={i}
              />
            ))}
      </div>
    </div>
  );
}

/**
 * Horizontal scrolling compact version
 */
export function CategorySectorsCompact() {
  const sectors = useQuery(api.market.getCategorySectors);

  if (!sectors || sectors.length === 0) return null;

  return (
    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
      {sectors.slice(0, 8).map((sector) => {
        const emoji = categoryEmojis[sector.slug] || "📦";
        const isUp = sector.direction === "up";
        const isDown = sector.direction === "down";

        return (
          <div
            key={sector.id}
            className="flex items-center gap-2 px-3 py-1.5 bg-zinc-100 rounded-full whitespace-nowrap text-xs"
          >
            <span>{emoji}</span>
            <span className="font-medium text-zinc-700">{sector.name}</span>
            <span
              className={cn(
                "font-semibold tabular-nums",
                isUp && "text-emerald-600",
                isDown && "text-red-600",
                !isUp && !isDown && "text-zinc-400"
              )}
            >
              {isUp && "+"}
              {sector.change.toFixed(1)}%
            </span>
          </div>
        );
      })}
    </div>
  );
}
