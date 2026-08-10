# Mass Update Feature - Admin Panel

## Overview
A new **Mass Update** tab has been added to the Admin Panel that allows fast, Excel-like editing of display names for Products and Stores.

## Features

### Excel-like Navigation
- **Tab**: Move to next column
- **Enter**: Move to next row (same column)
- **Arrow Up/Down**: Navigate vertically in the same column
- Auto-save on field blur (when you leave a field)

### Interface
- Toggle between Products and Stores views
- Search/filter functionality for quick access
- Pagination for large datasets (50 items per page)
- Real-time save status indicator
- Unsaved changes counter

### Data Columns

**Products View:**
- Name (read-only)
- Display Name (editable)
- Brand (read-only)
- UPC (read-only)

**Stores View:**
- Name (read-only)
- Display Name (editable)
- Chain (read-only)
- Address (read-only)

## Schema Changes

Added `displayName` field to both tables:
- `products.displayName` (optional string)
- `stores.displayName` (optional string)

This allows custom admin-curated naming that overrides the default name field.

## Technical Implementation

### New Files
1. **`/convex/massUpdate.ts`** - Backend queries and mutations
   - `getProductsForMassUpdate` - Fetch products with pagination
   - `getStoresForMassUpdate` - Fetch stores with pagination
   - `updateProductDisplayName` - Update single product
   - `updateStoreDisplayName` - Update single store
   - `batchUpdateProductDisplayNames` - Batch update (future use)
   - `batchUpdateStoreDisplayNames` - Batch update (future use)
   - `searchProductsForMassUpdate` - Search products
   - `searchStoresForMassUpdate` - Search stores

2. **`/components/admin/MassUpdateTab.tsx`** - Frontend component
   - Excel-like table with keyboard navigation
   - Auto-save on blur
   - Search and pagination
   - Pending changes tracking
   - Save status feedback

### Modified Files
1. **`/convex/schema.ts`** - Added displayName fields
2. **`/app/admin/page.tsx`** - Integrated new tab into admin panel

## Usage

1. Navigate to Admin Panel → **Mass Update**
2. Toggle between Products or Stores
3. Use search to filter items (optional)
4. Click into Display Name field to edit
5. Use Tab/Enter for fast navigation
6. Changes auto-save when you leave the field
7. Save status shows in the top-right corner

## Benefits

- **Fast editing**: Excel-like navigation speeds up bulk updates
- **No manual save button needed**: Auto-saves on blur
- **Visual feedback**: Clear indication of save status
- **Search**: Quickly find specific items
- **Pagination**: Handles large datasets efficiently
- **Type-safe**: Full TypeScript support throughout

## Future Enhancements

- Bulk import from CSV/Excel
- Undo/redo functionality  
- Cell validation and error highlighting
- Multi-select for batch operations
- Export to CSV
- Edit history/audit log
