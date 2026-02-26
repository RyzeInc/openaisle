# LeaderboardWidget Component

A reusable leaderboard widget that displays top price contributors in OpenAisle.

## Usage

```tsx
import { LeaderboardWidget } from "@/components/leaderboard";

// Basic usage - defaults to "week" period, limit 10
<LeaderboardWidget />

// Custom period and limit
<LeaderboardWidget period="month" limit={20} />

// Without card styling
<LeaderboardWidget period="allTime" showCard={false} />
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `period` | `"week" \| "month" \| "allTime"` | `"week"` | Time period for leaderboard data |
| `limit` | `number` | `10` | Maximum number of entries to display |
| `className` | `string` | `undefined` | Additional CSS classes for the container |
| `showCard` | `boolean` | `true` | Whether to render with card styling (border + shadow) |

## Display Elements

For each leaderboard entry, the component displays:

- **Rank Badge**: Circles with rank numbers, special colors for top 3
  - 1st: Gold (🥇)
  - 2nd: Silver (🥈)
  - 3rd: Bronze (🥉)
  - 4-10: Colored circles
  - 10+: Plain number

- **User Avatar**: Initials in colored circle (deterministic color by user ID)

- **User Info**: Screen name + observation count

- **Weekly Streak**: Days badge with flame icon (orange) - only shown if > 0

- **Photo-Verified Count**: Count with camera icon (blue) - only shown if > 0

- **Total Points**: Right-aligned point value (emerald)

## States

### Loading
Shows 5 skeleton rows with shimmer animation while data is being fetched.

### Error
Displays "Failed to load leaderboard" message with prompt to retry.

### Empty
Shows icon + message when no leaderboard data is available yet.

### Loaded
Shows up to `limit` entries with all stats visible.

## Responsive Behavior

- **Mobile**: Full-width, compact spacing. Stats (streak, photos) hidden on small screens.
- **Desktop**: Card layout, full stats visible with gaps between sections.

## API Integration

The component fetches from `/api/leaderboard` with query parameters:
- `period` - Time period (week, month, allTime)
- `limit` - Number of results (1-1000)

### Expected Response

```ts
interface LeaderboardAPIResponse {
  leaderboard: Array<{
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
  }>;
  period: "week" | "month" | "allTime";
  updatedAt: string;
  message: string;
}
```

## Import Locations

- **Component**: `@/components/leaderboard`
- **Types**: `@/components/leaderboard` (exports `LeaderboardEntry`, `LeaderboardAPIResponse`)

## Example Integration

### In Market Page

```tsx
import { LeaderboardWidget } from "@/components/leaderboard";

export function MarketLayout() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2">
        {/* Main content */}
      </div>
      <aside>
        <LeaderboardWidget period="week" limit={10} />
      </aside>
    </div>
  );
}
```

### In Sidebar

```tsx
<nav className="space-y-4">
  <LeaderboardWidget period="week" limit={5} />
</nav>
```

## Styling Notes

- Uses Tailwind CSS classes
- No external UI library dependencies (only lucide-react for icons)
- Respects system dark/light mode via CSS variables
- Fully responsive with mobile-first approach
- Smooth transitions and hover effects

## Performance

- Single async fetch on mount (via useEffect)
- Re-fetches when `period` or `limit` props change
- Loading state shows immediately
- Data is cached by browser and API (300s max-age, 600s stale-while-revalidate)
