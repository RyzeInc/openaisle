# OpenAisle Scanning System - Comprehensive Breakdown

## Recent Improvements (v2.0)

The scanning system has been significantly upgraded with the following enhancements:

### 🔊 Audio & Haptic Feedback (`lib/audioFeedback.ts`)
- **Barcode Lock**: Short, crisp beep at 880Hz (70ms) + medium haptic
- **Price Lock**: Two-note confirmation tone (C5 → E5, 150ms) + light haptic
- **Save Success**: Pleasant musical ding with harmonics (300ms) + success haptic pattern
- **Error**: Low buzz (150Hz) + error haptic pattern

### ✅ Barcode Validation (`lib/barcodeUtils.ts`)
- Full check digit validation for UPC-A, UPC-E, EAN-13, EAN-8
- Client-side normalization (pads to 13 digits for consistent DB storage)
- Format detection and validation before locking

### 📱 Camera Troubleshooting (`lib/cameraTroubleshooting.ts`)
- Device-specific guidance (iOS Safari, Android Chrome, desktop browsers)
- Error type classification (permission denied, camera in use, etc.)
- Actionable step-by-step troubleshooting displayed in UI

### 🌐 OFF API Improvements (`app/api/products/[barcode]/route.ts`)
- Parallel queries to all 4 US Open Food Facts databases:
  - openfoodfacts.org (food products)
  - openbeautyfacts.org (cosmetics/beauty)
  - openpetfoodfacts.org (pet food)
  - openproductsfacts.org (other products)
- Priority-based result selection (food > beauty > petfood > products)
- Faster lookups via Promise.allSettled

### ⌨️ Manual Entry Support
- Subtle keyboard icon button during barcode scanning
- Manual barcode entry modal with validation
- Supports users whose camera won't focus on barcode

---

## High-Level Architecture

Your scanning system is built on a **state machine** that guides users through a structured flow: store selection → barcode scanning → product lookup → price scanning → confirmation → save.

```
┌─────────────────────────────────────────────────────────────┐
│                     ScanTab Component                        │
│                  (State Machine Handler)                     │
│                                                              │
│  Manages 6 phases using React's useReducer pattern          │
│  Orchestrates camera access, OCR engines, DB lookups        │
└─────────────────────────────────────────────────────────────┘
         │                    │                    │
         ▼                    ▼                    ▼
    ┌─────────┐         ┌──────────┐         ┌─────────┐
    │  ZXing  │         │Tesseract │         │ Convex  │
    │Barcode  │         │ OCR      │         │Database │
    │Scanning │         │(Prices)  │         │& API    │
    └─────────┘         └──────────┘         └─────────┘
         │                    │                    │
    Detects UPC          Reads Price Text      Handles
    from camera          from video stream    Persistence
```

---

## User Flow: Step-by-Step

### **Phase 1: Store Selection** (`storeSelect`)

**What Happens:**
- User lands on the Scan tab and sees `StoreSelectScreen` component
- Displays all available stores fetched from Convex DB
- User selects their current store

**Code Flow:**
```
handleSelectStore(storeId)
  └─> setCurrent(storeId)          // Remember in localStorage
  └─> dispatch({ SELECT_STORE })   // Transition to scanningBarcode
  └─> ensureBarcodeScannerRunning() // Initialize camera
```

**Key Code:**
```typescript
const handleSelectStore = (storeId: string) => {
  setSelectedStoreId(storeId);
  setCurrent(storeId);  // useLocalStoreIds hook saves preference
  dispatch({ type: "SELECT_STORE" });
  void ensureBarcodeScannerRunning(false);
};
```

**Why This Step:**
- Different stores have different prices for the same product
- Needed context for accurate data collection

---

### **Phase 2: Barcode Scanning** (`scanningBarcode`)

**What Happens:**
- Camera activates with ZXing barcode detection engine
- User points camera at product barcode
- Real-time barcode detection shows visual feedback (ping + bounding box)
- Second identical scan locks the barcode and plays beep

**Technical Details:**

#### **ZXing Engine Setup** (`lib/scanner/zxingEngine.ts`)
```typescript
// Supports multiple formats
- UPC-A, UPC-E
- EAN-13, EAN-8
- CODE-128

// Optimized constraints
video: {
  facingMode: "environment",     // Rear camera
  width: 1280,
  height: 720,
  frameRate: 30 (ideal), 60 (max)
}

// Fast detection
delayBetweenScanAttempts: 0
delayBetweenScanSuccess: 0
```

#### **Stabilization Logic**
```typescript
const handleBarcodeResult = useCallback((result: ScanResult) => {
  // 1. Display value live on screen
  setLiveBarcode(value);
  
  // 2. Show visual feedback
  setBarcodePing(true);
  setTimeout(() => setBarcodePing(false), 150); // 150ms flash
  
  // 3. Stabilization: require second identical read
  if (lastBarcodeValueRef.current === value) {
    // Same barcode detected twice → LOCK IT
    playBeep();  // Audio feedback
    dispatch({ type: "BARCODE_LOCKED", value });
  } else {
    // First read: store and wait
    lastBarcodeValueRef.current = value;
    lastBarcodeSeenAtRef.current = Date.now();
  }
}, []);
```

**Why Stabilization:**
- Prevents accidental locks from scan glitches
- Requires deliberate user intent (hold camera steady)
- Two-read requirement = high confidence

**Other Features:**
- **Torch Control**: If device supports it, flashlight button available
- **Bounding Box**: Visual rectangle shows where barcode was detected
- **Result Points**: ZXing returns corner points used to draw the box

---

### **Phase 3: Product Lookup** (`lookingUpProduct`)

**What Happens:**
1. Barcode is sent to `useProductLookup` hook
2. System checks YOUR database first (db-first strategy)
3. If not found locally, fetches from Open Food Facts API
4. Product data is cached in your DB for next time
5. Returns product info or "not found" for manual entry

**The Hook: `useProductLookup.ts`**

#### **Step 1: Check Local Database**
```typescript
const dbResult = await convex.query(api.products.lookupByUpc, { 
  upc: barcode 
});

if (dbResult.found && dbResult.product) {
  // ✅ Found locally - use immediately
  return {
    status: "found",
    product: {...dbResult.product},
    source: "database"  // Track source
  };
}
```

**Why Check DB First:**
- Your cached data is faster (no API call)
- You can override/correct bad OFF data
- Builds a local product corpus over time

#### **Step 2: If Not Found, Fetch from OFF**
```typescript
// Call server-side proxy to avoid CORS
const offResponse = await fetch(`/api/products/${barcode}`);
const offData = await offResponse.json();

if (!offData.found || !offData.product) {
  // Not in OFF either
  return {
    status: "not_found",
    requiresManualEntry: true  // User must enter manually
  };
}
```

**OFF API Endpoint (Proxy):**
- Route: `/api/products/[barcode]`
- Proxies to: Open Food Facts v2 Search API
- Filters: `countries_tags=en:united-states` (US only)
- Returns: Product name, brand, images, nutrition, categories

#### **Step 3: Cache in Your DB**
```typescript
const cacheResult = await upsertFromOFF({
  upc: offProduct.upc,
  name: offProduct.name,
  brand: offProduct.brand,
  sizeText: offProduct.sizeText,
  productType: offProduct.productType,  // food|beauty|petfood|products|other
  categories: offProduct.categories,     // EN-only: ["en:beverages"]
  imageUrl: offProduct.imageUrls.front,
  nutrition: offProduct.nutrition,
  // ... all product metadata
});

return {
  status: "found",
  product: {...},
  source: "openfoodfacts"
};
```

**Data Stored:**
- Product identifiers (UPC, name, brand)
- Images (front label, small thumb, ingredients, nutrition panels)
- Metadata (categories, nutrition, allergens, traces)
- OFF metadata (lastModifiedT, completeness score)
- Source tracking (openfoodfacts, manual, seed)

#### **State Transitions**
```typescript
if (result.status === "found") {
  dispatch({ type: "PRODUCT_FOUND", product });
  // → Transition to scanningPrice
} else {
  dispatch({ type: "PRODUCT_NOT_FOUND" });
  // → Transition to productNotFound (show manual entry)
}
```

**Product Not Found - Manual Entry:**
If OFF has no data, user sees `ManualProductEntry` component:
- User enters product name, brand, size
- Creates a "pending" product (awaiting moderation)
- Proceeds to price scanning anyway

---

### **Phase 4: Price Scanning** (`scanningPrice`)

**What Happens:**
- Tesseract OCR engine scans the video feed
- Extracts price text from shelf tag region-of-interest (ROI)
- Parses `$3.49` → `349 cents`
- Infers price basis (each, pound, unit, etc.)
- Stabilizes with 200ms delay for consistency

**Tesseract Engine Setup** (`lib/scanner/tesseractEngine.ts`)

#### **Region of Interest (ROI) Matching**
The OCR looks at a fixed box on screen that matches your UI viewfinder:
```typescript
// Display dimensions (on-screen viewfinder)
const roiDisplayW = Math.min(dw * 0.75, 320);  // 75% of width, max 320px
const roiDisplayH = 128;  // Fixed height
const roiDisplayX = (dw - roiDisplayW) / 2;  // Centered
const roiDisplayY = (dh - roiDisplayH) / 2;

// Map to video coordinates (because video is `object-cover`)
// Handles aspect ratio differences between display and camera resolution
srcX = (roiDisplayX - offsetX) / scale;
srcY = (roiDisplayY - offsetY) / scale;
srcW = roiDisplayW / scale;
srcH = roiDisplayH / scale;

// Clamp to video bounds (prevent out-of-bounds reads)
canvas.width = Math.max(1, Math.floor(srcW));
canvas.height = Math.max(1, Math.floor(srcH));

// Draw from video to canvas
ctx.drawImage(videoElement, srcX, srcY, srcW, srcH, 0, 0, canvas.width, canvas.height);
```

#### **OCR Recognition Loop**
```typescript
// Scan every 500ms
this.intervalId = window.setInterval(scanFrame, 500);

async scanFrame() {
  // Skip if already processing
  if (this.inFlight) return;
  
  this.inFlight = true;
  
  const result = await tesseract.recognize(canvas, "eng");
  const text = result.data.text ?? "";
  
  // Match $3.49 / 3.49 / 3,49
  const match = text.match(/\$?\s*(\d+)[\.,](\d{2})/);
  
  if (match) {
    const value = `${match[1]}.${match[2]}`;
    
    // Emit result
    this.resultHandlers.forEach(h => h({
      kind: "price",
      value,
      confidence: result.data.confidence,
      timestamp: Date.now()
    }));
  }
  
  this.inFlight = false;
}
```

#### **Price Parsing & Stabilization**
```typescript
const handlePriceResult = useCallback((result: ScanResult) => {
  const now = Date.now();
  const rawText = result.value;  // "3.49"
  
  // Parse to cents
  const priceCents = parsePriceToCents(rawText);  // 349
  if (priceCents === null) return;
  
  // Stabilization: require consistent reads for 200ms
  if (lastPriceValueRef.current === rawText) {
    const firstSeen = lastPriceSeenAtRef.current ?? now;
    if (now - firstSeen >= PRICE_STABILITY_MS) {
      // Locked! Infer price basis
      const inferred = inferPriceBasis(rawText, priceCents);
      
      dispatch({ 
        type: "PRICE_LOCKED", 
        rawText,
        inferred
      });
    }
  } else {
    // First read: store and wait
    lastPriceValueRef.current = rawText;
    lastPriceSeenAtRef.current = now;
  }
}, []);
```

**What is `inferPriceBasis`?**
Located in `lib/priceBasisInference.ts`, it:
1. Detects if price is per-pound (`$/lb`), per-unit, per-ounce, etc.
2. Extracts size info if visible (`size: 12 oz`)
3. Detects promotions (`Buy 2 for $5`)
4. Calculates effective unit price
5. Returns structured data:
```typescript
interface InferredPriceData {
  displayPriceCents: 349,      // What user paid
  priceBasis: "each" | "pound" | "unit",
  unitPriceCents?: 50,         // Per oz, per lb, etc.
  unitBasis?: "pound" | "ounce",
  sizeMin?: 12,
  sizeMax?: 12,
  sizeUnit?: "oz",
  promotionText?: "Buy 2 for $5",
  promotionEffectiveCents?: 250,
  confidence: "high" | "medium" | "low"
}
```

**Stabilization Time:**
```typescript
const PRICE_STABILITY_MS = 200;
```
- Requires same price read for 200ms before locking
- Prevents false locks from OCR flicker
- User must hold camera still for ~1 second total

---

### **Phase 5: Confirmation** (`confirm`)

**What Happens:**
- User reviews the locked product + price
- Can edit price manually if OCR failed
- Can select store brand (Publix brand, Great Value, etc.)
- Can add to basket or just save price

**UpdatePriceSheet Component:**
Shows:
- Product image and name
- Detected/edited price
- Price basis (each, per pound, etc.)
- Unit price if available
- Size information
- Promotion details (if detected)

**Edit Capabilities:**
- User can manually override price
- Change price basis
- Adjust unit price

---

### **Phase 6: Save** (`handleSavePrice` or `handleSaveAndAddToBasket`)

**What Gets Saved:**

```typescript
await confirmShelfScan({
  ownerKey: "anon" | userId,
  upc: state.barcode,                    // "012345678905"
  storeId: selectedStoreId,              // Which store
  priceCents: priceData.priceCents,      // 349
  priceBasis: priceData.priceBasis,      // "each"
  unitPriceCents: priceData.unitPriceCents,
  unitBasis: priceData.unitBasis,        // "pound"
  sizeMin: priceData.sizeMin,
  sizeMax: priceData.sizeMax,
  sizeUnit: priceData.sizeUnit,
  promotionText: priceData.promotionText,
  promotionEffectiveCents: priceData.promotionEffectiveCents,
  matchConfidence: "high" | "medium" | "low",
  matchMethod: "shelf_tag",              // How we detected it
  isStoreBrand: boolean,
  addToBasket: boolean                   // Add to user's basket?
});
```

**Convex Mutation:** `api.scans.confirmShelfScan`
- Creates a new scan record
- Links to product ID
- Links to store ID
- Timestamps and metadata
- If `addToBasket=true`, adds item to user's basket with this price

**Then:**
- Success toast: "Price saved! Thanks for keeping prices fresh 🙏"
- Reset state machine → back to `scanningBarcode` phase
- Ready for next product

---

## State Machine Diagram

```
                    ┌─────────────────────┐
                    │   storeSelect       │
                    │ (Choose which store)│
                    └──────────┬──────────┘
                               │ SELECT_STORE
                               ▼
                    ┌─────────────────────┐
                    │ scanningBarcode     │
                    │ (ZXing detection)   │
                    └──────────┬──────────┘
                               │ BARCODE_LOCKED
                               ▼
                    ┌─────────────────────┐
                    │ lookingUpProduct    │
                    │ (API/DB lookup)     │
                    └──────┬─────────┬────┘
                PRODUCT_FOUND│       │PRODUCT_NOT_FOUND
                           │       │
                           ▼       ▼
            ┌──────────────────┐  ┌────────────────┐
            │ scanningPrice    │  │ productNotFound│
            │ (Tesseract OCR)  │  │(Manual entry)  │
            └──────────┬───────┘  └────────┬───────┘
                       │                   │
                       │ MANUAL_PRODUCT_SUBMITTED
                       ├───────────────────┘
                       │ PRICE_LOCKED
                       ▼
            ┌──────────────────┐
            │  confirm         │
            │ (Review & save)  │
            └──────────┬───────┘
                       │ (save or back)
                       │
        ┌──────────────┼──────────────┐
        │ (save)       │ (back)       │
        ▼              ▼              ▼
    [SUCCESS]    [back to price]  [back to barcode]
       │
    RESET
       ▼
    scanningBarcode (ready for next)
```

---

## Engine Architecture

### **ScannerEngine Interface** (`lib/scanner/types.ts`)

All engines implement this minimal interface:

```typescript
interface ScannerEngine {
  start(options: ScannerStartOptions): Promise<void>;
  stop(): void;
  onResult(handler: (result: ScanResult) => void): void;
  offResult(handler: (result: ScanResult) => void): void;
}
```

### **Available Engines**

1. **ZXingBarcodeEngine** (Production)
   - Barcode detection via ZXing library
   - Supports UPC-A/E, EAN, CODE-128
   - Returns bounding box result points

2. **TesseractPriceEngine** (Production)
   - OCR via Tesseract.js
   - Runs every 500ms on ROI
   - Regex matches price patterns

3. **ScanditPlaceholderEngine** (Future)
   - Placeholder for premium barcode scanning
   - Can replace ZXing for better performance

### **Engine Selection** (`lib/scanner/index.ts`)

```typescript
export function createScannerEngine(engineName: EngineName): ScannerEngine {
  switch (engineName) {
    case "zxing": return new ZXingBarcodeEngine();
    case "tesseract": return new TesseractPriceEngine();
    case "scandit-placeholder": return new ScanditPlaceholderEngine();
  }
}
```

**Usage:**
```typescript
const barcodeEngine = createScannerEngine("zxing");
const priceEngine = createScannerEngine("tesseract");
```

---

## Data Flow: Complete Journey

```
USER SCANS BARCODE
         ↓
    [ZXing Engine]
      reads from camera
         ↓
    Barcode value → ScanResult
         ↓
    handleBarcodeResult()
      dispatches BARCODE_LOCKED
         ↓
    lookupProduct(barcode)
         ├─→ Check: convex.query(api.products.lookupByUpc)
         │         Found? → Return from DB ✓
         │
         ├─→ Not found? Fetch: fetch(`/api/products/{barcode}`)
         │         ↓
         │     [Open Food Facts API]
         │         ↓
         │     Found in OFF? → Cache in DB via upsertFromOFF()
         │
         └─→ Return LookedUpProduct or not_found
         ↓
    dispatch(PRODUCT_FOUND) or dispatch(PRODUCT_NOT_FOUND)
         ↓
    Transition to scanningPrice (or productNotFound)
         ↓
    USER POINTS AT SHELF TAG
         ↓
    [Tesseract Engine]
      crops ROI, runs OCR every 500ms
         ↓
    Price text → ScanResult
         ↓
    handlePriceResult()
      Stabilize for 200ms
      inferPriceBasis()
      dispatch(PRICE_LOCKED)
         ↓
    Transition to confirm
         ↓
    USER REVIEWS & EDITS (optional)
         ↓
    USER TAPS "SAVE"
         ↓
    validateScanData() → confirm everything filled
         ↓
    await confirmShelfScan({...})
         ↓
    [Convex API]
      Create Scan record
      Create/link Product
      Add to Basket? (if requested)
         ↓
    Success toast
    Reset state → back to scanningBarcode
```

---

## Key Design Decisions

### **1. DB-First Product Lookup**
- Check your DB before hitting OFF API
- Reason: Local data is faster, you can override bad data

### **2. Stabilization via Duplicate Reads**
- Barcode: require 2 identical scans
- Price: require same reading for 200ms
- Reason: High confidence without user confirmation UI

### **3. State Machine (useReducer)**
```typescript
type ScanPhase = "storeSelect" | "scanningBarcode" | "lookingUpProduct" 
  | "productNotFound" | "scanningPrice" | "confirm";

type ScanEvent = 
  | { type: "SELECT_STORE" }
  | { type: "BARCODE_LOCKED"; value: string }
  | { type: "PRODUCT_LOOKUP_START" }
  | { type: "PRODUCT_FOUND"; product: LookedUpProduct }
  | // ... etc
```
- Reason: Explicit phase transitions prevent invalid states

### **4. Engine Abstraction**
- All engines implement same interface
- Can swap ZXing for Scandit without changing React code
- Each engine handles its own lifecycle

### **5. ROI-Based OCR**
- Tesseract only scans center box (320px wide, 128px tall)
- Reason: Faster OCR, fewer false positives

### **6. Manual Entry Fallback**
- If product not in OFF, user can enter manually
- Creates "pending" product (awaiting moderation)
- Reason: Don't block workflow for missing products

---

## File Structure

```
app/scan/
  ├── page.tsx              # Route wrapper
  └── ScanTab.tsx           # Main component (972 lines)
                            # State machine, phase management
                            # Camera initialization
                            # Result handlers
                            # Save logic

lib/
  ├── scanner/
  │   ├── index.ts          # Engine factory
  │   ├── types.ts          # ScannerEngine interface
  │   ├── zxingEngine.ts    # Barcode detection
  │   ├── tesseractEngine.ts# Price OCR
  │   └── scanditEngine.ts  # Placeholder
  │
  ├── useProductLookup.ts   # Product lookup hook
  │                         # DB-first strategy
  │
  ├── priceBasisInference.ts# Price parsing & basis detection
  │
  └── openFoodFacts.ts      # OFF API client (helper)

components/scan/
  ├── UpdatePriceSheet.tsx  # Confirmation UI
  ├── StoreSelectScreen.tsx # Store selection
  └── ManualProductEntry.tsx# Fallback product entry

convex/
  ├── products.ts           # upsertFromOFF mutation
  ├── scans.ts              # confirmShelfScan mutation
  └── schema.ts             # Database schema
```

---

## High-Performance Scanning (Turbo Mode)

### **Overview**

OpenAisle now includes industry-standard high-performance scanning engines inspired by Scandit's approach. The turbo engines achieve **4+ successful scans per second (240+/min)** through:

1. **Pipelined Frame Processing** - Multiple frames processed simultaneously
2. **ROI Tracking** - Focus decode on likely barcode/price zones
3. **Native Resolution** - Use full camera resolution (up to 4K)
4. **Speculative Decoding** - Start decode before full stabilization
5. **Worker Pools** - Parallel decode workers (OCR)

### **Engine Comparison**

| Engine | Speed | Resolution | Use Case |
|--------|-------|------------|----------|
| `zxing` | ~1-2/sec | 1280×720 | Basic scanning |
| `zxing-turbo` | **4+/sec** | Up to 4K | Production scanning |
| `tesseract` | ~2/sec | 1280×720 | Basic OCR |
| `tesseract-turbo` | **4+/sec** | Up to 4K | Production OCR |

### **Architecture: Frame Pipeline**

The turbo engines use a shared `FramePipeline` that implements Scandit-style continuous capture:

```typescript
// lib/scanner/framePipeline.ts

class FramePipeline {
  // Uses requestVideoFrameCallback when available (Chrome 83+)
  // Falls back to requestAnimationFrame with timing compensation
  
  // Key features:
  // - Frame-accurate timing synced to video decode
  // - Pipeline depth control (N frames in-flight)
  // - ROI tracking to narrow capture region
  // - Multi-frame fusion for motion blur
}
```

**How it achieves ~480/min potential:**

```
Frame 1: [Capture] → [Decode] → [Validate] → Result
Frame 2:            [Capture] → [Decode] → [Validate] → Result
Frame 3:                       [Capture] → [Decode] → ...
                    ↑ Overlapping pipeline ↑
```

### **ROI (Region of Interest) Tracking**

Once a barcode/price is detected, the system tracks its location and narrows subsequent decodes to that region:

```typescript
// After successful decode:
this.pipeline?.updateROI(boundingBox, detectedValue);

// Next frame capture focuses on tracked region:
if (roi) {
  srcX = Math.floor(roi.x * videoWidth);
  srcY = Math.floor(roi.y * videoHeight);
  srcW = Math.floor(roi.width * videoWidth);
  srcH = Math.floor(roi.height * videoHeight);
}
```

Benefits:
- **Faster decode** - Smaller image to process
- **Better accuracy** - Known barcode location
- **Graceful degradation** - Resets to full-frame after timeout

### **Worker Pool (OCR)**

The `TesseractTurboPriceEngine` uses pre-initialized workers for parallel OCR:

```typescript
// Initialize pool on first scan (workers stay warm):
for (let i = 0; i < poolSize; i++) {
  const worker = await tesseract.createWorker("eng");
  await worker.setParameters({
    tessedit_char_whitelist: "0123456789$.,¢ ABC...",
    tessedit_pageseg_mode: "6", // Uniform text block
  });
  workerPool.push(worker);
}

// Each frame grabs an available worker:
const worker = workerPool.find(w => !w.busy);
if (worker) {
  worker.busy = true;
  const result = await worker.recognize(frame);
  worker.busy = false;
}
```

### **Camera Constraints**

Turbo engines request maximum device resolution:

```typescript
// lib/scanner/framePipeline.ts
export function getHighPerformanceConstraints(preferNative: boolean) {
  if (preferNative) {
    return {
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 4096 },   // Up to 4K
        height: { ideal: 2160 },
        frameRate: { ideal: 60, min: 30 },
        focusMode: { ideal: "continuous" },
        exposureMode: { ideal: "continuous" },
      },
    };
  }
  // Fallback: 1080p @ 60fps
}
```

### **Performance Metrics**

The turbo engines expose real-time metrics:

```typescript
const metrics = engine.getMetrics();
// {
//   fps: 30,                    // Frames being processed
//   decodesPerSecond: 4.2,      // Successful decodes
//   avgDecodeLatencyMs: 45,     // Average decode time
//   pipelineDepth: 2,           // Frames in-flight
//   resolution: { width: 1920, height: 1080 }
// }
```

### **Usage**

```typescript
import { createScannerEngine, createTurboEngine } from "@/lib/scanner";

// Option 1: Explicit turbo engine
const barcodeEngine = createScannerEngine("zxing-turbo");
const priceEngine = createScannerEngine("tesseract-turbo");

// Option 2: Helper function
const barcodeEngine = createTurboEngine("barcode");
const priceEngine = createTurboEngine("price");

// Start with high-performance options
await engine.start({
  videoElement,
  kind: "barcode",
  highPerformance: {
    targetScansPerSecond: 4,
    enableROITracking: true,
    pipelineDepth: 3,
    preferNativeResolution: true,
  },
});
```

### **Trade-offs & Considerations**

| Feature | Benefit | Cost |
|---------|---------|------|
| Native resolution | Better decode accuracy | More memory/CPU |
| Pipeline depth 3 | Higher throughput | Memory for in-flight frames |
| ROI tracking | Faster focused decodes | May miss moved barcodes |
| Worker pool | Parallel OCR | Initial load time (~2s) |

**When to use standard vs turbo:**
- **Standard**: Battery-conscious mobile, older devices, single scans
- **Turbo**: High-volume scanning, warehouse/retail, power users

---

## Performance Considerations

### **ZXing Barcode Scanning**
- Runs continuously in video loop
- `delayBetweenScanAttempts: 0` = maximum speed
- Stabilization (2 reads) prevents constant state changes

### **Tesseract OCR**
- Only runs when in `scanningPrice` phase
- Scans every 500ms (not every frame)
- ROI extraction is fast (canvas operation)
- `inFlight` flag prevents overlapping OCR calls

### **Camera Lifecycle**
```typescript
// Start when phase → scanningPrice
engine.start({ videoElement, kind: "price" })

// Stop when phase leaves scanningPrice
engine.stop()

// Cleanup on unmount or tab switch
useEffect(() => {
  return () => {
    barcodeEngine?.stop();
    priceEngine?.stop();
  };
}, []);
```

### **Memory Management**
- Engines cleaned up immediately when not needed
- MediaStream tracks stopped explicitly
- Canvas references released

---

## Error Handling

### **Camera Errors**
```typescript
try {
  await barcodeEngine.start({...});
} catch (err) {
  setCameraError(err.message);
  // Show error toast to user
}
```

### **API Errors**
```typescript
const offResponse = await fetch(`/api/products/${barcode}`);
if (!offResponse.ok) {
  // Return not_found state, prompt for manual entry
}
```

### **Save Errors**
```typescript
try {
  await confirmShelfScan({...});
} catch (err) {
  addToast({ type: "error", message: err.message });
  // Don't reset state - let user retry
}
```

---

## Summary

Your scanning system is a well-orchestrated flow that:

1. **Guides** users through structured phases (store → barcode → product → price → confirm)
2. **Verifies** data with intelligent stabilization (duplicate reads, time windows)
3. **Enriches** products using a local-first DB strategy + OFF API fallback
4. **Abstracts** camera engines so implementations can swap without breaking React
5. **Handles** failures gracefully (manual entry, retries, error toasts)

The whole system is built on a **state machine** that ensures valid transitions and prevents impossible states. Each engine is independent, and the React layer only depends on the `ScannerEngine` interface, making it extensible.
