# Receipt Scanning Design - OpenAisle

## Overview

Receipt scanning allows users to capture multiple products and prices from a receipt image, adding them efficiently to the price database. This complements shelf label scanning by supporting bulk data entry workflows.

## Architecture: Mode-Based Scanning System

### Current System (Label Scanning)
```
Store Selection → Barcode Scan → Product Lookup → Price Scan → Confirm → Save
```

### With Receipt Scanning
```
Store Selection → [SELECT MODE]
                  ├─→ Label Mode (current barcode + price flow)
                  └─→ Receipt Mode (full receipt parsing flow)
```

## User Flow Design

### Option 1: Tab-Based Mode Switch (Recommended)
```
┌─────────────────────────────────────────┐
│  Label Scan  |  Receipt Scan  [Toggle] │  ← Clean tab UX
│                                         │
│     Receipt photo capture              │
│     ↓                                   │
│     Auto-parse items + prices          │
│     ↓                                   │
│     Line-by-line confirmation          │
│     ↓                                   │
│     Batch save                          │
└─────────────────────────────────────────┘
```

### Option 2: Quick Switch Button
```
┌─────────────────────────────────────────┐
│  [Receipt Mode] [Settings]              │  ← Top-right toggle
│     Camera view (barcode focused)       │
└─────────────────────────────────────────┘
```

## State Machine Extension

### New Phases
```typescript
type ScanPhase = 
  // Existing
  | "storeSelect" 
  | "scanningBarcode" 
  | "lookingUpProduct" 
  | "productNotFound" 
  | "scanningPrice" 
  | "confirm"
  
  // New Receipt modes
  | "receiptModeSelect"           // Choose between Label/Receipt
  | "scanningReceipt"             // Camera capturing receipt image
  | "processingReceipt"           // OCR + line parsing
  | "reviewingReceiptItems"       // User review grid
  | "confirmingReceiptItem"       // Per-item confirmation dialog
  | "completingReceipt";          // Batch save confirmation
```

### New State Fields
```typescript
interface ScanState {
  // Existing fields...
  
  // Receipt mode
  mode?: "label" | "receipt";    // Current scanning mode
  
  // Receipt-specific
  receiptImage?: string;          // Base64 or blob URL
  receiptRawText?: string;        // Full OCR output
  receiptItems?: ReceiptItem[];   // Parsed items with confidence
  reviewingItemIndex?: number;    // Which item user is reviewing
  receiptStore?: StoreInfo;       // Inferred from receipt header
  receiptDate?: Date;             // Captured from receipt
}

interface ReceiptItem {
  id: string;
  name: string;
  quantity: number;
  unitPrice?: number;
  totalPrice: number;
  barcode?: string;                // From receipt or looked up
  confidence: "high" | "medium" | "low";
  ocrRawText: string;               // What OCR extracted
  flags?: {
    mayBePromotion?: boolean;
    unknownProduct?: boolean;
    missingBarcode?: boolean;
  };
}
```

## Component Structure

### Modified Files
- `app/scan/ScanTab.tsx` - Add receipt mode state, dispatch handlers
- `lib/scanner/index.ts` - Export receipt OCR engine

### New Files
```
components/scan/
├── ReceiptModeToggle.tsx        # Label / Receipt tab selector
├── ReceiptCapture.tsx            # Camera + capture button
├── ReceiptProcessing.tsx         # Loading state during OCR
├── ReceiptItemsGrid.tsx          # Review grid UI
└── ReceiptItemDialog.tsx         # Inline item confirmation

lib/scanner/
├── receiptOCREngine.ts           # Document-specific OCR
└── receiptParsing.ts             # Extract items from raw OCR

lib/
├── receiptUtils.ts               # Parsing, validation, formatting
└── useReceiptProcessing.ts       # Hook for receipt pipeline
```

## Receipt Processing Pipeline

```
1. Image Capture
   ├─→ Take photo or select from gallery
   └─→ Store as blob/base64

2. OCR Engine (receiptOCREngine.ts)
   ├─→ Preprocess image (rotation, enhancement)
   ├─→ Run PaddleOCR or Tesseract (document mode)
   └─→ Extract raw text + bounding boxes

3. Line Parsing (receiptParsing.ts)
   ├─→ Detect item lines using layout
   ├─→ Extract: product name, qty, price
   ├─→ Group related lines (unit price, promo)
   └─→ Calculate confidence scores

4. Barcode Matching
   ├─→ For each item, lookup barcode if found
   └─→ Use product name → barcode fallback

5. User Review
   ├─→ Show grid with flagged items
   ├─→ Allow edit/skip per item
   └─→ Batch confirm

6. Save
   └─→ confirmReceiptScan mutation (batch)
```

## OCR Strategy: Document Mode

Standard price tag OCR targets a small region. **Receipt OCR must handle:**
- Full page layout parsing
- Multiple items in unknown order
- Variety of receipt formats (grocery, restaurant, e-commerce)
- Degraded quality (wrinkled, shadowed, angled photos)

### Engine Selection
- **PaddleOCR** with document layout detection
- **Tesseract.js** as fallback (simpler, slower)
- **Optional**: Google Document AI (cloud, higher cost)

### Key Parameters
```typescript
// Detect receipt layout (table mode)
const receiptConfig = {
  recText: true,                    // Return bounding boxes
  recAngle: true,                   // Detect rotated text
  box_thresh: 0.5,                  // Lower for degraded images
  unclip_ratio: 1.5,                // Larger regions (less precise but more coverage)
};
```

## Line Parsing Algorithm

### Pattern Matching
```regex
ITEM_PATTERNS = [
  /^([^$]*?)\s+x(\d+)\s+@\s*\$?([\d.]+)\s*\$?([\d.]+)$/,  // Name x qty @ unit total
  /^([^$]*?)\s+(\d+\.\d{2}|\d+\.\d{2}x\d+|\d+\/\d+)$/,     // Name + price
  /^(\d+)\s+([^$]*?)\s+\$?([\d.]+)$/,                       // Qty name price
];

PRICE_LINE_PATTERNS = [
  /^\s*(?:each|ea|per|unit)[\s:]*\$?([\d.]+)/i,            // "each: $1.99"
  /^\s*(?:subtotal|sub total)[\s:]*\$?([\d.]+)/i,
  /^\s*(?:tax)[\s:]*\$?([\d.]+)/i,
];
```

### Confidence Scoring
```typescript
// High confidence: clear format, good OCR score
// Medium: recognizable pattern, some OCR uncertainty
// Low: ambiguous, may need user confirmation

score = 
  0.3 * ocrConfidence +
  0.4 * patternMatch +
  0.2 * contextClues +
  0.1 * historicalAccuracy;
```

## UI/UX Patterns

### Mode Toggle (Top Bar)
```tsx
<div className="flex gap-2 px-4 py-2">
  <button
    className={`px-4 py-2 rounded-lg font-medium transition ${
      mode === "label" ? "bg-blue-600 text-white" : "bg-gray-200"
    }`}
    onClick={() => setMode("label")}
  >
    Label Scan
  </button>
  <button
    className={`px-4 py-2 rounded-lg font-medium transition ${
      mode === "receipt" ? "bg-blue-600 text-white" : "bg-gray-200"
    }`}
    onClick={() => setMode("receipt")}
  >
    Receipt
  </button>
</div>
```

### Receipt Capture Screen
```
┌─────────────────────────────┐
│ Receipt Photo               │
│ [Take Photo] [Gallery]      │
│                             │
│ Tips:                       │
│ • Good lighting             │
│ • Flat surface              │
│ • All items visible         │
└─────────────────────────────┘
```

### Items Review Grid
```
┌──────────────────────────────┐
│ Receipt: Whole Foods         │
│ Date: Feb 5, 2025           │
├──────────────────────────────┤
│ ✓ Milk 2% (1L)    $3.49     │ ← Tap to edit/confirm
│ ? Apples (3 lb)   $2.99     │ ← Flagged for review
│ ✓ Bread           $2.79     │
│ ⚠ Promo Item      $1.00     │ ← Warning icon
├──────────────────────────────┤
│ Subtotal: $10.27            │
│ Tax: $0.82                  │
│ Total: $11.09               │
├──────────────────────────────┤
│ [Edit] [Skip Item] [Save All]│
└──────────────────────────────┘
```

### Item Review Dialog
```
┌─────────────────────────────┐
│ Confirm Item                │
├─────────────────────────────┤
│ OCR Result: "Milk 2% 1L"    │
│                             │
│ Product: Milk 2% Lowfat     │
│ UPC: 051500002236          │
│ Unit Price: $3.49          │
│ Qty: 1                      │
│ Total: $3.49               │
├─────────────────────────────┤
│ [Edit] [Skip] [Confirm]     │
└─────────────────────────────┘
```

## Database Schema Extension

### New Mutation: confirmReceiptScan
```typescript
// convex/scans.ts
export const confirmReceiptScan = mutation({
  args: {
    ownerKey: v.string(),
    storeId: v.id("stores"),
    items: v.array(v.object({
      upc: v.string(),
      priceCents: v.number(),
      quantity: v.optional(v.number()),
      // ... same fields as shelf_tag
    })),
    receiptDate: v.optional(v.number()),
    receiptImage: v.optional(v.string()), // URL or blob key
    batchId: v.string(),                   // Group related items
  },
  // Store each item + receipt metadata
});
```

### Track Receipt Metadata
```typescript
// In scans table
matchMethod: "shelf_tag" | "receipt_ocr",
batchId: string,           // Links related items
receiptDate: number | null,
receiptImageUrl: string | null,
```

## Implementation Phases

### Phase 1: Core Receipt Mode (MVP)
- [ ] Receipt capture UI (camera + photo upload)
- [ ] Basic OCR + line parsing
- [ ] Manual item grid review
- [ ] Batch save functionality
- [ ] Basic confidence scoring

### Phase 2: Smart Recognition
- [ ] Layout-aware parsing
- [ ] Store header detection
- [ ] Promo/discount detection
- [ ] Confidence-based sorting/flagging
- [ ] Auto-barcode lookup

### Phase 3: Advanced Features
- [ ] Receipt date extraction
- [ ] Quantity inference (2x $1.99 → qty:2)
- [ ] Subtotal/tax line filtering
- [ ] Receipt image archival
- [ ] Batch history UI

## Testing Strategy

### Unit Tests
- Receipt line parsing edge cases
- Confidence calculation
- Price extraction from various formats

### Integration Tests
- End-to-end receipt → save flow
- Barcode lookup during batch processing
- Error handling (bad OCR, no items, etc.)

### User Testing
- Receipt quality tolerance (angles, lighting)
- Scanning time per receipt
- Item accuracy rates by store

## Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|-----------|
| Poor OCR quality | Items missed or garbled | High-quality image preprocessing, user preview before save |
| Layout variation | Parser fails on new formats | Flexible regex patterns, fallback to manual editing |
| User accuracy fatigue | Errors slip through on batch saves | One-click undo, per-item confirmation UI |
| Performance (batch processing) | Slow OCR locks UI | Process asynchronously, show progress |
| Storage (receipt images) | Database bloat | Compress images, optional storage, cleanup policy |

## Future Enhancements

- Receipt → basket auto-population (buy again)
- Receipt → meal planning integration
- Expense tracking (personal finance)
- Receipt sharing (group purchases)
- ML training data collection (same as shelf tags)
- Store-specific receipt format templates

