# Confidence Badges Integration Guide

## Overview

This guide explains how to integrate price confidence badges into the OpenAisle market page and other areas of the application.

## Components Created

### 1. **ConfidenceBadge & DisputeBadge** (`components/prices/ConfidenceBadge.tsx`)

Direct badge components that display confidence scores and dispute counts.

**ConfidenceBadge**
- Props: `{ confidence: 0-1, reason?: string, className?: string, size?: "sm" | "md" }`
- Displays percentage with color coding:
  - Green (✓): confidence > 0.75 (high)
  - Yellow (⚠): confidence 0.5-0.75 (medium)
  - Red (✕): confidence < 0.5 (low)
- Shows tooltip on hover with reason text

**DisputeBadge**
- Props: `{ count: number, className?: string, size?: "sm" | "md" }`
- Shows red badge: "Disputed (N)" when disputes exist
- Only renders if count > 0

### 2. **PriceWithConfidence** (`components/prices/PriceWithConfidence.tsx`)

Composite component that displays a price with confidence and dispute badges.

**Props:**
```typescript
{
  priceCents: number;           // Price in cents (e.g., 299 = $2.99)
  productId?: string;           // Convex product ID
  storeId?: string;             // Convex store ID
  showBadges?: boolean;         // Default: true
  className?: string;           // CSS classes for wrapper
  badgeSize?: "sm" | "md";      // Default: "sm"
}
```

**Features:**
- Automatically fetches confidence score from `/api/prices/confidence`
- Automatically fetches disputes from `/api/disputes`
- Shows loading spinner while fetching
- Gracefully handles errors (shows confidence without tooltip on error)
- Only fetches if productId and storeId are provided

**Example Usage:**
```tsx
import { PriceWithConfidence } from "@/components/prices/PriceWithConfidence";

<PriceWithConfidence
  priceCents={299}
  productId={productId}
  storeId={storeId}
  showBadges={true}
  badgeSize="sm"
/>
```

### 3. **useConfidenceData Hook** (`lib/useConfidenceData.ts`)

React hooks for fetching confidence and dispute data.

**Available Hooks:**

**useConfidence({ productId?, storeId?, enabled? })**
```tsx
const { data, loading, error } = useConfidence({
  productId: "product123",
  storeId: "store456",
  enabled: true // optional
});

// data returns:
{
  confidence: number;           // 0-1
  message?: string;             // Human-readable reason
  reasonCounts?: {
    photoVerified: number;
    corroborations: number;
    fresh: boolean;
    highRepObservers: number;
  };
  lastUpdated?: number;         // Epoch ms
}
```

**useDisputes({ productId?, storeId?, enabled? })**
```tsx
const { data, loading, error } = useDisputes({
  productId: "product123",
  storeId: "store456"
});

// data returns:
{
  count: number;  // Number of active disputes
}
```

**useConfidenceAndDisputes({ productId?, storeId?, enabled? })**
```tsx
const { confidence, disputes, loading, error } = useConfidenceAndDisputes({
  productId: "product123",
  storeId: "store456"
});

// Fetches both in parallel
```

## Integration Points

### Market Page (`app/market/page.tsx`)

Added `ConfidencePriceSample` component that showcases confidence badges. This is a non-breaking addition that demonstrates the feature.

### Price Movers Component

To integrate confidence badges into the PriceMovers component, update the MoverRow:

**Before:**
```tsx
<td className="py-3 px-4 text-right">
  <span className="text-sm font-semibold text-zinc-900 tabular-nums">
    ${(newCents / 100).toFixed(2)}
  </span>
</td>
```

**After:**
```tsx
import { PriceWithConfidence } from "@/components/prices/PriceWithConfidence";

<td className="py-3 px-4 text-right">
  <PriceWithConfidence
    priceCents={newCents}
    productId={productId}  // Pass from props
    storeId={storeId}      // Pass from props
    showBadges={true}
    badgeSize="sm"
  />
</td>
```

### Top Products Table

To add confidence to the TopProductsTable, you would need store context. Example for a single store view:

```tsx
import { PriceWithConfidence } from "@/components/prices/PriceWithConfidence";

{products.map((p, i) => (
  <tr key={p.productId}>
    {/* ... other cells ... */}
    <td className="py-3 px-4 text-right">
      <PriceWithConfidence
        priceCents={p.avgCents}
        productId={p.productId}
        storeId={selectedStoreId}
        showBadges={!!selectedStoreId}
        badgeSize="sm"
      />
    </td>
  </tr>
))}
```

### Custom Components

For any component displaying prices:

```tsx
import { ConfidenceBadge, DisputeBadge } from "@/components/prices/ConfidenceBadge";
import { useConfidenceAndDisputes } from "@/lib/useConfidenceData";

export function MyPriceComponent({ productId, storeId, priceCents }) {
  const { confidence, disputes, loading } = useConfidenceAndDisputes({
    productId,
    storeId,
  });

  return (
    <div className="flex items-center gap-2">
      <span className="font-semibold">${(priceCents / 100).toFixed(2)}</span>
      
      {loading && <Loader2 className="w-3 h-3 animate-spin" />}
      
      {confidence && (
        <ConfidenceBadge
          confidence={confidence.confidence}
          reason={confidence.message}
          size="sm"
        />
      )}
      
      {disputes && disputes.count > 0 && (
        <DisputeBadge count={disputes.count} size="sm" />
      )}
    </div>
  );
}
```

## API Endpoints Used

### GET /api/prices/confidence

**Query Parameters:**
- `productId`: Convex product ID
- `storeId`: Convex store ID

**Response:**
```json
{
  "success": true,
  "product": {
    "id": "string",
    "upc": "string",
    "name": "string"
  },
  "store": {
    "id": "string",
    "name": "string"
  },
  "price": 299,
  "confidence": 0.87,
  "reasonCounts": {
    "photoVerified": 3,
    "corroborations": 5,
    "fresh": true,
    "highRepObservers": 2
  },
  "message": "87% confident: 3 photo-verified scans, 5 corroborations",
  "observationCount": 10,
  "lastUpdated": 1703275200000
}
```

### GET /api/disputes

**Query Parameters:**
- `productId`: Convex product ID
- `storeId`: Convex store ID

**Response:**
```json
{
  "success": true,
  "count": 2,
  "disputes": [
    {
      "id": "string",
      "status": "open",
      "observedPrice": 299,
      "claimedPrice": 279,
      "discrepancy": 20
    }
  ]
}
```

## Loading States & Error Handling

All components gracefully handle loading and error states:

- **Loading**: Shows spinner while fetching
- **Error**: Logs to console, falls back to medium confidence (0.5) or no disputes
- **Missing IDs**: Silently skips badge display if productId or storeId are not provided

## Styling & Customization

### Badge Sizes

- **"sm"**: Small badges for table rows (8px height, small icon)
- **"md"**: Medium badges for detail views (12px height, regular icon)

### Color Scheme

- **Green**: High confidence (≥75%) - uses `bg-green-100 text-green-700`
- **Yellow**: Medium confidence (50-74%) - uses `bg-amber-100 text-amber-700`
- **Red**: Low confidence (<50%) - uses `bg-red-100 text-red-700`

### Tailwind Classes

All components use standard Tailwind classes and work with the existing design system. Override styling with the `className` prop:

```tsx
<ConfidenceBadge
  confidence={0.87}
  className="custom-class"
/>
```

## Performance Considerations

1. **Parallel Fetching**: `useConfidenceAndDisputes` fetches both endpoints in parallel
2. **Memoization**: Components memoize API responses in React state
3. **Cleanup**: All hooks properly cleanup on unmount
4. **Early Return**: Skips API calls if productId or storeId are missing

## Testing

To test the components:

```tsx
import { ConfidenceBadge } from "@/components/prices/ConfidenceBadge";

// High confidence
<ConfidenceBadge confidence={0.87} reason="3 photo-verified" />

// Medium confidence
<ConfidenceBadge confidence={0.65} reason="Limited data" />

// Low confidence
<ConfidenceBadge confidence={0.35} reason="Unverified" />

// With disputes
<DisputeBadge count={3} />
```

## Files Modified/Created

**Created:**
- `components/prices/ConfidenceBadge.tsx` - Badge components
- `components/prices/PriceWithConfidence.tsx` - Composite price component
- `components/prices/index.ts` - Barrel export
- `lib/useConfidenceData.ts` - React hooks
- `components/market/ConfidencePriceSample.tsx` - Market page showcase
- `CONFIDENCE_BADGES_INTEGRATION.md` - This file

**Modified:**
- `app/market/page.tsx` - Added ConfidencePriceSample component import and section

## Next Steps

1. **Test the integration**: Visit `/market` to see the ConfidencePriceSample component
2. **Add to PriceMovers**: Pass `productId` and `storeId` to `MoverRow`, then update its render to use `PriceWithConfidence`
3. **Expand integration**: Add confidence badges to other product displays (search results, basket, etc.)
4. **Monitor performance**: Use browser DevTools to ensure fetching doesn't slow down the page
5. **Gather feedback**: Collect user feedback on the confidence score presentation and adjust messaging if needed
