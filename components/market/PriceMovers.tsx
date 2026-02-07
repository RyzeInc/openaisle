"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { TrendingUp, TrendingDown, Clock, Package, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Area, AreaChart, ResponsiveContainer } from "recharts";

// Mini sparkline for table rows
function RowSparkline({ direction }: { direction: "up" | "down" | "flat" }) {
  const isUp = direction === "up";
  const color = isUp ? "#10b981" : "#ef4444";

  // Generate trend data based on direction
  const data = Array.from({ length: 12 }, (_, i) => ({
    v: isUp ? 50 + i * 3 + Math.random() * 10 : 100 - i * 3 - Math.random() * 10,
  }));

  return (
    <div className="w-16 h-6">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
          <Area
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={1.5}
            fill="transparent"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

interface MoverRowProps {
  name: string;
  brand?: string;
  storeName?: string;
  oldCents: number;
  newCents: number;
  changeCents: number;
  changePct: number;
  detectedAt: number;
  type?: string;
}

function MoverRow({
  name,
  brand,
  storeName,
  oldCents,
  newCents,
  changeCents,
  changePct,
  detectedAt,
  type,
}: MoverRowProps) {
  const isUp = changePct > 0;
  const timeAgo = formatTimeAgo(detectedAt);

  return (
    <tr className="border-b border-zinc-100 hover:bg-zinc-50 transition-colors">
      {/* Product */}
      <td className="py-3 px-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-zinc-100 rounded flex items-center justify-center">
            <Package className="w-4 h-4 text-zinc-400" />
          </div>
          <div className="min-w-0">
            <div className="font-medium text-zinc-900 text-sm truncate max-w-[180px]">
              {name}
            </div>
            {brand && (
              <div className="text-xs text-zinc-500 truncate max-w-[180px]">{brand}</div>
            )}
          </div>
        </div>
      </td>

      {/* Store */}
      <td className="py-3 px-4">
        <span className="text-sm text-zinc-600">{storeName || "—"}</span>
      </td>

      {/* Old Price */}
      <td className="py-3 px-4 text-right">
        <span className="text-sm text-zinc-500 tabular-nums line-through">
          ${(oldCents / 100).toFixed(2)}
        </span>
      </td>

      {/* New Price */}
      <td className="py-3 px-4 text-right">
        <span className="text-sm font-semibold text-zinc-900 tabular-nums">
          ${(newCents / 100).toFixed(2)}
        </span>
      </td>

      {/* Change $ */}
      <td className="py-3 px-4 text-right">
        <span
          className={cn(
            "text-sm font-medium tabular-nums",
            isUp ? "text-red-600" : "text-emerald-600"
          )}
        >
          {isUp ? "+" : ""}${(changeCents / 100).toFixed(2)}
        </span>
      </td>

      {/* Change % */}
      <td className="py-3 px-4 text-right">
        <span
          className={cn(
            "inline-flex items-center gap-1 text-sm font-semibold tabular-nums",
            isUp ? "text-red-600" : "text-emerald-600"
          )}
        >
          {isUp ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
          {isUp ? "+" : ""}
          {changePct.toFixed(1)}%
        </span>
      </td>

      {/* Trend */}
      <td className="py-3 px-4">
        <RowSparkline direction={isUp ? "up" : "down"} />
      </td>

      {/* Time */}
      <td className="py-3 px-4">
        <div className="flex items-center gap-1.5 text-xs text-zinc-500">
          <Clock className="w-3 h-3" />
          {timeAgo}
        </div>
      </td>
    </tr>
  );
}

function formatTimeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function EmptyState({ type }: { type: "gainers" | "losers" }) {
  return (
    <div className="text-center py-12 text-zinc-500">
      <AlertTriangle className="w-8 h-8 mx-auto mb-3 text-zinc-300" />
      <p className="text-sm font-medium">No price {type} detected</p>
      <p className="text-xs mt-1">
        {type === "gainers"
          ? "Scan products to track price increases"
          : "Scan products to find price drops"}
      </p>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 py-3 px-4">
          <div className="w-8 h-8 bg-zinc-200 rounded animate-pulse" />
          <div className="flex-1 space-y-2">
            <div className="w-32 h-4 bg-zinc-200 rounded animate-pulse" />
            <div className="w-20 h-3 bg-zinc-200 rounded animate-pulse" />
          </div>
          <div className="w-16 h-4 bg-zinc-200 rounded animate-pulse" />
          <div className="w-16 h-4 bg-zinc-200 rounded animate-pulse" />
        </div>
      ))}
    </div>
  );
}

export function PriceMovers() {
  const movers = useQuery(api.market.getPriceMovers, { hours: 168, limit: 10 });
  const isLoading = movers === undefined;

  const hasGainers = movers?.gainers && movers.gainers.length > 0;
  const hasLosers = movers?.losers && movers.losers.length > 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Price Increases (bad for consumers) */}
      <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-zinc-100 bg-red-50/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-red-600" />
              <span className="font-semibold text-zinc-900">Price Increases</span>
            </div>
            <span className="text-xs text-zinc-500">Last 7 days</span>
          </div>
        </div>

        {isLoading ? (
          <TableSkeleton />
        ) : hasGainers ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-zinc-50 text-xs text-zinc-500 uppercase tracking-wide">
                <tr>
                  <th className="py-2 px-4 font-medium">Product</th>
                  <th className="py-2 px-4 font-medium">Store</th>
                  <th className="py-2 px-4 font-medium text-right">Was</th>
                  <th className="py-2 px-4 font-medium text-right">Now</th>
                  <th className="py-2 px-4 font-medium text-right">Δ$</th>
                  <th className="py-2 px-4 font-medium text-right">Δ%</th>
                  <th className="py-2 px-4 font-medium">Trend</th>
                  <th className="py-2 px-4 font-medium">When</th>
                </tr>
              </thead>
              <tbody>
                {movers.gainers.slice(0, 5).map((m) => (
                  <MoverRow key={`${m.productId}-${m.detectedAt}`} {...m} />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState type="gainers" />
        )}
      </div>

      {/* Price Drops (good for consumers) */}
      <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-zinc-100 bg-emerald-50/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-emerald-600" />
              <span className="font-semibold text-zinc-900">Price Drops</span>
            </div>
            <span className="text-xs text-zinc-500">Last 7 days</span>
          </div>
        </div>

        {isLoading ? (
          <TableSkeleton />
        ) : hasLosers ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-zinc-50 text-xs text-zinc-500 uppercase tracking-wide">
                <tr>
                  <th className="py-2 px-4 font-medium">Product</th>
                  <th className="py-2 px-4 font-medium">Store</th>
                  <th className="py-2 px-4 font-medium text-right">Was</th>
                  <th className="py-2 px-4 font-medium text-right">Now</th>
                  <th className="py-2 px-4 font-medium text-right">Δ$</th>
                  <th className="py-2 px-4 font-medium text-right">Δ%</th>
                  <th className="py-2 px-4 font-medium">Trend</th>
                  <th className="py-2 px-4 font-medium">When</th>
                </tr>
              </thead>
              <tbody>
                {movers.losers.slice(0, 5).map((m) => (
                  <MoverRow key={`${m.productId}-${m.detectedAt}`} {...m} />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState type="losers" />
        )}
      </div>
    </div>
  );
}

/**
 * Top Products by tracking volume
 */
export function TopProductsTable() {
  const products = useQuery(api.market.getTopProducts, { limit: 10 });
  const isLoading = products === undefined;

  return (
    <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
      <div className="px-4 py-3 border-b border-zinc-100">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-zinc-900">Most Tracked Products</h3>
            <p className="text-xs text-zinc-500">By store coverage</p>
          </div>
          <button className="text-xs font-medium text-blue-600 hover:text-blue-700">
            View All →
          </button>
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton />
      ) : !products || products.length === 0 ? (
        <div className="text-center py-12 text-zinc-500">
          <Package className="w-8 h-8 mx-auto mb-3 text-zinc-300" />
          <p className="text-sm font-medium">No products tracked yet</p>
          <p className="text-xs mt-1">Start scanning to see data here</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-zinc-50 text-xs text-zinc-500 uppercase tracking-wide">
              <tr>
                <th className="py-2 px-4 font-medium">#</th>
                <th className="py-2 px-4 font-medium">Product</th>
                <th className="py-2 px-4 font-medium text-right">Avg</th>
                <th className="py-2 px-4 font-medium text-right">Low</th>
                <th className="py-2 px-4 font-medium text-right">High</th>
                <th className="py-2 px-4 font-medium text-right">Spread</th>
                <th className="py-2 px-4 font-medium text-right">Stores</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p, i) => (
                <tr
                  key={p.productId}
                  className="border-b border-zinc-100 hover:bg-zinc-50 transition-colors"
                >
                  <td className="py-3 px-4 text-zinc-400 text-sm">{i + 1}</td>
                  <td className="py-3 px-4">
                    <div className="min-w-0">
                      <div className="font-medium text-zinc-900 text-sm truncate max-w-[200px]">
                        {p.name}
                      </div>
                      {p.brand && (
                        <div className="text-xs text-zinc-500 truncate">{p.brand}</div>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <span className="font-semibold text-zinc-900 tabular-nums">
                      ${(p.avgCents / 100).toFixed(2)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <span className="text-sm text-emerald-600 tabular-nums">
                      ${(p.minCents / 100).toFixed(2)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <span className="text-sm text-red-600 tabular-nums">
                      ${(p.maxCents / 100).toFixed(2)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <span className="text-sm text-zinc-600 tabular-nums">
                      ${(p.spread / 100).toFixed(2)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-2 bg-zinc-100 rounded text-xs font-medium text-zinc-700">
                      {p.storeCount}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
