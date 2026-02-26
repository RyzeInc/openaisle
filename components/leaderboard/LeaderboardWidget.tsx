"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Flame, Award, Camera } from "lucide-react";

/**
 * Leaderboard Widget Props
 */
export interface LeaderboardWidgetProps {
  /** Time period for leaderboard: "week", "month", or "allTime" */
  period?: "week" | "month" | "allTime";
  /** Maximum number of entries to display (default: 10) */
  limit?: number;
  /** Custom className for the container */
  className?: string;
  /** Show full card styling (default: true) */
  showCard?: boolean;
}

/**
 * Leaderboard entry from API
 */
interface LeaderboardEntry {
  rank: number;
  userId: string;
  screenName: string;
  avatarId: string;
  totalObservations: number;
  totalPoints: number;
  photoVerified: number;
  corroborated: number;
  streak: number;
  communityPoints: number;
}

/**
 * Leaderboard API response shape
 */
interface LeaderboardAPIResponse {
  leaderboard: LeaderboardEntry[];
  period: "week" | "month" | "allTime";
  updatedAt: string;
  message: string;
}

/**
 * Get color for rank badge (1-10)
 * 1 = gold, 2 = silver, 3 = bronze, 4-10 = gradient blues
 */
function getRankBadgeColor(rank: number): {
  bg: string;
  text: string;
  border: string;
} {
  switch (rank) {
    case 1:
      return {
        bg: "bg-amber-100",
        text: "text-amber-700",
        border: "border-amber-200",
      };
    case 2:
      return {
        bg: "bg-slate-100",
        text: "text-slate-700",
        border: "border-slate-200",
      };
    case 3:
      return {
        bg: "bg-orange-100",
        text: "text-orange-700",
        border: "border-orange-200",
      };
    default:
      const colors = [
        { bg: "bg-blue-100", text: "text-blue-700", border: "border-blue-200" },
        { bg: "bg-indigo-100", text: "text-indigo-700", border: "border-indigo-200" },
        { bg: "bg-cyan-100", text: "text-cyan-700", border: "border-cyan-200" },
        { bg: "bg-teal-100", text: "text-teal-700", border: "border-teal-200" },
        { bg: "bg-emerald-100", text: "text-emerald-700", border: "border-emerald-200" },
        { bg: "bg-green-100", text: "text-green-700", border: "border-green-200" },
        { bg: "bg-lime-100", text: "text-lime-700", border: "border-lime-200" },
      ];
      return colors[(rank - 4) % colors.length];
  }
}

/**
 * Rank Badge - Circular badge showing rank 1-10
 */
function RankBadge({ rank }: { rank: number }) {
  if (rank > 10) {
    return (
      <div className="w-10 h-10 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center text-xs font-semibold text-zinc-600 flex-shrink-0">
        {rank}
      </div>
    );
  }

  const { bg, text, border } = getRankBadgeColor(rank);

  return (
    <div
      className={cn(
        "w-10 h-10 rounded-full border-2 flex items-center justify-center text-xs font-bold flex-shrink-0",
        bg,
        text,
        border
      )}
    >
      {rank === 1 && "🥇"}
      {rank === 2 && "🥈"}
      {rank === 3 && "🥉"}
      {rank > 3 && rank}
    </div>
  );
}

/**
 * User Avatar - Simple initials circle
 */
function UserAvatar({
  screenName,
  avatarId,
}: {
  screenName: string;
  avatarId: string;
}) {
  const initials = screenName
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  // Deterministic color based on avatarId
  const colors = [
    "bg-red-400",
    "bg-orange-400",
    "bg-yellow-400",
    "bg-green-400",
    "bg-blue-400",
    "bg-indigo-400",
    "bg-purple-400",
    "bg-pink-400",
  ];
  const colorIndex =
    avatarId.charCodeAt(0) + avatarId.charCodeAt(avatarId.length - 1);
  const bgColor = colors[colorIndex % colors.length];

  return (
    <div
      className={cn(
        "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0",
        bgColor
      )}
      title={screenName}
    >
      {initials}
    </div>
  );
}

/**
 * Streak Badge - Days indicator with flame icon
 */
function StreakBadge({ streak }: { streak: number }) {
  if (streak === 0) return null;

  return (
    <div className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-orange-100 text-orange-700 text-xs font-semibold flex-shrink-0">
      <Flame className="w-3 h-3" />
      {streak}
    </div>
  );
}

/**
 * Photo Verified Badge
 */
function PhotoVerifiedBadge({ count }: { count: number }) {
  if (count === 0) return null;

  return (
    <div className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold flex-shrink-0">
      <Camera className="w-3 h-3" />
      {count}
    </div>
  );
}

/**
 * Leaderboard Row Skeleton
 */
function LeaderboardRowSkeleton() {
  return (
    <div className="flex items-center gap-3 p-3 sm:p-4 border-b border-zinc-100 last:border-b-0 animate-pulse">
      {/* Rank badge */}
      <div className="w-10 h-10 rounded-full bg-zinc-200 flex-shrink-0" />

      {/* Avatar */}
      <div className="w-8 h-8 rounded-full bg-zinc-200 flex-shrink-0" />

      {/* User info */}
      <div className="flex-1 min-w-0 space-y-1">
        <div className="h-4 bg-zinc-200 rounded w-24" />
        <div className="h-3 bg-zinc-100 rounded w-32" />
      </div>

      {/* Stats (hidden on mobile) */}
      <div className="hidden sm:flex items-center gap-2 flex-shrink-0">
        <div className="h-4 bg-zinc-200 rounded w-12" />
        <div className="h-4 bg-zinc-200 rounded w-12" />
        <div className="h-4 bg-zinc-200 rounded w-12" />
      </div>
    </div>
  );
}

/**
 * Leaderboard Entry Row
 */
function LeaderboardRow({ entry }: { entry: LeaderboardEntry }) {
  return (
    <div className="flex items-center gap-3 p-3 sm:p-4 border-b border-zinc-100 last:border-b-0 hover:bg-zinc-50 transition-colors">
      {/* Rank Badge */}
      <RankBadge rank={entry.rank} />

      {/* User Avatar */}
      <UserAvatar screenName={entry.screenName} avatarId={entry.avatarId} />

      {/* User Info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-zinc-900 truncate">
          {entry.screenName}
        </p>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-xs text-zinc-500 flex-shrink-0">
            {entry.totalObservations} observation{entry.totalObservations === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      {/* Stats (hidden on mobile) */}
      <div className="hidden sm:flex items-center gap-2 sm:gap-3 flex-shrink-0">
        <StreakBadge streak={entry.streak} />
        <PhotoVerifiedBadge count={entry.photoVerified} />
      </div>

      {/* Points (visible on all sizes) */}
      <div className="text-right flex-shrink-0">
        <p className="text-sm font-bold text-emerald-600">
          {entry.totalPoints}
        </p>
        <p className="text-xs text-zinc-500">pts</p>
      </div>
    </div>
  );
}

/**
 * Empty State
 */
function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4">
      <Award className="w-12 h-12 text-zinc-300 mb-3" />
      <h3 className="text-sm font-semibold text-zinc-900 mb-1">
        No leaderboard data yet
      </h3>
      <p className="text-xs text-zinc-500 text-center max-w-xs">
        Leaderboard will appear as community members contribute price observations
      </p>
    </div>
  );
}

/**
 * Error State
 */
function ErrorState() {
  return (
    <div className="flex flex-col items-center justify-center py-8 px-4 border border-red-100 rounded-lg bg-red-50">
      <h3 className="text-sm font-semibold text-red-900 mb-1">
        Failed to load leaderboard
      </h3>
      <p className="text-xs text-red-700">Please try again later</p>
    </div>
  );
}

/**
 * LeaderboardWidget - Displays top price contributors
 *
 * Usage:
 * ```tsx
 * <LeaderboardWidget period="week" limit={10} />
 * ```
 *
 * Displays:
 * - Rank badge (1-10 with colors, >10 as number)
 * - User avatar with initials
 * - Screen name and observation count
 * - Weekly streak (with flame icon)
 * - Photo-verified count (with camera icon)
 * - Total points
 *
 * Features:
 * - Loading state with skeleton placeholders
 * - Error handling with retry message
 * - Empty state when no data
 * - Responsive: full-width on mobile, compact stats on desktop
 * - No external dependencies beyond lucide-react
 */
export function LeaderboardWidget({
  period = "week",
  limit = 10,
  className,
  showCard = true,
}: LeaderboardWidgetProps) {
  const [data, setData] = React.useState<LeaderboardEntry[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Fetch leaderboard data
  React.useEffect(() => {
    const fetchLeaderboard = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await fetch(
          `/api/leaderboard?period=${period}&limit=${limit}`
        );

        if (!response.ok) {
          throw new Error(`Failed to fetch: ${response.statusText}`);
        }

        const result = (await response.json()) as LeaderboardAPIResponse;
        setData(result.leaderboard);
      } catch (err) {
        console.error("[LeaderboardWidget] Error:", err);
        setError(err instanceof Error ? err.message : "Unknown error");
        setData([]);
      } finally {
        setLoading(false);
      }
    };

    fetchLeaderboard();
  }, [period, limit]);

  // Render content
  const content = (
    <div className="w-full">
      {/* Header */}
      <div className="px-3 sm:px-4 py-3 sm:py-4 border-b border-zinc-200">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-zinc-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-emerald-600" />
              Leaderboard
            </h2>
            <p className="text-xs text-zinc-500 mt-1">
              {period === "week"
                ? "This week"
                : period === "month"
                  ? "This month"
                  : "All time"}{" "}
              top contributors
            </p>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="divide-y divide-zinc-100">
        {loading ? (
          // Loading state - 5 skeleton rows
          <>
            {Array.from({ length: 5 }).map((_, i) => (
              <LeaderboardRowSkeleton key={i} />
            ))}
          </>
        ) : error ? (
          // Error state
          <div className="p-4">
            <ErrorState />
          </div>
        ) : data && data.length > 0 ? (
          // Leaderboard data
          data.map((entry) => (
            <LeaderboardRow key={entry.userId} entry={entry} />
          ))
        ) : (
          // Empty state
          <div className="p-4">
            <EmptyState />
          </div>
        )}
      </div>
    </div>
  );

  if (showCard) {
    return (
      <div
        className={cn(
          "bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden",
          className
        )}
      >
        {content}
      </div>
    );
  }

  return (
    <div className={cn("bg-white rounded-2xl overflow-hidden", className)}>
      {content}
    </div>
  );
}

export type { LeaderboardEntry, LeaderboardAPIResponse };
