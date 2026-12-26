// lib/receipt/types.ts

/**
 * Receipt scanning and parsing types
 * Designed for LLM-based parsing with confidence scoring and ML training
 */

// Raw line item extracted from OCR
export interface ReceiptLineRaw {
  lineNumber: number;
  text: string;
  boundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  ocrConfidence: number;
}

// Parsed receipt item with product matching
export interface ReceiptItem {
  id: string;
  lineNumber: number;
  
  // OCR extraction
  rawText: string;
  ocrConfidence: number;
  
  // Parsed values
  productName: string;
  quantity: number;
  unitPrice: number | null;  // Price per unit if available
  totalPrice: number;        // Total for line item
  /** Brand, spelled out: "PFD" is "Pacific Foods". */
  brand?: string | null;
  /** Package size printed on the line: "12 OZ". */
  sizeText?: string | null;
  /** The store's number for the item, or a produce code. */
  itemCode?: string | null;
  /** The heading the line was printed under: "GROCERY". */
  department?: string | null;
  /** The letters beside the price that say how it's taxed: "T F". */
  taxCode?: string | null;
  /** Set when the item was weighed, so `quantity` is a weight. */
  unit?: "lb" | "kg" | "oz" | null;
  /** What the line would have cost without the discount, when one was printed. */
  regularPrice?: number | null;
  /** The discount as printed, e.g. "Savings with Prime". */
  discountLabel?: string | null;
  
  // Product matching (from OFF database via LLM)
  matchedProduct: MatchedProduct | null;
  matchConfidence: ConfidenceLevel;
  matchMethod: MatchMethod;
  /** Phrase to search the product database with, from the reader. */
  searchQuery?: string;
  /** Possible products, when none was certain enough to link. */
  suggestions?: ProductSearchResult[];
  /** The database couldn't be reached, which isn't the same as "no match". */
  searchFailed?: boolean;
  
  // Flags for review
  flags: ReceiptItemFlags;
  
  // User corrections (for ML training)
  userCorrected: boolean;
  correctedData?: CorrectedItemData;
  
  // UI state
  skipped?: boolean;  // User skipped this item during review
  /** The shopper scanned the package, so the product is certain. */
  scannedBarcode?: boolean;
  /** The shopper typed the product's name themselves. */
  nameCorrected?: boolean;
  /** The shopper's photo of the package. It has a `storageId` once it's uploaded. */
  photo?: { url: string; storageId?: string };
  /** What that photo says the product is. */
  packageRead?: { name?: string; brand?: string; sizeText?: string };
  /** The product we had linked before the shopper chose another. */
  replacedUpc?: string;
  /** The match that got a second look. See matchReview.ts. */
  checkedKey?: string;
  /** What the second look found odd about the match. */
  checkNote?: string;
}

export interface MatchedProduct {
  upc: string;
  offId?: string;           // Open Food Facts product ID
  name: string;
  brand?: string;
  sizeText?: string;
  imageUrl?: string;
  categories?: string[];
  /** Set when no database lists the barcode: the name is the reader's guess, or another shopper's. */
  nameFrom?: "reader" | "shopper";
}

export type ConfidenceLevel = "high" | "medium" | "low";

export type MatchMethod = 
  | "llm_semantic"          // LLM matched by product description
  | "upc_receipt"           // UPC found on receipt line
  | "exact_name"            // Exact product name match in DB
  | "fuzzy_name"            // Fuzzy name matching
  | "historical"            // Previously matched at this store
  | "user_selected"         // User manually selected product
  | "unmatched";            // Could not match

export interface ReceiptItemFlags {
  needsReview: boolean;
  mayBePromotion: boolean;
  isRefund: boolean;
  isTaxLine: boolean;
  isSubtotal: boolean;
  isTotal: boolean;
  isPaymentLine: boolean;
  unknownFormat: boolean;
  duplicateDetected: boolean;
}

export interface CorrectedItemData {
  productName?: string;
  price?: number;
  quantity?: number;
  selectedProductUpc?: string;
  flagsOverride?: Partial<ReceiptItemFlags>;
}

// Receipt metadata
export interface ReceiptMetadata {
  storeName: string | null;
  storeAddress: string | null;
  storePhone: string | null;
  
  receiptDate: Date | null;
  receiptTime: string | null;
  
  registerNumber: string | null;
  transactionId: string | null;
  
  subtotal: number | null;
  taxTotal: number | null;
  total: number | null;
  
  paymentMethod: string | null;
  changeGiven: number | null;

  // ── Store identity beyond the printed name ──────────────────────────────
  /** Store number printed on the receipt ("Store #1234"). Distinguishes
   *  Publix Ocala from Publix Lake Ella without relying on the address. */
  storeNumber?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  /** Our own store record, resolved after parsing. */
  storeId?: string | null;

  // ── Receipt identity ────────────────────────────────────────────────────
  /**
   * The receipt number as PRINTED on the paper. Distinct from `transactionId`
   * (the POS internal id) — chains often print both, and only this one is
   * quotable to customer service.
   */
  printedReceiptNumber?: string | null;
  /** Many receipts carry a scannable barcode/QR encoding the transaction. */
  receiptBarcode?: string | null;
  /** Lane / terminal number. */
  laneNumber?: string | null;

  // ── Totals & counts ─────────────────────────────────────────────────────
  /** Item count as PRINTED on the receipt ("# ITEMS SOLD 23"). Cross-checking
   *  this against parsed line count is the cheapest way to detect a missed
   *  line — see `parseWarnings`. */
  itemCountPrinted?: number | null;
  /** Total savings/discounts the receipt reports. */
  totalSavings?: number | null;

  // ── Provenance ──────────────────────────────────────────────────────────
  /**
   * "archive" = bulk-imported historical receipt; product matches are
   * UNVERIFIED and must never be treated as confirmations.
   * "live" = scanned in-session and reviewed by the shopper.
   */
  captureMode?: "archive" | "live" | null;
}

// Full parsed receipt
export interface ParsedReceipt {
  id: string;
  imageDataUrl: string;      // Base64 image for storage/reference
  
  // Raw OCR output (for ML training)
  rawOcrText: string;
  ocrEngine: string;
  ocrProcessingTimeMs: number;
  
  // Parsed data
  metadata: ReceiptMetadata;
  items: ReceiptItem[];
  
  // LLM processing info
  llmModel: string;
  llmPromptTokens: number;
  llmCompletionTokens: number;
  llmProcessingTimeMs: number;
  
  // Overall confidence
  overallConfidence: ConfidenceLevel;
  parseWarnings: string[];
  
  // Timestamps
  scannedAt: number;
  processedAt: number;
}

// LLM request/response types
export interface LLMReceiptParseRequest {
  ocrText: string;
  storeContext?: {
    chainName: string;
    storeName: string;
    knownProducts?: Array<{
      name: string;
      upc: string;
      brand?: string;
    }>;
  };
  userHint?: string;
}

export interface LLMReceiptParseResponse {
  storeName: string | null;
  storeAddress: string | null;
  receiptDate: string | null;
  receiptTime: string | null;
  
  items: Array<{
    lineText: string;
    productName: string;
    barcode?: string | null;  // UPC/EAN barcode if visible on receipt
    quantity: number;
    unitPrice: number | null;
    totalPrice: number;
    confidence: number;
    isPromotion: boolean;
    possibleUpcHint?: string;
    searchQuery: string;  // Query to search OFF database
    brand?: string | null;
    unit?: string | null;
    regularPrice?: number | null;
    discountLabel?: string | null;
    sizeText?: string | null;
    itemCode?: string | number | null;
    department?: string | null;
    taxCode?: string | null;
  }>;
  
  subtotal: number | null;
  taxTotal: number | null;
  total: number | null;
  
  warnings: string[];
}

// Product search types for OFF matching
export interface ProductSearchResult {
  upc: string;
  name: string;
  brand?: string;
  sizeText?: string;
  imageUrl?: string;
  categories?: string[];
  nameFrom?: MatchedProduct["nameFrom"];
  matchScore: number;
  matchReason: string;
}

// ML Training data structures
export interface ReceiptTrainingExample {
  id: string;
  receiptId: string;
  
  // Input data
  ocrText: string;
  lineText: string;
  storeChain?: string;
  
  // Expected output (from user corrections or high-confidence matches)
  productName: string;
  price: number;
  quantity: number;
  matchedUpc?: string;
  
  // Training metadata
  wasUserCorrected: boolean;
  originalConfidence: ConfidenceLevel;
  createdAt: number;
}

// Scan session state
export interface ReceiptScanState {
  phase: ReceiptScanPhase;
  
  // Image capture
  imageDataUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  
  // Processing
  isProcessing: boolean;
  processingStep: ProcessingStep | null;
  processingProgress: number;
  
  // Parsed receipt
  parsedReceipt: ParsedReceipt | null;
  
  // Review state
  currentReviewIndex: number;
  reviewedItems: Set<string>;
  
  // Errors
  error: string | null;
}

export type ReceiptScanPhase = 
  | "capture"           // Taking photo
  | "processing"        // OCR + LLM parsing
  | "review"            // User reviewing items
  | "confirm"           // Final confirmation before save
  | "saving"            // Saving to database
  | "complete";         // Done

export type ProcessingStep =
  | "uploading"
  | "ocr"
  | "parsing"
  | "matching"
  | "finalizing";

// Component props types
export interface ReceiptCaptureProps {
  onCapture: (imageDataUrl: string) => void;
  onCancel: () => void;
  className?: string;
}

export interface ReceiptProcessingProps {
  step: ProcessingStep;
  progress: number;
  className?: string;
}

export interface ReceiptItemsGridProps {
  items: ReceiptItem[];
  metadata: ReceiptMetadata;
  currentReviewIndex: number;
  onSelectItem: (index: number) => void;
  onEditItem: (id: string, data: Partial<ReceiptItem>) => void;
  onSkipItem: (id: string) => void;
  onConfirmAll: () => void;
  className?: string;
}

export interface ReceiptItemReviewProps {
  item: ReceiptItem;
  onConfirm: () => void;
  onEdit: (data: Partial<ReceiptItem>) => void;
  onSkip: () => void;
  onSearchProduct: (query: string) => void;
  searchResults: ProductSearchResult[];
  isSearching: boolean;
  className?: string;
}
