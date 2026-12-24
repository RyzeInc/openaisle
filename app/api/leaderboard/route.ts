import { NextResponse } from 'next/server';
import { ConvexHttpClient } from 'convex/browser';
import { api } from '@/convex/_generated/api';
import type { AvatarCustomization } from '@/lib/avatarCustomization';

const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL || '');

/**
 * Leaderboard API response
 */
interface LeaderboardResponse {
  leaderboard: Array<{
    rank: number;
    userId: string;
    screenName: string;
    avatarId: string;
    equippedCosmetics: string[];
    avatarCustomization: AvatarCustomization;
    totalObservations: number;
    totalPoints: number;
    photoVerified: number;
    corroborated: number;
    streak: number;
    communityPoints: number;
  }>;
  period: 'week' | 'month' | 'allTime';
  updatedAt: string;
  message: string;
}

/**
 * GET /api/leaderboard
 *
 * Query parameters:
 * - period: "week" | "month" | "allTime" (default: "week")
 * - limit: number (default: 100, max: 1000)
 *
 * Returns top price contributors for the given period with ranking.
 */
export async function GET(request: Request) {
  try {
    // Parse query parameters
    const url = new URL(request.url);
    const periodParam = url.searchParams.get('period') || 'week';
    const limitParam = parseInt(url.searchParams.get('limit') || '100', 10);

    // Validate period
    if (!['week', 'month', 'allTime'].includes(periodParam)) {
      return NextResponse.json(
        {
          error: 'Invalid period. Must be one of: week, month, allTime',
        },
        { status: 400 }
      );
    }

    // Validate and constrain limit
    const limit = Math.min(Math.max(1, limitParam), 1000);

    const period = periodParam as 'week' | 'month' | 'allTime';

    // Call Convex query
    const leaderboard = await convex.query(api.leaderboard.getTopPriceContributors, {
      period,
      limit,
    });

    // Calculate how many minutes ago this was "computed"
    // (In a real system, you'd track actual computation time)
    const now = new Date();
    const updatedAt = now.toISOString();
    const minutesAgo = 0; // Fresh from query

    const response: LeaderboardResponse = {
      leaderboard: leaderboard.map((entry) => ({
        ...entry,
        userId: entry.userId as string,
      })),
      period,
      updatedAt,
      message: `Updated ${minutesAgo === 0 ? 'just now' : `${minutesAgo} minutes ago`}`,
    };

    return NextResponse.json(response, {
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      },
    });
  } catch (error) {
    console.error('[Leaderboard API] Error:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch leaderboard',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
