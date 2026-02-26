# PriceMovers Confidence Badge Integration

## Overview

This document shows step-by-step how to add confidence badges to the PriceMovers component.

## Current Structure

The PriceMovers component displays price changes with MoverRow, which receives:
```typescript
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
```

## Step 1: Add Product and Store IDs to Props

Update `MoverRowProps` to include product and store identifiers:

```typescript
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
  // NEW: Add these for confidence fetching
  productId?: string;
  storeId?: string;
}
```

## Step 2: Update MoverRow Component

Update the MoverRow function signature and add the import:

```typescript
// At the top of PriceMovers.tsx
import { PriceWithConfidence } from "@/components/prices/PriceWithConfidence";

// Then in MoverRow component:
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
  productId,    // NEW
  storeId,      // NEW
}: MoverRowProps) {
  // ... existing code ...
```

## Step 3: Update Price Display Cell

Replace the "New Price" cell with PriceWithConfidence:

**Before:**
```tsx
{/* New Price */}
<td className="py-3 px-4 text-right">
  <span className="text-sm font-semibold text-zinc-900 tabular-nums">
    ${(newCents / 100).toFixed(2)}
  </span>
</td>
```

**After:**
```tsx
{/* New Price with Confidence Badge */}
<td className="py-3 px-4 text-right">
  <PriceWithConfidence
    priceCents={newCents}
    productId={productId}
    storeId={storeId}
    showBadges={!!(productId && storeId)}
    badgeSize="sm"
    className="justify-end"
  />
</td>
```

## Step 4: Pass IDs When Rendering MoverRow

Update the places where MoverRow is rendered to pass the new props.

In the PriceMovers component, find where movers are fetched and passed to MoverRow. You'll need to ensure the data includes productId and storeId:

```tsx
// In PriceMovers function:
const movers = useQuery(api.market.getPriceMovers, { window: "7d" });

// When mapping over movers:
movers.gainers.slice(0, 5).map((m) => (
  <MoverRow 
    key={`${m.productId}-${m.storeId}-${m.detectedAt}`} 
    {...m}
    // Ensure these are passed:
    productId={m.productId}
    storeId={m.storeId}
  />
))

movers.losers.slice(0, 5).map((m) => (
  <MoverRow 
    key={`${m.productId}-${m.storeId}-${m.detectedAt}`} 
    {...m}
    // Ensure these are passed:
    productId={m.productId}
    storeId={m.storeId}
  />
))
```

## Complete Updated MoverRow

Here's the complete MoverRow component with confidence badges integrated:

```tsx
"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { TrendingUp, TrendingDown, Clock, Package } from "lucide-react";
import { cn } from "@/lib/utils";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { PriceWithConfidence } from "@/components/prices/PriceWithConfidence";

function RowSparkline({ direction }: { direction: "up" | "down" | "flat" }) {
  const isUp = direction === "up";
  const color = isUp ? "#10b981" : "#ef4444";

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
  productId?: string;      // NEW
  storeId?: string;        // NEW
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
  productId,               // NEW
  storeId,                 // NEW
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

      {/* New Price with Confidence Badge - UPDATED */}
      <td className="py-3 px-4 text-right">
        <PriceWithConfidence
          priceCents={newCents}
          productId={productId}
          storeId={storeId}
          showBadges={!!(productId && storeId)}
          badgeSize="sm"
          className="justify-end"
        />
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
```

## Expected Visual Result

When integrated, the PriceMovers table will display like this:

```
Product          Store        Was     Now           Δ$    Δ%     Trend  When
─────────────────────────────────────────────────────────────────────────
Milk             Publix       $3.49   $3.69 🟢87%   +0.20 +5.7%  ↗      5m ago
Bread            Target       $2.99   $3.19 🟡65%   +0.20 +6.7%  ↗      12m ago
Eggs (Dozen)     Walmart      $2.99   $3.49 🟡60%   +0.50 +16.7% ↗      2h ago
```

## Testing the Integration

To verify the integration works:

1. **Check API calls**: Open DevTools Network tab and look for:
   - `/api/prices/confidence?productId=...&storeId=...`
   - `/api/disputes?productId=...&storeId=...`

2. **Verify badge display**: Hover over badges to see tooltips with confidence reasons

3. **Check loading states**: Badges should show spinners briefly while fetching

4. **Verify error handling**: If an API fails, badges should still display (with fallback confidence)

## Performance Notes

- Each row fetches confidence and disputes in parallel (2 API calls per row)
- With 5 gainers + 5 losers = 20 API calls total
- Consider pagination or lazy-loading if needed in the future
- Badges are cached in component state; no duplicate requests for the same product-store pair in a single page load

## Rollback Instructions

If you need to revert, simply:
1. Remove the `PriceWithConfidence` import
2. Replace the "New Price" cell back to the original:
```tsx
<td className="py-3 px-4 text-right">
  <span className="text-sm font-semibold text-zinc-900 tabular-nums">
    ${(newCents / 100).toFixed(2)}
  </span>
</td>
```
3. Remove `productId` and `storeId` from `MoverRowProps`
4. Remove the props from the MoverRow calls
