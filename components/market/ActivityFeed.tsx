"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Clock, User, Store, ScanLine } from "lucide-react";
import { cn } from "@/lib/utils";

function formatTimeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

interface ActivityItemProps {
  productName: string;
  brand?: string;
  storeName: string;
  chainName?: string;
  priceCents: number;
  source: string;
  observedAt: number;
}

function ActivityItem({
  productName,
  brand,
  storeName,
  chainName,
  priceCents,
  source,
  observedAt,
}: ActivityItemProps) {
  const timeAgo = formatTimeAgo(observedAt);

  // Source icon
  const sourceIcon =
    source === "barcode" ? "📱" : source === "receipt" ? "🧾" : source === "manual" ? "✏️" : "📷";

  return (
    <div className="flex items-start gap-3 py-3 px-4 border-b border-zinc-100 last:border-b-0 hover:bg-zinc-50 transition-colors">
      {/* Source icon */}
      <div className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-sm flex-shrink-0">
        {sourceIcon}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-medium text-zinc-900 truncate">{productName}</p>
            {brand && <p className="text-xs text-zinc-500 truncate">{brand}</p>}
          </div>
          <span className="font-semibold text-zinc-900 tabular-nums text-sm flex-shrink-0">
            ${(priceCents / 100).toFixed(2)}
          </span>
        </div>

        <div className="flex items-center gap-3 mt-1 text-xs text-zinc-500">
          <span className="flex items-center gap-1 truncate">
            <Store className="w-3 h-3 flex-shrink-0" />
            {chainName || storeName}
          </span>
          <span className="flex items-center gap-1 flex-shrink-0">
            <Clock className="w-3 h-3" />
            {timeAgo}
          </span>
        </div>
      </div>
    </div>
  );
}

function ActivityItemSkeleton() {
  return (
    <div className="flex items-start gap-3 py-3 px-4 border-b border-zinc-100">
      <div className="w-8 h-8 rounded-full bg-zinc-200 animate-pulse" />
      <div className="flex-1 space-y-2">
        <div className="w-3/4 h-4 bg-zinc-200 rounded animate-pulse" />
        <div className="w-1/2 h-3 bg-zinc-200 rounded animate-pulse" />
      </div>
      <div className="w-12 h-4 bg-zinc-200 rounded animate-pulse" />
    </div>
  );
}

function EmptyState() {
  return (
    <div className="text-center py-12 px-4">
      <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-zinc-100 flex items-center justify-center">
        <ScanLine className="w-8 h-8 text-zinc-400" />
      </div>
      <h3 className="text-sm font-semibold text-zinc-900 mb-1">No activity yet</h3>
      <p className="text-xs text-zinc-500 max-w-[200px] mx-auto">
        Price observations will appear here as the community scans products
      </p>
    </div>
  );
}

export function ActivityFeed() {
  const [limit, setLimit] = useState(15);
  const activity = useQuery(api.market.getRecentActivity, { limit });
  const isLoading = activity === undefined;
  const hasActivity = activity && activity.length > 0;

  return (
    <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden h-full flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-zinc-100 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
            <span className="font-semibold text-zinc-900">Live Activity</span>
          </div>
          <span className="text-xs text-zinc-500">
            {hasActivity ? `${activity.length} recent` : "Waiting..."}
          </span>
        </div>
      </div>

      {/* Feed */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div>
            {Array.from({ length: 8 }).map((_, i) => (
              <ActivityItemSkeleton key={i} />
            ))}
          </div>
        ) : hasActivity ? (
          <div>
            {activity.map((item) => (
              <ActivityItem
                key={item.id}
                productName={item.productName}
                brand={item.brand}
                storeName={item.storeName}
                chainName={item.chainName}
                priceCents={item.priceCents}
                source={item.source}
                observedAt={item.observedAt}
              />
            ))}
          </div>
        ) : (
          <EmptyState />
        )}
      </div>

      {/* Footer — loads more of the same feed rather than promising a page
          that doesn't exist. Hidden once the feed is fully drawn. */}
      {hasActivity && activity.length >= limit && (
        <div className="px-4 py-2 border-t border-zinc-100 bg-zinc-50 flex-shrink-0">
          <button
            type="button"
            onClick={() => setLimit((n) => n + 25)}
            className="text-xs font-medium text-blue-600 hover:text-blue-700 w-full text-center py-1"
          >
            Show more activity
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Compact horizontal ticker-style feed
 */
export function ActivityFeedTicker() {
  const activity = useQuery(api.market.getRecentActivity, { limit: 5 });

  if (!activity || activity.length === 0) return null;

  return (
    <div className="flex items-center gap-4 overflow-x-auto scrollbar-hide text-xs">
      <span className="text-zinc-500 flex-shrink-0 flex items-center gap-1">
        <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
        LIVE
      </span>
      {activity.slice(0, 5).map((item, i) => (
        <div
          key={item.id}
          className={cn(
            "flex items-center gap-2 whitespace-nowrap",
            i > 0 && "border-l border-zinc-200 pl-4"
          )}
        >
          <span className="text-zinc-700">{item.productName.slice(0, 25)}</span>
          <span className="font-semibold text-zinc-900 tabular-nums">
            ${(item.priceCents / 100).toFixed(2)}
          </span>
          <span className="text-zinc-400">@ {item.chainName || item.storeName}</span>
        </div>
      ))}
    </div>
  );
}
