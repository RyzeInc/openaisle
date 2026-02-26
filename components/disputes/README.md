# DisputeWarning Component

A warning badge/alert that displays dispute/report information for products or prices.

## Usage

```tsx
import { DisputeWarning } from "@/components/disputes";

// Badge variant (default)
<DisputeWarning count={3} productId="prod123" storeId="store456" />

// Alert variant
<DisputeWarning 
  count={3} 
  productId="prod123" 
  storeId="store456"
  variant="alert"
  onClick={() => openDisputeModal()} 
/>

// No render if count is 0
<DisputeWarning count={0} productId="prod123" storeId="store456" />
// Returns null
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `count` | `number` | **required** | Number of dispute reports |
| `productId` | `string` | **required** | Product ID (for future linking) |
| `storeId` | `string` | **required** | Store ID (for future linking) |
| `className` | `string` | `undefined` | Additional CSS classes |
| `onClick` | `() => void` | `undefined` | Click handler (e.g., open dispute modal) |
| `variant` | `"badge" \| "alert"` | `"badge"` | Display variant |

## Variants

### Badge (Default)
Compact inline badge with:
- Red background (#FEE2E2)
- White icon + count
- Warning icon (⚠️)
- Hover effect for interactivity
- Accessible title/aria-label

```tsx
<DisputeWarning count={3} productId="..." storeId="..." />
// Output: "⚠️ Disputed (3)"
```

### Alert
Prominent alert box with:
- Red border and background
- Alert icon + detail text
- "View disputes" link
- Better for showing context

```tsx
<DisputeWarning 
  count={3} 
  productId="..." 
  storeId="..." 
  variant="alert"
  onClick={() => viewDisputes()}
/>
```

## Display

- **If count = 0**: Returns `null` (nothing rendered)
- **If count = 1**: Shows "Disputed (1 report)"
- **If count > 1**: Shows "Disputed (N reports)"

## Accessibility

- Proper ARIA labels and roles
- Accessible button/click handling
- Title attributes for tooltips
- Clear distinction between interactive/static

## Integration Points

### Product Card
```tsx
<div className="product-card">
  <DisputeWarning count={disputes} productId={id} storeId={store} />
  {/* Product details */}
</div>
```

### Price Row
```tsx
<div className="price-row">
  <span>{price}</span>
  <DisputeWarning 
    count={disputes} 
    productId={id} 
    storeId={store}
    onClick={() => showDisputeModal(id)}
  />
</div>
```

### Admin Panel
```tsx
<DisputeWarning 
  count={totalDisputes} 
  productId={id} 
  storeId={store}
  variant="alert"
  onClick={() => navigateToDisputes(id)}
/>
```

## Future Enhancement

This component is prepared for future features:
- Click → Open dispute detail modal/page
- Link product/store ID to dispute list
- Show dispute history/evidence
- Allow users to view/respond to disputes

Currently, `productId` and `storeId` are stored as props but not used for navigation. Implement `onClick` handler to control behavior.

## Styling Notes

- Uses Tailwind CSS classes
- Red color scheme (rose/red palette)
- No external dependencies beyond lucide-react
- Fully responsive
- Light/dark mode compatible via CSS variables

## Counts

The `count` prop typically represents:
- Number of dispute reports
- Number of "incorrect price" reports
- Number of community flags

Updates should come from the product/price API or real-time event system.
