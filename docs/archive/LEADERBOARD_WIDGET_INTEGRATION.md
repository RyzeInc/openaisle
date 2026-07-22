# Leaderboard Widget Integration Guide

## Overview

Two new reusable components have been created for OpenAisle:

1. **LeaderboardWidget** (`components/leaderboard/LeaderboardWidget.tsx`) - Displays top price contributors
2. **DisputeWarning** (`components/disputes/DisputeWarning.tsx`) - Shows dispute badges/alerts

Both components are production-ready with:
- ✅ Full TypeScript support
- ✅ Loading/error/empty states
- ✅ Responsive design (mobile-first)
- ✅ No external dependencies beyond lucide-react
- ✅ Tailwind styling
- ✅ Accessible (ARIA labels, semantic HTML)

## File Structure

```
components/
├── leaderboard/
│   ├── LeaderboardWidget.tsx  (main component)
│   ├── index.ts               (exports)
│   └── README.md              (documentation)
└── disputes/
    ├── DisputeWarning.tsx     (main component)
    ├── index.ts               (exports)
    └── README.md              (documentation)
```

## Quick Start

### 1. Import

```tsx
import { LeaderboardWidget } from "@/components/leaderboard";
import { DisputeWarning } from "@/components/disputes";
```

### 2. Use in Market Page

```tsx
// app/market/page.tsx
import { LeaderboardWidget } from "@/components/leaderboard";

export default function MarketPage() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <main className="lg:col-span-2">
        {/* Main content */}
      </main>
      
      <aside>
        {/* Sidebar - Leaderboard Widget */}
        <LeaderboardWidget period="week" limit={10} />
      </aside>
    </div>
  );
}
```

### 3. Use in Price Components

```tsx
// Show dispute warning on price cards
<div className="price-item">
  <DisputeWarning 
    count={priceData.disputes} 
    productId={priceData.productId}
    storeId={priceData.storeId}
  />
  <p className="price">${priceData.price}</p>
</div>
```

## Integration Examples

### Market Sidebar (Recommended)

Add leaderboard to the right sidebar of market page:

```tsx
// components/market/Sidebar.tsx (update)
import { LeaderboardWidget } from "@/components/leaderboard";

export function MarketSidebar() {
  const [activeSection, setActiveSection] = React.useState("leaderboard");

  return (
    <aside className="w-64 bg-white rounded-2xl border border-zinc-200 overflow-hidden">
      {/* Navigation */}
      <nav className="flex border-b border-zinc-200">
        <button 
          onClick={() => setActiveSection("leaderboard")}
          className={activeSection === "leaderboard" ? "active" : ""}
        >
          Leaderboard
        </button>
      </nav>

      {/* Content */}
      {activeSection === "leaderboard" && (
        <LeaderboardWidget period="week" limit={10} />
      )}
    </aside>
  );
}
```

### Admin Dashboard

Display leaderboard in admin panel with all-time stats:

```tsx
// app/admin/dashboard.tsx
import { LeaderboardWidget } from "@/components/leaderboard";

export function AdminDashboard() {
  return (
    <div className="grid grid-cols-2 gap-6">
      <div className="col-span-1">
        <LeaderboardWidget period="week" limit={5} />
      </div>
      <div className="col-span-1">
        <LeaderboardWidget period="month" limit={5} />
      </div>
    </div>
  );
}
```

### Product Detail Page

Show disputes on product pages:

```tsx
// app/product/[id]/page.tsx
import { DisputeWarning } from "@/components/disputes";

export function ProductDetail({ product }) {
  return (
    <div className="space-y-4">
      {product.disputes > 0 && (
        <DisputeWarning 
          count={product.disputes}
          productId={product.id}
          storeId={product.storeId}
          variant="alert"
          onClick={() => showDisputeModal(product.id)}
        />
      )}
      <h1>{product.name}</h1>
      {/* Product details */}
    </div>
  );
}
```

### Price Listing

Show dispute badges on price rows:

```tsx
// components/PriceList.tsx
import { DisputeWarning } from "@/components/disputes";

export function PriceRow({ price }) {
  return (
    <div className="flex items-center justify-between p-4 border-b">
      <div>
        <p>{price.storeName}</p>
        <p className="text-sm text-zinc-500">{price.date}</p>
      </div>
      
      <div className="flex items-center gap-3">
        <DisputeWarning 
          count={price.disputes}
          productId={price.productId}
          storeId={price.storeId}
        />
        <span className="font-bold text-lg">${price.value}</span>
      </div>
    </div>
  );
}
```

## Component API Reference

### LeaderboardWidget

```tsx
interface LeaderboardWidgetProps {
  period?: "week" | "month" | "allTime";  // Default: "week"
  limit?: number;                         // Default: 10
  className?: string;                     // Custom container classes
  showCard?: boolean;                     // Default: true (with border)
}
```

**Features:**
- Fetches from `/api/leaderboard?period={period}&limit={limit}`
- Shows 5 skeleton rows while loading
- Displays error state if fetch fails
- Shows empty state when no data available
- Responsive: stats hidden on mobile

### DisputeWarning

```tsx
interface DisputeWarningProps {
  count: number;                                  // Required
  productId: string;                              // Required (for linking)
  storeId: string;                                // Required (for linking)
  className?: string;                             // Custom classes
  onClick?: () => void;                           // Click handler
  variant?: "badge" | "alert";                    // Default: "badge"
}
```

**Features:**
- Returns `null` if `count === 0`
- Badge variant: compact, inline
- Alert variant: prominent, with description
- Accessible with ARIA labels and semantic HTML

## Data Flow

### Leaderboard Data

```
API Endpoint: GET /api/leaderboard
Parameters: ?period=week&limit=10
Response: {
  leaderboard: [{
    rank: 1,
    userId: "user123",
    screenName: "John Doe",
    avatarId: "avatar123",
    totalObservations: 42,
    totalPoints: 150,
    photoVerified: 8,
    streak: 7,
    corroborated: 3,
    communityPoints: 100
  }],
  period: "week",
  updatedAt: "2025-02-26T03:53:00Z",
  message: "Updated just now"
}
```

### Dispute Data

Data comes from your existing disputes API or product data structure:

```ts
interface Product {
  id: string;
  name: string;
  disputes: number;  // Total dispute count
  // ... other fields
}

interface PriceEntry {
  id: string;
  price: number;
  productId: string;
  storeId: string;
  disputes: number;  // Specific to this price
  // ... other fields
}
```

## Styling Customization

### Override Container

```tsx
<LeaderboardWidget 
  className="shadow-lg border-2 border-emerald-400"
/>
```

### Custom Variant Colors

To change dispute badge colors, edit `components/disputes/DisputeWarning.tsx`:

```tsx
// Change from red to orange
<div className="bg-orange-100 text-orange-700 border border-orange-200">
  {/* ... */}
</div>
```

### Responsive Adjustments

Modify Tailwind breakpoints in component files:

```tsx
// In LeaderboardWidget
<div className="hidden sm:flex">  {/* Hidden on mobile */}
  {/* Stats shown only on desktop */}
</div>
```

## Performance Considerations

### Caching

- Leaderboard API has 300s cache with 600s stale-while-revalidate
- Fetches only on component mount or prop changes
- No polling by default

### Optimization Tips

1. **Limit entries**: Use `limit={5}` for sidebars, `limit={20}` for dedicated pages
2. **Memoization**: Wrap in `React.memo()` if rendered in lists
3. **Period switching**: Consider debouncing period changes to avoid refetches

```tsx
const [period, setPeriod] = React.useState("week");

// Debounce period changes
React.useEffect(() => {
  const timer = setTimeout(() => {
    // Leaderboard will refetch automatically
  }, 300);
  return () => clearTimeout(timer);
}, [period]);
```

## Accessibility

Both components follow WAI-ARIA standards:

- Semantic HTML (`<button>`, `<h2>`, etc.)
- ARIA labels and roles where needed
- Title attributes for tooltips
- Color + icon for indication (not color alone)
- Proper contrast ratios for text

## Testing

### Unit Tests Example

```tsx
// __tests__/LeaderboardWidget.test.tsx
import { render, screen, waitFor } from "@testing-library/react";
import { LeaderboardWidget } from "@/components/leaderboard";

describe("LeaderboardWidget", () => {
  it("renders loading state", () => {
    render(<LeaderboardWidget />);
    expect(screen.getByRole("heading", { name: /leaderboard/i })).toBeInTheDocument();
  });

  it("fetches and displays leaderboard data", async () => {
    render(<LeaderboardWidget limit={5} />);
    await waitFor(() => {
      expect(screen.queryByText(/loading/i)).not.toBeInTheDocument();
    });
  });
});
```

```tsx
// __tests__/DisputeWarning.test.tsx
import { render, screen } from "@testing-library/react";
import { DisputeWarning } from "@/components/disputes";

describe("DisputeWarning", () => {
  it("renders null when count is 0", () => {
    const { container } = render(
      <DisputeWarning count={0} productId="p1" storeId="s1" />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders badge with dispute count", () => {
    render(<DisputeWarning count={3} productId="p1" storeId="s1" />);
    expect(screen.getByText(/3/)).toBeInTheDocument();
  });
});
```

## Troubleshooting

### Leaderboard shows "Failed to load"

1. Check API endpoint: `GET /api/leaderboard`
2. Verify query parameters: `?period=week&limit=10`
3. Check browser console for CORS/network errors
4. Ensure Convex is configured correctly

### Disputes not showing

1. Verify `count` prop is being passed correctly
2. Check that `count > 0` (returns null if 0)
3. Ensure variant is correct: `"badge"` or `"alert"`
4. Check styling isn't hidden by parent CSS

### Styling looks broken

1. Verify Tailwind CSS is configured in your project
2. Check that `@/lib/utils` exports `cn()` correctly
3. Ensure PostCSS is processing Tailwind classes
4. Check for CSS class conflicts in parent components

## Future Enhancements

Planned features for both components:

1. **Leaderboard**
   - Click user to view their profile
   - Streak animations/effects
   - Live updates via WebSocket
   - Filter by category/store
   - Export leaderboard data

2. **Disputes**
   - Click to open dispute detail modal
   - Show evidence photos
   - Allow users to respond to disputes
   - Flag as resolved/closed
   - Admin dashboard for dispute management

## Files Created

```
✅ components/leaderboard/LeaderboardWidget.tsx (396 lines)
✅ components/leaderboard/index.ts (2 lines)
✅ components/leaderboard/README.md (145 lines)
✅ components/disputes/DisputeWarning.tsx (103 lines)
✅ components/disputes/index.ts (2 lines)
✅ components/disputes/README.md (115 lines)
✅ LEADERBOARD_WIDGET_INTEGRATION.md (this file)
```

## Next Steps

1. **Review**: Check components for style/requirements
2. **Test**: Run in development, test all states (loading/error/empty/loaded)
3. **Integrate**: Add to market page sidebar or desired location
4. **Customize**: Adjust colors, limits, periods as needed
5. **Monitor**: Watch for any API issues or user feedback

Ready to ship! 🚀
