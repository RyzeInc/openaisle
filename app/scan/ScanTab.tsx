"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useMutation, useQuery, useConvex } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

import { useTabs } from "@/components/tabs/TabShell";

import { createScannerEngine } from "../../lib/scanner";
import type { ScanResult, ScannerEngine, ShelfLabelData } from "../../lib/scanner";
import { VisionPriceEngine, TAG_IMAGE_MAX_EDGE } from "../../lib/scanner/visionPriceEngine";
import { grabFrame, shelfCropFromBarcode, videoRectToDisplay } from "../../lib/scanner/focusBox";
import { readShelfLabel, type LabelReadResult } from "../../lib/scanner/labelProvider";
import { receiptLines, receiptUnitPrice } from "@/lib/receipt/receiptPrice";
import { hasNoBarcode } from "@/lib/productNames";

import { useOwnerKey } from "@/lib/useOwnerKey";
import { useLocalStoreIds } from "@/lib/useLocalStoreIds";
import { useToast } from "@/components/ui/toast";
import { useProductLookup, type LookedUpProduct } from "@/lib/useProductLookup";
import { reportProblem } from "@/lib/reportProblem";
import { TimeoutError, withTimeout } from "@/lib/withTimeout";
import { pricesWaiting, savePrice, sendWaitingPrices, type ShelfPrice } from "@/lib/priceOutbox";

import { 
  UpdatePriceSheet,
  type ProductMatch,
  type PriceData,
  type StoreInfo,
} from "@/components/scan/UpdatePriceSheet";
import { ProductPickerSheet } from "@/components/scan/ProductPickerSheet";
import { ScanCard, type ScanCardProps } from "@/components/scan/ScanCard";
import { FocusFrame, RoundButton } from "@/components/scan/ScanViewfinder";
import { DealLine } from "@/components/ui/deal-line";

import {
  formatPriceBasis,
  formatUnitPrice,
  inferPriceBasis,
  shelfLabelToInferred,
  inferredToShelfLabel,
  parsePriceToCents,
  type PriceBasis,
  type InferredPriceData,
} from "@/lib/priceBasisInference";

import { RotateCcw, Flashlight, FlashlightOff, Camera, X, Keyboard, Receipt, ScanBarcode, ImagePlus, Scan, Check, Plus, Volume2, VolumeX } from "lucide-react";

import { StoreMapSelect, type StoreOption } from "@/components/scan/StoreMapSelect";
import { ManualProductEntry } from "@/components/scan/ManualProductEntry";

// Receipt scanning
import { useAddProductPhoto } from "@/lib/useAddProductPhoto";
import { preparePhoto, readPackage, storePhoto } from "@/lib/productPhoto";
import { DocumentDetector, type DocumentBounds, type DetectionResult } from "@/lib/receipt/documentDetection";
import { ReceiptProcessing } from "@/components/scan/ReceiptProcessing";
import { ReceiptItemsGrid } from "@/components/scan/ReceiptItemsGrid";
import { ReceiptItemReview } from "@/components/scan/ReceiptItemReview";
import {
  processReceipt,
  searchProductsForItem,
  extractTrainingData,
  createConvexMemoryProvider,
  learnFromConfirmation,
  countUnits,
  normalizeShorthand,
  toChainKey,
  isScaleLabel,
  checkMatches,
  matchKey,
  uncheckedMatches,
  resizeImageForVision,
  type MatchCheck,
  ReaderError,
  type ParsedReceipt,
  type ReceiptItem,
  type ProcessingStep,
  type ProductSearchResult,
  type MatchedProduct,
} from "@/lib/receipt";
import { checkReceiptStore, type KnownStore } from "@/lib/receipt/storeCheck";
import { dropDraft, keepDraft, listDrafts, type ReceiptDraft } from "@/lib/receipt/drafts";
import { SameReceiptNotice, WrongStoreNotice, type EarlierReceipt } from "@/components/scan/ReceiptNotices";

// New utilities
import { 
  validateBarcode, 
  normalizeBarcode,
} from "@/lib/barcodeUtils";
import { 
  playBarcodeLockSound,
  playPriceLockSound,
  playSaveSuccessSound,
  triggerHaptic,
  isSoundMuted,
  setSoundMuted,
} from "@/lib/audioFeedback";
import { getCameraTroubleshooting } from "@/lib/cameraTroubleshooting";
import { lockToPortrait, unlockOrientation } from "@/lib/orientation";

// Low-light optimizations
import {
  enableTorch,
  disableTorch,
  logCameraCapabilities,
} from "@/lib/scanner/lowLightOptimizations";

// Training data collection for self-improving ML
import {
  recordTrainingData,
  recordTrainingDataAsync,
  createTrainingScanRecord,
  createDeferredTrainingScanRecord,
  finalizeTrainingScanRecord,
  diffShelfLabels,
} from "@/lib/training/recordTrainingData";

// Dev mode check - only show debug UI in development
const IS_DEV = process.env.NODE_ENV === "development";

// Note: Audio feedback is now handled by lib/audioFeedback.ts
// which provides distinct sounds for barcode lock, price lock, and save success

// ---------- State machine types ----------
type ScanPhase = 
  | "storeSelect" 
  | "scanningBarcode" 
  | "lookingUpProduct" 
  | "productNotFound" 
  | "scanningPrice" 
  | "confirm"
  // Receipt scanning phases
  | "scanningReceipt"
  | "processingReceipt"
  | "reviewingReceipt"
  | "reviewingReceiptItem"
  | "scanningReceiptItem";

/** A barcode is looked for, or followed, in these. */
const DECODING_PHASES: ReadonlySet<ScanPhase> = new Set([
  "scanningBarcode",
  "lookingUpProduct",
  "productNotFound",
  "scanningPrice",
  "confirm",
  "scanningReceiptItem",
]);

interface ScanState {
  phase: ScanPhase;
  barcode?: string;
  normalizedBarcode?: string; // For consistent DB lookups
  rawPriceText?: string;
  inferredPrice?: InferredPriceData;
  // Product lookup result
  product?: LookedUpProduct;
  productLookupError?: string;
  // Receipt scanning state
  receiptImage?: string;
  parsedReceipt?: ParsedReceipt;
  receiptProcessingStep?: ProcessingStep;
  receiptProcessingProgress?: number;
  /** Why the photo couldn't be read. */
  receiptError?: string;
  currentReceiptItemIndex?: number;
  reviewedReceiptItems?: Set<string>;
  receiptSearchResults?: ProductSearchResult[];
  /** The second look at every match, before saving. */
  receiptCheck?: "checking" | "failed" | "done";
}

type ScanEvent =
  | { type: "SELECT_STORE" }
  | { type: "BARCODE_LOCKED"; value: string; normalized: string }
  | { type: "RETRY_LOOKUP" }
  | { type: "PRODUCT_FOUND"; product: LookedUpProduct }
  | { type: "PRODUCT_NOT_FOUND"; error?: string }
  | { type: "MANUAL_PRODUCT_SUBMITTED"; product: LookedUpProduct }
  | { type: "PRODUCT_REPLACED"; product: LookedUpProduct }
  | { type: "PRODUCT_PHOTO"; upc: string; imageUrl: string }
  | { type: "PRICE_LOCKED"; rawText: string; inferred: InferredPriceData }
  | { type: "RESET" }
  | { type: "BACK" }
  | { type: "END_TRIP" }
  // Receipt events
  | { type: "SWITCH_TO_RECEIPT" }
  | { type: "SWITCH_TO_BARCODE" }
  | { type: "RECEIPT_CAPTURED"; image: string }
  | { type: "RECEIPT_PROCESSING_UPDATE"; step: ProcessingStep; progress: number }
  | { type: "RECEIPT_FAILED"; message: string }
  | { type: "RECEIPT_RETAKE" }
  | { type: "RECEIPT_RESUMED"; receipt: ParsedReceipt; reviewed: string[] }
  | { type: "RECEIPT_PARSED"; receipt: ParsedReceipt }
  | { type: "RECEIPT_ITEM_SELECT"; index: number }
  | { type: "RECEIPT_ITEM_REVIEWED"; itemId: string }
  /** `sameProduct` changes repeats of the line too: the same item rung up twice. */
  /** The shopper says this isn't the product. */
  | { type: "RECEIPT_ITEM_WRONG"; itemId: string }
  | { type: "RECEIPT_ITEM_UPDATE"; itemId: string; updates: Partial<ReceiptItem>; sameProduct?: boolean }
  | { type: "RECEIPT_ITEM_SCAN" }
  | { type: "RECEIPT_ITEM_SCAN_CANCEL" }
  | { type: "RECEIPT_CHECK_START" }
  | { type: "RECEIPT_CHECK_RETRY" }
  | { type: "RECEIPT_CHECKED"; receiptId: string; checks: MatchCheck[]; complete: boolean }
  | { type: "RECEIPT_COMPLETE" };

const initialState: ScanState = {
  phase: "storeSelect",
  barcode: undefined,
  normalizedBarcode: undefined,
  rawPriceText: undefined,
  inferredPrice: undefined,
  product: undefined,
  productLookupError: undefined,
  receiptImage: undefined,
  parsedReceipt: undefined,
  receiptProcessingStep: undefined,
  receiptProcessingProgress: undefined,
  currentReceiptItemIndex: undefined,
  reviewedReceiptItems: undefined,
  receiptSearchResults: undefined,
};

// Helper to clear receipt state
const clearReceiptState = (state: ScanState): Partial<ScanState> => ({
  receiptImage: undefined,
  parsedReceipt: undefined,
  receiptProcessingStep: undefined,
  receiptProcessingProgress: undefined,
  receiptError: undefined,
  currentReceiptItemIndex: undefined,
  reviewedReceiptItems: undefined,
  receiptSearchResults: undefined,
  receiptCheck: undefined,
});

function scanReducer(state: ScanState, event: ScanEvent): ScanState {
  switch (event.type) {
    case "SELECT_STORE":
      return { phase: "scanningBarcode", barcode: undefined, normalizedBarcode: undefined, rawPriceText: undefined, inferredPrice: undefined, product: undefined };

    case "BARCODE_LOCKED":
      if (state.phase !== "scanningBarcode") return state;
      return { ...state, phase: "lookingUpProduct", barcode: event.value, normalizedBarcode: event.normalized };

    case "RETRY_LOOKUP":
      return state.phase === "productNotFound" ? { ...state, phase: "lookingUpProduct", productLookupError: undefined } : state;

    case "PRODUCT_FOUND":
      if (state.phase !== "lookingUpProduct") return state;
      return { ...state, phase: "scanningPrice", product: event.product };

    case "PRODUCT_NOT_FOUND":
      if (state.phase !== "lookingUpProduct") return state;
      return { ...state, phase: "productNotFound", productLookupError: event.error };

    case "MANUAL_PRODUCT_SUBMITTED":
      if (state.phase !== "productNotFound") return state;
      return { ...state, phase: "scanningPrice", product: event.product };

    /**
     * Corrects a wrong match from the confirm sheet without discarding the
     * price the user already scanned — they stay on the confirm step.
     */
    case "PRODUCT_REPLACED":
      if (state.phase !== "confirm" && state.phase !== "scanningPrice") return state;
      return { ...state, product: event.product };

    case "PRODUCT_PHOTO":
      if (state.product?.upc !== event.upc) return state;
      return { ...state, product: { ...state.product, imageUrl: event.imageUrl } };

    case "PRICE_LOCKED":
      if (state.phase !== "scanningPrice") return state;
      return { 
        ...state, 
        phase: "confirm", 
        rawPriceText: event.rawText,
        inferredPrice: event.inferred,
      };

    case "RESET":
      return { phase: "scanningBarcode", barcode: undefined, normalizedBarcode: undefined, rawPriceText: undefined, inferredPrice: undefined, product: undefined };

    case "BACK":
      if (state.phase === "scanningPrice") {
        return { phase: "scanningBarcode", barcode: undefined, normalizedBarcode: undefined, rawPriceText: undefined, inferredPrice: undefined, product: undefined };
      }
      if (state.phase === "productNotFound") {
        return { phase: "scanningBarcode", barcode: undefined, normalizedBarcode: undefined, rawPriceText: undefined, inferredPrice: undefined, product: undefined };
      }
      if (state.phase === "confirm") {
        return { ...state, phase: "scanningPrice" };
      }
      return state;

    case "END_TRIP":
      return { phase: "storeSelect", barcode: undefined, normalizedBarcode: undefined, rawPriceText: undefined, inferredPrice: undefined, product: undefined, ...clearReceiptState(state) };

    // Receipt scanning events
    case "SWITCH_TO_RECEIPT":
      if (state.phase !== "scanningBarcode") return state;
      return { ...state, phase: "scanningReceipt", ...clearReceiptState(state) };

    case "SWITCH_TO_BARCODE":
      if (state.phase !== "scanningReceipt") return state;
      return { ...state, phase: "scanningBarcode", ...clearReceiptState(state) };

    case "RECEIPT_CAPTURED":
      if (state.phase !== "scanningReceipt" && !(state.phase === "processingReceipt" && state.receiptError)) return state;
      return { ...state, phase: "processingReceipt", receiptImage: event.image, receiptProcessingStep: "uploading", receiptProcessingProgress: 0, receiptError: undefined };

    case "RECEIPT_FAILED":
      return state.phase === "processingReceipt" ? { ...state, receiptError: event.message } : state;

    case "RECEIPT_RETAKE":
      return state.phase === "processingReceipt" ? { ...state, phase: "scanningReceipt", ...clearReceiptState(state) } : state;

    case "RECEIPT_RESUMED":
      return {
        ...initialState,
        phase: "reviewingReceipt",
        parsedReceipt: event.receipt,
        reviewedReceiptItems: new Set(event.reviewed),
        currentReceiptItemIndex: 0,
      };

    case "RECEIPT_PROCESSING_UPDATE":
      if (state.phase !== "processingReceipt") return state;
      return { ...state, receiptProcessingStep: event.step, receiptProcessingProgress: event.progress };

    case "RECEIPT_PARSED":
      if (state.phase !== "processingReceipt") return state;
      return { 
        ...state, 
        phase: "reviewingReceipt", 
        parsedReceipt: event.receipt,
        reviewedReceiptItems: new Set(),
        currentReceiptItemIndex: 0,
      };

    case "RECEIPT_ITEM_SELECT":
      // index -1 means close item detail view (go back to review grid)
      if (event.index === -1) {
        return state.phase === "reviewingReceiptItem" 
          ? { ...state, phase: "reviewingReceipt" }
          : state;
      }
      if (state.phase !== "reviewingReceipt") return state;
      return { ...state, phase: "reviewingReceiptItem", currentReceiptItemIndex: event.index };

    case "RECEIPT_ITEM_REVIEWED":
      const newReviewed = new Set(state.reviewedReceiptItems);
      newReviewed.add(event.itemId);
      if (state.phase === "reviewingReceiptItem" || state.phase === "scanningReceiptItem") {
        return { ...state, phase: "reviewingReceipt", reviewedReceiptItems: newReviewed };
      }
      return { ...state, reviewedReceiptItems: newReviewed };

    case "RECEIPT_ITEM_UPDATE":
      if (!state.parsedReceipt) return state;
      const target = state.parsedReceipt.items.find((item) => item.id === event.itemId);
      return {
        ...state,
        parsedReceipt: {
          ...state.parsedReceipt,
          items: state.parsedReceipt.items.map((item) =>
            item.id === event.itemId ||
            (event.sameProduct &&
              !item.skipped &&
              item.rawText === target?.rawText &&
              item.matchedProduct?.upc === target?.matchedProduct?.upc)
              ? {
                  ...item,
                  ...event.updates,
                  correctedData: event.updates.correctedData
                    ? { ...item.correctedData, ...event.updates.correctedData }
                    : item.correctedData,
                }
              : item,
          ),
        },
      };

    case "RECEIPT_ITEM_WRONG": {
      const wrong = state.parsedReceipt?.items.find((item) => item.id === event.itemId);
      if (!state.parsedReceipt || !wrong?.matchedProduct) return state;
      const { upc } = wrong.matchedProduct;
      const reviewed = new Set(state.reviewedReceiptItems);
      return {
        ...state,
        reviewedReceiptItems: reviewed,
        parsedReceipt: {
          ...state.parsedReceipt,
          items: state.parsedReceipt.items.map((item) => {
            if (item.rawText !== wrong.rawText || item.matchedProduct?.upc !== upc) return item;
            reviewed.delete(item.id);
            return {
              ...item,
              matchedProduct: null,
              matchConfidence: "low",
              matchMethod: "unmatched",
              scannedBarcode: false,
              nameCorrected: false,
              checkNote: undefined,
              photo: undefined,
              packageRead: undefined,
              replacedUpc: item.replacedUpc ?? upc,
              suggestions: item.suggestions?.filter((s) => s.upc !== upc),
              userCorrected: true,
              flags: { ...item.flags, needsReview: true },
            };
          }),
        },
      };
    }

    case "RECEIPT_ITEM_SCAN":
      return state.phase === "reviewingReceiptItem" ? { ...state, phase: "scanningReceiptItem" } : state;

    case "RECEIPT_ITEM_SCAN_CANCEL":
      return state.phase === "scanningReceiptItem" ? { ...state, phase: "reviewingReceiptItem" } : state;

    case "RECEIPT_CHECK_START":
      return { ...state, receiptCheck: "checking" };

    case "RECEIPT_CHECK_RETRY":
      return { ...state, receiptCheck: undefined };

    case "RECEIPT_CHECKED": {
      if (state.parsedReceipt?.id !== event.receiptId) return state;
      const reviewed = new Set(state.reviewedReceiptItems);
      const items = state.parsedReceipt.items.map((item) => {
        const check = event.checks.find((c) => c.itemId === item.id);
        // Changed since it was sent, so the answer is about something else.
        if (!check || check.key !== matchKey(item)) return item;
        if (check.verdict === "right") return { ...item, checkedKey: check.key, checkNote: undefined };
        // Back on the list with the reason. Confirming it again settles it.
        reviewed.delete(item.id);
        return {
          ...item,
          checkedKey: check.key,
          checkNote: check.reason || "This may not be the same product.",
          flags: { ...item.flags, needsReview: true },
        };
      });
      const firstDoubt = items.findIndex((i) => i.checkNote && !reviewed.has(i.id));
      return {
        ...state,
        parsedReceipt: { ...state.parsedReceipt, items },
        reviewedReceiptItems: reviewed,
        receiptCheck: event.complete ? "done" : "failed",
        currentReceiptItemIndex:
          firstDoubt >= 0 && state.phase === "reviewingReceipt" ? firstDoubt : state.currentReceiptItemIndex,
      };
    }

    case "RECEIPT_COMPLETE":
      return { ...state, phase: "scanningBarcode", ...clearReceiptState(state) };

    default:
      return state;
  }
}

// ---------- Stabilization constants ----------
// Target: 4 OCRs/second = 250ms total cycle
// With 150ms scan interval, use 100ms stability for quick lock-in
const PRICE_STABILITY_MS = 100;

/** Below this, an automatic read is dropped and the shopper takes the photo. */
const AUTO_READ_MIN_CONFIDENCE = 0.6;

/** A barcode just saved or closed is ignored until it's been out of view this long. */
const RESCAN_AFTER_MS = 1500;
/** The outline disappears once the barcode hasn't been seen for this long. */
const OUTLINE_LINGER_MS = 450;

/** A price read started from the same frame the barcode was found in. */
interface AutoRead {
  barcode: string;
  image: ImageData;
  result: Promise<LabelReadResult>;
}

export default function ScanTab() {
  const { activeTab, setActiveTab } = useTabs();
  const { ownerKey } = useOwnerKey();
  const { currentStoreId, setCurrent } = useLocalStoreIds();
  const { addToast } = useToast();

  // Convex calls
  const convexClient = useConvex();
  const ensureSeeded = useMutation(api.stores.ensureSeeded);
  const confirmShelfScan = useMutation(api.scans.confirmShelfScan);
  const generateUploadUrl = useMutation(api.products.generateUploadUrl);
  const confirmReceiptScan = useMutation(api.scans.confirmReceiptScan);
  const addReceiptTrainingData = useMutation(api.trainingQueries.addReceiptTrainingData);
  const recordReceiptLines = useMutation(api.receiptTraining.recordLines);

  // Fetch stores list (only visible locations for PWA)
  const storesList = useQuery(api.stores.listVisibleStoreLocations, {});

  // Product lookup hook
  const {
    lookupProduct,
    reset: resetProductLookup,
  } = useProductLookup();

  // Prices kept on the phone go out as soon as there's signal.
  const sendPrice = useCallback((price: ShelfPrice) => confirmShelfScan(price), [confirmShelfScan]);
  useEffect(() => {
    const send = async () => {
      if (!navigator.onLine || !pricesWaiting()) return;
      const saved = await sendWaitingPrices(sendPrice);
      if (saved > 0) {
        addToast({ type: "success", title: saved === 1 ? "Your waiting price is saved" : `${saved} waiting prices are saved` });
      }
    };
    void send();
    window.addEventListener("online", send);
    return () => window.removeEventListener("online", send);
  }, [sendPrice, addToast]);

  // Local UI state
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(currentStoreId ?? null);
  const [isStoreBrand, setIsStoreBrand] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  // Manual barcode entry state
  const [showManualBarcodeEntry, setShowManualBarcodeEntry] = useState(false);
  const [manualBarcodeInput, setManualBarcodeInput] = useState("");
  const [manualBarcodeError, setManualBarcodeError] = useState<string | null>(null);

  // Receipt document detection state
  const [receiptAutoMode, setReceiptAutoMode] = useState(true);
  const [receiptDetection, setReceiptDetection] = useState<DetectionResult | null>(null);
  const [isReceiptCapturing, setIsReceiptCapturing] = useState(false);
  const [capturedReceiptImage, setCapturedReceiptImage] = useState<string | null>(null);
  const [isReceiptSearching, setIsReceiptSearching] = useState(false);
  const [receiptSearchResults, setReceiptSearchResults] = useState<ProductSearchResult[]>([]);
  const [receiptSearchMessage, setReceiptSearchMessage] = useState<string | null>(null);
  const documentDetectorRef = useRef<DocumentDetector | null>(null);
  const receiptOverlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const receiptDetectionFrameRef = useRef<number>(0);

  // Price editing state (for UpdatePriceSheet callbacks)
  const [editedPriceCents, setEditedPriceCents] = useState<number | null>(null);
  const [editedPriceBasis, setEditedPriceBasis] = useState<PriceBasis | null>(null);
  const [dealRemoved, setDealRemoved] = useState(false);
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [evidencePhoto, setEvidencePhoto] = useState<File | null>(null);

  // Keep selected store synced when local store changes
  useEffect(() => {
    if (currentStoreId && !selectedStoreId) setSelectedStoreId(currentStoreId);
  }, [currentStoreId, selectedStoreId]);

  useEffect(() => {
    ensureSeeded?.({}).catch(() => {});
  }, [ensureSeeded]);


  // Try to lock screen orientation to portrait while the Scan tab is active.
  useEffect(() => {
    let active = true;

    (async () => {
      if (!active) return;
      if (activeTab === "scan") {
        // Not supported on iPhone; portrait just isn't enforced there.
        await lockToPortrait();
      } else {
        // Leaving scan tab — best-effort unlock
        unlockOrientation();
      }
    })();

    return () => {
      active = false;
      // If we unmount, make sure to attempt unlock
      try {
        unlockOrientation();
      } catch {
        /* ignore */
      }
    };
  }, [activeTab]);

  const [state, dispatch] = useReducer(scanReducer, initialState);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  /** The box drawn on screen. Only what's inside it gets scanned. */
  const focusBoxRef = useRef<HTMLDivElement | null>(null);
  const autoReadRef = useRef<AutoRead | null>(null);
  const [isAutoReading, setIsAutoReading] = useState(false);
  /** What the reader made of a product that isn't in the database yet. */
  const [productGuess, setProductGuess] = useState<{ name?: string; brand?: string; sizeText?: string } | null>(null);
  /** The photo the current price was read from. */
  const lastReadImageRef = useRef<ImageData | null>(null);
  const trainingCanvasRef = useRef<HTMLCanvasElement | null>(null); // For capturing training images
  const barcodeEngineRef = useRef<ScannerEngine | null>(null);
  const priceEngineRef = useRef<ScannerEngine | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  /** Why the code in view isn't usable — shown instead of a bare "(invalid)". */
  const [barcodeHint, setBarcodeHint] = useState<string | null>(null);
  /** Set when scanning has run a while with nothing locked, so we can offer a way out. */
  const [scanSeemsStuck, setScanSeemsStuck] = useState(false);

  // OCR debug display - shows raw text from model/LLM
  const [ocrDebugText, setOcrDebugText] = useState<string | null>(null);
  const [ocrDebugConfidence, setOcrDebugConfidence] = useState<number | null>(null);
  const [lastOcrTime, setLastOcrTime] = useState<number | null>(null);

  // Capture button state (for Safari/iOS API mode)
  const [useCaptureButton, setUseCaptureButton] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);

  /** The outline that follows the barcode. Moved directly, many times a second. */
  const outlineRef = useRef<HTMLDivElement | null>(null);
  const outlineTimerRef = useRef<number | undefined>(undefined);
  const hintTimerRef = useRef<number | undefined>(undefined);

  /** The full price sheet, opened from the card. */
  const [detailsOpen, setDetailsOpen] = useState(false);
  /** The form for a product we don't have, opened from the card. */
  const [addingProduct, setAddingProduct] = useState(false);
  /** Taken from the card of a product nobody has listed yet. */
  const [newProductPhoto, setNewProductPhoto] = useState<File | null>(null);
  const { addPhoto: addProductPhoto, adding: addingProductPhoto } = useAddProductPhoto();
  const handleProductPhoto = async (file: File) => {
    const product = state.product;
    if (!product) return;
    const imageUrl = await addProductPhoto(product, file);
    if (imageUrl) dispatch({ type: "PRODUCT_PHOTO", upc: product.upc, imageUrl });
  };
  /** Why the last tap on the camera button got no price. */
  const [readError, setReadError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  useEffect(() => setMuted(isSoundMuted()), []);

  /** The barcode on the card, and when the camera last saw it. */
  const cardBarcodeRef = useRef<string | undefined>(undefined);
  const lastSeenRef = useRef<{ value: string; at: number } | null>(null);
  /** The barcode just finished with, so the card doesn't pop straight back up. */
  const doneBarcodeRef = useRef<{ value: string; at: number } | null>(null);

  const videoTrackRef = useRef<MediaStreamTrack | null>(null);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const phaseRef = useRef<ScanPhase>(state.phase);
  /** Something is covering the camera, so there's nothing worth scanning. */
  const cameraCoveredRef = useRef(false);
  useEffect(() => {
    cameraCoveredRef.current = detailsOpen || addingProduct || showManualBarcodeEntry;
  }, [detailsOpen, addingProduct, showManualBarcodeEntry]);
  useEffect(() => {
    phaseRef.current = state.phase;
    cardBarcodeRef.current = state.barcode;
    setReadError(null);
    if (state.phase !== "scanningBarcode") setBarcodeHint(null);
    if (state.phase !== "confirm") setDetailsOpen(false);
    if (state.phase !== "productNotFound") {
      setAddingProduct(false);
      setNewProductPhoto(null);
    }
    // Clear OCR debug when not in price scanning phase
    if (state.phase !== "scanningPrice") {
      setOcrDebugText(null);
      setOcrDebugConfidence(null);
      setLastOcrTime(null);
    }
    // Reset edited values when starting new scan
    if (state.phase === "scanningBarcode") {
      setEditedPriceCents(null);
      setEditedPriceBasis(null);
      setDealRemoved(false);
      setIsStoreBrand(false);
      setShowManualBarcodeEntry(false);
      resetProductLookup();
    }
  }, [state.phase, state.barcode, resetProductLookup]);

  /**
   * A camera that never locks a barcode is indistinguishable from a frozen one.
   * After a while with nothing locked, say so and point at manual entry.
   */
  useEffect(() => {
    setScanSeemsStuck(false);
    if (state.phase !== "scanningBarcode") return;
    const timer = window.setTimeout(() => setScanSeemsStuck(true), 12_000);
    return () => window.clearTimeout(timer);
  }, [state.phase]);

  // Product lookup effect - triggers when barcode is locked
  useEffect(() => {
    if (state.phase !== "lookingUpProduct" || !state.barcode) return;
    let cancelled = false;

    const doLookup = async () => {
      const result = await lookupProduct(state.barcode!);
      // The card was closed meanwhile; this answer isn't for the next barcode.
      if (cancelled) return;
      
      if (result.status === "found" && result.product) {
        dispatch({ type: "PRODUCT_FOUND", product: result.product });
      } else {
        dispatch({ type: "PRODUCT_NOT_FOUND", error: result.error || undefined });
        setShowManualBarcodeEntry(false); // Manual entry handled via productNotFound phase
        if (!result.error) reportProblem("nothing-found", "shelf tag barcode", normalizeBarcode(state.barcode!));
      }
    };

    doLookup();
    return () => {
      cancelled = true;
    };
  }, [state.phase, state.barcode, lookupProduct]);

  const lastBarcodeValueRef = useRef<string | null>(null);
  const lastBarcodeSeenAtRef = useRef<number | null>(null);

  const lastPriceValueRef = useRef<string | null>(null);
  const lastPriceSeenAtRef = useRef<number | null>(null);

  // The model's raw prediction for the current tag, retained so that when the
  // user confirms/edits we can store BOTH the prediction and the gold label.
  const lastPredictedLabelRef = useRef<ShelfLabelData | null>(null);

  // ---------- Result handlers ----------
  /**
   * Read the price from the frame the barcode was just found in, so one scan of
   * a shelf tag gets both. Runs while the product is being looked up. When the
   * barcode was on a package instead there's no tag to read, and the shopper
   * frames one as before.
   */
  const startAutoRead = useCallback((barcode: string, found: ScanResult["frameRect"]) => {
    autoReadRef.current = null;
    setProductGuess(null);
    const video = videoRef.current;
    if (!video?.videoWidth || !found || found.w < 1) return;

    const crop = shelfCropFromBarcode(found, { w: video.videoWidth, h: video.videoHeight });
    const ctx = grabFrame(video, crop, TAG_IMAGE_MAX_EDGE);
    if (!ctx) return;
    const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
    autoReadRef.current = { barcode, image, result: readShelfLabel(image, { upc: barcode }) };
  }, []);

  /** Put the outline around the barcode, wherever it is on screen right now. */
  const showOutline = useCallback((outline: ScanResult["outline"]) => {
    const el = outlineRef.current;
    const video = videoRef.current;
    if (!el || !video?.videoWidth || !outline) return;
    const { cx, cy, w, h, angle } = outline;
    const at = videoRectToDisplay(
      { x: cx, y: cy, w, h },
      { w: video.clientWidth, h: video.clientHeight },
      { w: video.videoWidth, h: video.videoHeight },
    );
    const width = at.w + 20;
    const height = at.h + 16;
    // Jump to a new barcode, glide along with one already outlined.
    el.style.transitionDuration = el.style.opacity === "1" ? "90ms" : "0ms";
    el.style.width = `${width}px`;
    el.style.height = `${height}px`;
    el.style.transform = `translate(${at.x - width / 2}px, ${at.y - height / 2}px) rotate(${angle}rad)`;
    el.style.opacity = "1";
    window.clearTimeout(outlineTimerRef.current);
    outlineTimerRef.current = window.setTimeout(() => {
      el.style.opacity = "0";
    }, OUTLINE_LINGER_MS);
  }, []);

  const showBarcodeHint = useCallback((hint: string) => {
    setBarcodeHint(hint);
    window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => setBarcodeHint(null), RESCAN_AFTER_MS);
  }, []);

  /** Links the scanned package to the receipt line being matched. */
  const receiptBarcodeRef = useRef<(barcode: string) => void>(() => {});

  const handleBarcodeResult = useCallback((result: ScanResult) => {
    if (result.kind !== "barcode") return;

    const value = result.value;
    const now = Date.now();
    const forReceipt = phaseRef.current === "scanningReceiptItem";

    // With a card up, the camera only keeps the outline on that barcode.
    if (phaseRef.current !== "scanningBarcode" && !forReceipt) {
      if (value !== cardBarcodeRef.current) return;
      lastSeenRef.current = { value, at: now };
      showOutline(result.outline);
      return;
    }

    // Validate barcode format and check digit
    // Tags also carry QR links and in-store codes; those aren't products.
    const validation = validateBarcode(value);
    if (!/^\d+$/.test(value) || !validation.isValid || !validation.checkDigitValid) {
      // Say why it was rejected, so the shopper knows whether to re-aim or to
      // type the number in by hand.
      showBarcodeHint(
        validation.error === "Empty barcode"
          ? "Couldn't read the digits. Hold steady with the bars in the box."
          : "That code didn't check out. Try again, or type the barcode."
      );
      return;
    }

    if (forReceipt && isScaleLabel(value)) {
      showBarcodeHint("That's the store's weight label, not a product barcode. Go back and search by name.");
      return;
    }

    lastSeenRef.current = { value, at: now };

    const done = doneBarcodeRef.current;
    if (!forReceipt && done?.value === value && now - done.at < RESCAN_AFTER_MS) {
      done.at = now;
      setScanSeemsStuck(false);
      showBarcodeHint("Already scanned. Move away to scan it again.");
      return;
    }

    // Use normalized barcode for consistent DB lookups
    const normalized = normalizeBarcode(value);

    setBarcodeHint(null);
    setScanSeemsStuck(false);
    showOutline(result.outline);

    // Faster lock: second identical read locks immediately
    if (lastBarcodeValueRef.current === value) {
      // Play barcode lock sound and haptic feedback
      playBarcodeLockSound();
      triggerHaptic("medium");

      if (forReceipt) {
        receiptBarcodeRef.current(value);
      } else {
        startAutoRead(value, result.frameRect);
        dispatch({ type: "BARCODE_LOCKED", value, normalized });
      }

      lastBarcodeValueRef.current = null;
      lastBarcodeSeenAtRef.current = null;
    } else {
      lastBarcodeValueRef.current = value;
      lastBarcodeSeenAtRef.current = Date.now();
    }
  }, [startAutoRead, showOutline, showBarcodeHint]);

  const handlePriceResult = useCallback((result: ScanResult) => {
    // Always capture for ML training (even failed scans) if we have imageData
    if (result.imageData && result.confidence !== undefined && result.confidence < 1.0) {
      // Queue training data capture in background (don't block UI)
      recordTrainingDataAsync({
        imageData: result.imageData,
        detectedPrice: result.kind === "price" ? parseFloat(result.value) || undefined : undefined,
        detectedConfidence: result.confidence,
        correctedPrice: undefined, // Not corrected yet
        userCorrected: false,
        barcode: lastBarcodeValueRef.current || undefined,
        storeId: selectedStoreId ?? undefined,
        scanType: result.kind, // "price", "failed-price-extraction", "empty-ocr", or "error"
        // Full structured label — this is what makes the scan trainable.
        // Captured for failures too: a hard tag the model couldn't read is
        // exactly the example our own model most needs to learn from.
        label: result.label ?? null,
        provider: "groq-qwen-vision",
        latencyMs: result.latencyMs,
      }).catch(err => {
        if (IS_DEV) console.error("[Training Data] Failed to record:", err);
      });
    }

    // Surface any failure to the user — no more silent failures.
    if (result.error) {
      if (phaseRef.current === "scanningPrice") {
        setReadError(result.error);
        reportProblem("reader-failed", "shelf tag", result.error);
      }
      return;
    }

    // Only process successful price results
    if (result.kind !== "price") return;
    if (phaseRef.current !== "scanningPrice") return;

    const now = Date.now();
    const rawText = result.value;

    // Update OCR debug display (only in dev mode)
    if (IS_DEV) {
      const rawOcrText = result.label ? JSON.stringify(result.label) : (typeof result.raw === 'string' ? result.raw : rawText);
      setOcrDebugText(rawOcrText);
      setOcrDebugConfidence(result.confidence ?? null);
      setLastOcrTime(now);
      console.log(`[OCR Debug] label:`, result.label ?? rawText, `| confidence: ${result.confidence ?? 'N/A'}`);
    }

    // Retain the model's raw prediction — paired with the user's confirmed
    // values on save, this becomes a supervised training example.
    lastPredictedLabelRef.current = result.label ?? null;
    lastReadImageRef.current = result.imageData ?? null;

    // Prefer the vision model's structured label (all price forms understood);
    // fall back to regex inference only if no structured label is present.
    let inferred: InferredPriceData | null = result.label ? shelfLabelToInferred(result.label) : null;

    if (!inferred) {
      const priceCents = parsePriceToCents(rawText);
      if (priceCents === null) return;
      inferred = inferPriceBasis(rawText, priceCents);

      // Enhance inferred data with any flat price data from the engine.
      if (result.priceData) {
        if (result.priceData.unitPrice) {
          const unitPriceCents = Math.round(parseFloat(result.priceData.unitPrice) * 10_000) / 100;
          if (!isNaN(unitPriceCents)) {
            inferred.unitPriceCents = unitPriceCents;
            inferred.unitBasis = result.priceData.unitBasis || undefined;
          }
        }
        if (result.priceData.promoText && !inferred.promotionText) {
          inferred.promotionText = result.priceData.promoText;
        }
      }
    }

    // Play price lock confirmation sound and haptic
    playPriceLockSound();
    triggerHaptic("light");

    dispatch({
      type: "PRICE_LOCKED",
      rawText,
      inferred,
    });

    // Show low-light feedback if detected
    if (result.lightingProfile) {
      if (result.lightingProfile.category === "veryDark") {
        if (torchAvailable && !torchOn) {
          addToast({
            type: "info",
            title: "Low light detected",
            message: "Tap the flash button for better results"
          });
        }
      } else if (result.lightingProfile.category === "moderateDark") {
        if (torchAvailable && !torchOn) {
          addToast({
            type: "info",
            title: "Dim lighting",
            message: "Flash available if needed"
          });
        }
      }
    }

    lastPriceValueRef.current = null;
    lastPriceSeenAtRef.current = null;
  }, [addToast, torchAvailable, torchOn, selectedStoreId]);

  // Use the automatic read once the product is known.
  useEffect(() => {
    const pending = autoReadRef.current;
    if (!pending || pending.barcode !== state.barcode) return;
    if (state.phase !== "scanningPrice" && state.phase !== "productNotFound") return;

    let cancelled = false;
    if (state.phase === "scanningPrice") setIsAutoReading(true);

    void pending.result.then(({ label, latencyMs }) => {
      if (cancelled) return;
      setIsAutoReading(false);

      if (state.phase === "productNotFound") {
        if (label) {
          setProductGuess({
            name: label.productName ?? undefined,
            brand: label.brand ?? undefined,
            sizeText: label.sizeText ?? undefined,
          });
        }
        return;
      }

      autoReadRef.current = null; // Used once, so "Back" can re-take the price.
      if (label?.displayPrice == null || label.confidence < AUTO_READ_MIN_CONFIDENCE) return;
      handlePriceResult({
        kind: "price",
        value: String(label.displayPrice),
        confidence: label.confidence,
        timestamp: Date.now(),
        latencyMs,
        imageData: pending.image,
        label,
      });
    });

    return () => {
      cancelled = true;
      setIsAutoReading(false);
    };
  }, [state.phase, state.barcode, handlePriceResult]);

  // ---------- Torch helpers ----------
  const initTorchFromVideo = useCallback(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    const stream = videoEl.srcObject as MediaStream | null;
    if (!stream) return;

    const track = stream.getVideoTracks()[0];
    if (!track) return;

    videoTrackRef.current = track;
    
    // Log camera capabilities for debugging low-light optimizations
    logCameraCapabilities(track);
    
    const anyTrack = track as any;
    const caps = typeof anyTrack.getCapabilities === "function" ? anyTrack.getCapabilities() : {};
    if (caps && "torch" in caps) setTorchAvailable(true);
  }, []);

  const turnTorchOff = useCallback(async () => {
    const track = videoTrackRef.current as any;
    if (!track?.applyConstraints) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: false }] } as any);
    } catch {
      // ignore
    } finally {
      setTorchOn(false);
    }
  }, []);

  // The light is for seeing through the camera, so it goes off once a receipt's
  // photo is taken or a form covers the view.
  const lightForRetakeRef = useRef(false);
  const cameraHidden =
    (state.phase === "scanningReceipt" && !!capturedReceiptImage) ||
    state.phase === "processingReceipt" ||
    state.phase === "reviewingReceipt" ||
    state.phase === "reviewingReceiptItem" ||
    (state.phase === "productNotFound" && addingProduct);
  useEffect(() => {
    if (state.phase !== "scanningReceipt") lightForRetakeRef.current = false;
    if (!cameraHidden || !torchOn) return;
    lightForRetakeRef.current = state.phase === "scanningReceipt";
    void turnTorchOff();
  }, [cameraHidden, torchOn, state.phase, turnTorchOff]);

  const toggleTorch = async () => {
    const track = videoTrackRef.current;
    if (!track) return;

    try {
      if (torchOn) {
        await disableTorch(track);
        setTorchOn(false);
      } else {
        const success = await enableTorch(track);
        if (success) {
          setTorchOn(true);
        } else {
          console.log("Torch not supported on this device");
          setTorchAvailable(false);
        }
      }
    } catch (err) {
      console.error("Torch toggle failed:", err);
      setTorchAvailable(false);
    }
  };

  // ---------- Receipt document detection ----------
  // Initialize document detector
  useEffect(() => {
    documentDetectorRef.current = new DocumentDetector();
    return () => {
      documentDetectorRef.current = null;
      if (receiptDetectionFrameRef.current) {
        cancelAnimationFrame(receiptDetectionFrameRef.current);
      }
    };
  }, []);

  // Draw document bounds overlay on canvas
  const drawReceiptBoundsOverlay = useCallback((bounds: DocumentBounds | null, stabilityProgress: number) => {
    const canvas = receiptOverlayCanvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Match canvas to video display size
    const rect = video.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;

    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!bounds) return;

    // Scale bounds to display size
    const scaleX = rect.width / video.videoWidth;
    const scaleY = rect.height / video.videoHeight;

    const scaledBounds = {
      topLeft: { x: bounds.topLeft.x * scaleX, y: bounds.topLeft.y * scaleY },
      topRight: { x: bounds.topRight.x * scaleX, y: bounds.topRight.y * scaleY },
      bottomRight: { x: bounds.bottomRight.x * scaleX, y: bounds.bottomRight.y * scaleY },
      bottomLeft: { x: bounds.bottomLeft.x * scaleX, y: bounds.bottomLeft.y * scaleY },
    };

    // Draw semi-transparent overlay outside bounds
    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Clear the document area (cut out)
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.moveTo(scaledBounds.topLeft.x, scaledBounds.topLeft.y);
    ctx.lineTo(scaledBounds.topRight.x, scaledBounds.topRight.y);
    ctx.lineTo(scaledBounds.bottomRight.x, scaledBounds.bottomRight.y);
    ctx.lineTo(scaledBounds.bottomLeft.x, scaledBounds.bottomLeft.y);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";

    // Draw bounds outline - white/green to match barcode scanner
    const color = stabilityProgress >= 1
      ? "rgba(74, 222, 128, 1)" // green-400 when stable
      : `rgba(255, 255, 255, ${0.4 + stabilityProgress * 0.4})`; // White, brightening

    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();
    ctx.moveTo(scaledBounds.topLeft.x, scaledBounds.topLeft.y);
    ctx.lineTo(scaledBounds.topRight.x, scaledBounds.topRight.y);
    ctx.lineTo(scaledBounds.bottomRight.x, scaledBounds.bottomRight.y);
    ctx.lineTo(scaledBounds.bottomLeft.x, scaledBounds.bottomLeft.y);
    ctx.closePath();
    ctx.stroke();

    // Draw corner handles
    const handleSize = 20;
    ctx.fillStyle = color;
    [scaledBounds.topLeft, scaledBounds.topRight, scaledBounds.bottomRight, scaledBounds.bottomLeft].forEach((corner) => {
      ctx.beginPath();
      ctx.arc(corner.x, corner.y, handleSize / 2, 0, Math.PI * 2);
      ctx.fill();
    });
  }, []);

  // Capture receipt with detected bounds
  const captureReceiptWithBounds = useCallback((bounds: DocumentBounds | null) => {
    if (!videoRef.current) {
      setIsReceiptCapturing(false);
      return;
    }

    const video = videoRef.current;
    
    // Create a canvas for capture
    if (!trainingCanvasRef.current) {
      trainingCanvasRef.current = document.createElement("canvas");
    }
    const canvas = trainingCanvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setIsReceiptCapturing(false);
      return;
    }

    if (bounds) {
      // Calculate bounding box of the quadrilateral
      const minX = Math.min(bounds.topLeft.x, bounds.bottomLeft.x);
      const maxX = Math.max(bounds.topRight.x, bounds.bottomRight.x);
      const minY = Math.min(bounds.topLeft.y, bounds.topRight.y);
      const maxY = Math.max(bounds.bottomLeft.y, bounds.bottomRight.y);

      const width = maxX - minX;
      const height = maxY - minY;
      const pad = Math.min(width, height) * 0.02;

      canvas.width = Math.round(width + pad * 2);
      canvas.height = Math.round(height + pad * 2);

      ctx.drawImage(
        video,
        Math.max(0, minX - pad),
        Math.max(0, minY - pad),
        width + pad * 2,
        height + pad * 2,
        0,
        0,
        canvas.width,
        canvas.height
      );
    } else {
      // Full frame capture
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0);
    }

    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    setCapturedReceiptImage(dataUrl);
    setIsReceiptCapturing(false);

    // Clear overlay
    const overlayCanvas = receiptOverlayCanvasRef.current;
    if (overlayCanvas) {
      const overlayCtx = overlayCanvas.getContext("2d");
      overlayCtx?.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    }
  }, []);

  // Receipt detection loop - runs when in scanningReceipt phase
  useEffect(() => {
    if (state.phase !== "scanningReceipt" || !receiptAutoMode || capturedReceiptImage || isReceiptCapturing) {
      if (receiptDetectionFrameRef.current) {
        cancelAnimationFrame(receiptDetectionFrameRef.current);
      }
      // Clear overlay when not detecting
      if (state.phase !== "scanningReceipt") {
        const canvas = receiptOverlayCanvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext("2d");
          ctx?.clearRect(0, 0, canvas.width, canvas.height);
        }
      }
      return;
    }

    const detectFrame = () => {
      const video = videoRef.current;
      const detector = documentDetectorRef.current;

      if (!video || !detector || video.readyState < 2) {
        receiptDetectionFrameRef.current = requestAnimationFrame(detectFrame);
        return;
      }

      try {
        const result = detector.detectDocument(video);
        setReceiptDetection(result);

        // Draw overlay
        drawReceiptBoundsOverlay(result.bounds, detector.getStabilityProgress());

        // Auto-capture when stable
        if (result.isStable && !isReceiptCapturing) {
          setIsReceiptCapturing(true);
          // Small delay for visual feedback
          setTimeout(() => {
            captureReceiptWithBounds(result.bounds);
          }, 200);
        }
      } catch (err) {
        console.error("[ScanTab] Receipt detection error:", err);
      }

      receiptDetectionFrameRef.current = requestAnimationFrame(detectFrame);
    };

    receiptDetectionFrameRef.current = requestAnimationFrame(detectFrame);

    return () => {
      if (receiptDetectionFrameRef.current) {
        cancelAnimationFrame(receiptDetectionFrameRef.current);
      }
    };
  }, [state.phase, receiptAutoMode, capturedReceiptImage, isReceiptCapturing, drawReceiptBoundsOverlay, captureReceiptWithBounds]);

  const storeOptions: StoreOption[] = useMemo(() => {
    if (!storesList || !Array.isArray(storesList)) return [];
    // Filter to only show visible locations (not hidden, and kind="location")
    return storesList
      .filter((s) => s.kind === "location" && s.hidden !== true)
      .map((s) => ({
        id: String(s._id),
        name: s.name,
        chainName: s.chainName,
        address: s.address,
        lat: s.lat,
        lng: s.lng,
      }));
  }, [storesList]);

  const knownStores: KnownStore[] = useMemo(
    () => (storesList ?? []).map(({ _id, name, chainName, address, storeNumber, zipCode }) => ({ id: String(_id), name, chainName, address, storeNumber, zipCode })),
    [storesList],
  );

  const availableStores: StoreInfo[] = useMemo(() => {
    return storeOptions.map(s => ({
      id: s.id,
      name: s.name,
      chainName: s.chainName,
    }));
  }, [storeOptions]);

  const currentStore = useMemo(() => {
    return availableStores.find(s => s.id === selectedStoreId) ?? null;
  }, [availableStores, selectedStoreId]);

  const selectedStore = knownStores.find((s) => s.id === selectedStoreId) ?? null;
  const receiptMeta = state.parsedReceipt?.metadata;

  /** The receipt and store the shopper said go together, whatever the receipt says. */
  const [keptStoreFor, setKeptStoreFor] = useState<string | null>(null);
  const storeKept = !!state.parsedReceipt && keptStoreFor === `${state.parsedReceipt.id}:${selectedStoreId}`;
  const storeCheck = useMemo(
    () => (receiptMeta && !storeKept ? checkReceiptStore(receiptMeta, selectedStore, knownStores) : null),
    [receiptMeta, storeKept, selectedStore, knownStores],
  );

  /**
   * Whose shorthand a receipt is written in. "GV" only means Great Value at
   * Walmart, so what's learned is kept per chain, going by the receipt itself.
   */
  const chainKeyFor = useCallback(
    (printedName: string | null | undefined, kept = false) => {
      const picked = selectedStore?.chainName && selectedStore.chainName !== "Unknown" ? selectedStore.chainName : selectedStore?.name;
      return toChainKey(kept ? picked : printedName || picked);
    },
    [selectedStore],
  );

  /** Bumped when a receipt is left, so its result can't turn up in the next one. */
  const receiptRunRef = useRef(0);
  /** What this receipt is kept under on the phone. */
  const draftIdRef = useRef<string | null>(null);
  const [drafts, setDrafts] = useState<ReceiptDraft[]>([]);
  useEffect(() => {
    if (state.phase === "storeSelect") void listDrafts().then(setDrafts);
  }, [state.phase]);

  /** Saved, or thrown away. */
  const closeReceipt = useCallback(() => {
    receiptRunRef.current++;
    if (draftIdRef.current) void dropDraft(draftIdRef.current);
    draftIdRef.current = null;
    dispatch({ type: "RECEIPT_COMPLETE" });
  }, []);

  const throwReceiptAway = useCallback(() => {
    const receipt = state.parsedReceipt;
    if (receipt) {
      reportProblem("left-receipt", receipt.metadata.storeName ?? "receipt", `${state.reviewedReceiptItems?.size ?? 0} of ${receipt.items.length} lines checked`);
    }
    closeReceipt();
  }, [state.parsedReceipt, state.reviewedReceiptItems, closeReceipt]);

  /** Back to the stores, where it's offered again. */
  const finishReceiptLater = useCallback(() => {
    receiptRunRef.current++;
    draftIdRef.current = null;
    dispatch({ type: "END_TRIP" });
  }, []);

  // Keep every step on the phone, in case the app closes.
  useEffect(() => {
    const id = draftIdRef.current;
    const receipt = state.parsedReceipt;
    if (!id || !receipt || !selectedStoreId) return;
    const draft: ReceiptDraft = {
      id,
      savedAt: Date.now(),
      storeId: selectedStoreId,
      storeName: receipt.metadata.storeName || selectedStore?.name || "store",
      receipt,
      reviewed: [...(state.reviewedReceiptItems ?? [])],
      storeKept,
    };
    const timer = window.setTimeout(() => {
      if (draftIdRef.current === id) void keepDraft(draft);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [state.parsedReceipt, state.reviewedReceiptItems, selectedStoreId, selectedStore?.name, storeKept]);

  // Process captured receipt image
  const processReceiptImage = useCallback(async (imageDataUrl: string) => {
    if (!selectedStoreId) return;
    const run = ++receiptRunRef.current;
    const left = () => run !== receiptRunRef.current;

    dispatch({ type: "RECEIPT_CAPTURED", image: imageDataUrl });
    setCapturedReceiptImage(null); // Clear preview

    const id = (draftIdRef.current ??= crypto.randomUUID());
    const storeName = currentStore?.name || "Store";
    void keepDraft({ id, savedAt: Date.now(), storeId: selectedStoreId, storeName, image: imageDataUrl, reviewed: [] });

    try {
      const result = await processReceipt(
        imageDataUrl,
        {
          chainName: currentStore?.chainName || "",
          storeName,
        },
        (step: ProcessingStep, progress: number) => {
          if (!left()) dispatch({ type: "RECEIPT_PROCESSING_UPDATE", step, progress });
        },
        // Lines confirmed at this chain before match straight from our own data.
        (printedName) => createConvexMemoryProvider(convexClient, chainKeyFor(printedName)),
      );

      if (left()) return;
      if (result.items.length === 0) {
        reportProblem("nothing-found", "receipt photo", "no lines read");
        dispatch({ type: "RECEIPT_FAILED", message: "No items showed up in the photo. More light, or a flatter receipt, usually helps." });
        return;
      }

      const unmatched = result.items.filter((i) => !i.matchedProduct);
      if (unmatched.length) {
        reportProblem(
          unmatched.some((i) => i.searchFailed) ? "lookup-failed" : "nothing-found",
          `receipt lines, ${result.metadata.storeName ?? "no store name"}`,
          unmatched.map((i) => i.rawText || i.productName).join(" | "),
        );
      }
      dispatch({ type: "RECEIPT_PARSED", receipt: result });
    } catch (err) {
      if (left()) return;
      console.error("[ScanTab] Receipt processing error:", err);
      reportProblem(navigator.onLine ? "reader-failed" : "no-signal", "receipt photo", err);
      dispatch({ type: "RECEIPT_FAILED", message: err instanceof ReaderError ? err.message : "Something went wrong while reading it." });
    }
  }, [selectedStoreId, currentStore?.chainName, currentStore?.name, convexClient, chainKeyFor]);

  const resumeDraft = (draft: ReceiptDraft) => {
    if (storesList && !knownStores.some((s) => s.id === draft.storeId)) {
      addToast({ type: "info", title: "Pick the store first", message: "The one it was scanned at isn't listed anymore." });
      return;
    }
    draftIdRef.current = draft.id;
    setSelectedStoreId(draft.storeId);
    setCurrent(draft.storeId);
    if (draft.receipt) {
      setKeptStoreFor(draft.storeKept ? `${draft.receipt.id}:${draft.storeId}` : null);
      dispatch({ type: "RECEIPT_RESUMED", receipt: draft.receipt, reviewed: draft.reviewed });
    } else {
      dispatch({ type: "SELECT_STORE" });
      dispatch({ type: "SWITCH_TO_RECEIPT" });
      setCapturedReceiptImage(draft.image ?? null);
    }
  };

  // ---------- Which store, and whether it's been saved before ----------
  const addStoreFromReceipt = useMutation(api.stores.addFromReceipt);
  const [isAddingStore, setIsAddingStore] = useState(false);
  const takeStoreForReceipt = (storeId: string) => {
    setSelectedStoreId(storeId);
    setCurrent(storeId);
    if (state.parsedReceipt) setKeptStoreFor(`${state.parsedReceipt.id}:${storeId}`);
  };
  const addReceiptStore = async () => {
    if (!receiptMeta?.storeName || isAddingStore) return;
    setIsAddingStore(true);
    try {
      const { storeId } = await withTimeout(
        addStoreFromReceipt({
          ownerKey,
          name: receiptMeta.storeName,
          storeNumber: receiptMeta.storeNumber ?? undefined,
          address: receiptMeta.storeAddress ?? undefined,
          city: receiptMeta.city ?? undefined,
          state: receiptMeta.state ?? undefined,
          zipCode: receiptMeta.zipCode ?? undefined,
          phone: receiptMeta.storePhone ?? undefined,
        }),
        12_000,
      );
      takeStoreForReceipt(String(storeId));
    } catch (err) {
      reportProblem("save-failed", "store from a receipt", err);
      addToast({ type: "error", title: "Couldn't add the store", message: "Try again, or choose one from the list." });
    } finally {
      setIsAddingStore(false);
    }
  };

  const wrongStoreRef = useRef<string | null>(null);
  useEffect(() => {
    const id = state.parsedReceipt?.id;
    if (storeCheck?.status !== "differs" || !id || !selectedStore || wrongStoreRef.current === id) return;
    wrongStoreRef.current = id;
    reportProblem("wrong-store", storeCheck.receiptStore, `picked ${selectedStore.name}`);
  }, [storeCheck, selectedStore, state.parsedReceipt?.id]);

  const [earlier, setEarlier] = useState<{ receiptId: string; found: EarlierReceipt; again?: boolean } | null>(null);
  const receiptBatchId = state.parsedReceipt && (earlier?.receiptId === state.parsedReceipt.id && earlier.again && earlier.found.batchId
    ? earlier.found.batchId
    : `receipt-${state.parsedReceipt.id}`);
  const unsettledEarlier = earlier && earlier.receiptId === state.parsedReceipt?.id && !earlier.again ? earlier.found : null;
  const lookedForRef = useRef<string | null>(null);
  useEffect(() => {
    const receipt = state.parsedReceipt;
    if (!receipt || lookedForRef.current === receipt.id) return;
    lookedForRef.current = receipt.id;
    const m = receipt.metadata;
    void withTimeout(
      convexClient.query(api.scans.findSameReceipt, {
        ownerKey,
        chainKey: chainKeyFor(m.storeName),
        receiptDate: m.receiptDate?.getTime(),
        receiptTime: m.receiptTime ?? undefined,
        totalCents: m.total == null ? undefined : Math.round(m.total * 100),
        transactionId: m.transactionId ?? undefined,
        printedReceiptNumber: m.printedReceiptNumber ?? undefined,
        receiptBarcode: m.receiptBarcode ?? undefined,
      }),
      12_000,
    ).then(
      (found) => {
        // One of ours that timed out may have arrived after all. That's this one.
        if (!found || found.batchId === `receipt-${receipt.id}`) return;
        setEarlier({ receiptId: receipt.id, found });
        reportProblem("same-receipt", m.storeName ?? "receipt", found.own ? "their own" : "someone else's");
      },
      (err) => console.warn("[Receipt] couldn't check for an earlier one:", err),
    );
  }, [state.parsedReceipt, convexClient, ownerKey, chainKeyFor]);

  // Confirm receipt capture and start processing
  const confirmReceiptCapture = useCallback(() => {
    if (capturedReceiptImage) {
      processReceiptImage(capturedReceiptImage);
    }
  }, [capturedReceiptImage, processReceiptImage]);

  // Retake receipt photo
  const retakeReceiptPhoto = useCallback(() => {
    setCapturedReceiptImage(null);
    setIsReceiptCapturing(false);
    documentDetectorRef.current?.reset();
    // They had the light on for the first one.
    if (lightForRetakeRef.current && videoTrackRef.current) {
      lightForRetakeRef.current = false;
      void enableTorch(videoTrackRef.current).then(setTorchOn);
    }
  }, []);

  // Rotate receipt image
  const rotateReceiptImage = useCallback(() => {
    if (!capturedReceiptImage) return;
    trainingCanvasRef.current ??= document.createElement("canvas");

    // The picture is replaced each time, so every tap is one quarter turn.
    const img = new window.Image();
    img.onload = () => {
      const canvas = trainingCanvasRef.current!;
      const ctx = canvas.getContext("2d")!;
      canvas.width = img.height;
      canvas.height = img.width;

      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();

      setCapturedReceiptImage(canvas.toDataURL("image/jpeg", 0.9));
    };
    img.src = capturedReceiptImage;
  }, [capturedReceiptImage]);

  // Manual receipt capture (tap button)
  const manualReceiptCapture = useCallback(() => {
    if (receiptDetection?.bounds) {
      captureReceiptWithBounds(receiptDetection.bounds);
    } else {
      captureReceiptWithBounds(null);
    }
  }, [receiptDetection, captureReceiptWithBounds]);

  // Handle gallery selection for receipt
  const handleReceiptGallerySelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // So the same photo can be picked again.
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setCapturedReceiptImage(dataUrl);
    };
    reader.readAsDataURL(file);
  }, []);

  // Search products for receipt item
  const receiptItem =
    state.currentReceiptItemIndex !== undefined
      ? state.parsedReceipt?.items[state.currentReceiptItemIndex]
      : undefined;
  const receiptStoreName = state.parsedReceipt?.metadata.storeName;

  // Results belong to the item they were searched for.
  const receiptSearchRef = useRef(0);
  useEffect(() => {
    receiptSearchRef.current++;
    setReceiptSearchResults([]);
    setReceiptSearchMessage(null);
    setIsReceiptSearching(false);
  }, [receiptItem?.id]);

  const handleReceiptProductSearch = useCallback(async (query: string) => {
    const search = ++receiptSearchRef.current;
    const isCurrent = () => search === receiptSearchRef.current;
    setIsReceiptSearching(true);
    setReceiptSearchResults([]);
    setReceiptSearchMessage(null);

    try {
      const results = await searchProductsForItem(query, {
        brand: receiptItem?.brand,
        storeName: receiptStoreName,
      });
      if (!isCurrent()) return;

      const digits = query.replace(/[\s-]/g, "");
      const barcode = /^\d{8,14}$/.test(digits) ? validateBarcode(digits) : null;
      if (results.length === 0 && receiptItem && barcode?.isValid && barcode.checkDigitValid) {
        // A real barcode nobody has listed yet. It's still enough to save under.
        setReceiptSearchMessage("No product database lists this barcode yet. Pick it, then check the name:");
        setReceiptSearchResults([
          {
            upc: digits,
            name: receiptItem.productName,
            brand: receiptItem.brand ?? undefined,
            nameFrom: "reader",
            matchScore: 1,
            matchReason: "Typed barcode",
          },
        ]);
        return;
      }
      setReceiptSearchResults(results);
      if (results.length === 0) {
        reportProblem("nothing-found", "search on a receipt", query);
        setReceiptSearchMessage(
          barcode
            ? "That number isn't a valid barcode. Check the digits."
            : "Nothing found. Try fewer words, or type the number under the package's barcode.",
        );
      }
    } catch (error) {
      console.error("[ScanTab] Receipt product search error:", error);
      if (!isCurrent()) return;
      reportProblem(navigator.onLine ? "lookup-failed" : "no-signal", "search on a receipt", `${query}: ${error}`);
      setReceiptSearchMessage(
        navigator.onLine
          ? "Not every product database answered, so it may still be there. Try again in a moment."
          : "There's no signal right now. You can still save it by name.",
      );
    } finally {
      if (isCurrent()) setIsReceiptSearching(false);
    }
  }, [receiptItem, receiptStoreName]);

  // An item without a match gets one more look when it's opened. The shop
  // listings take two searches at a time, so a long receipt can't ask for all.
  const lookedAgainRef = useRef<string | null>(null);
  useEffect(() => {
    if (state.phase !== "reviewingReceiptItem") {
      lookedAgainRef.current = null;
      return;
    }
    if (!receiptItem || receiptItem.matchedProduct || receiptItem.packageRead) return;
    if (lookedAgainRef.current === receiptItem.id) return;
    lookedAgainRef.current = receiptItem.id;
    void handleReceiptProductSearch(
      receiptItem.searchQuery || [receiptItem.brand, receiptItem.productName].filter(Boolean).join(" "),
    );
  }, [state.phase, receiptItem, handleReceiptProductSearch]);

  /**
   * Link the open receipt line to the product the shopper chose or scanned.
   * It's only remembered for next time once the receipt is saved, after the
   * second look, so a slip here doesn't come back on every later receipt.
   */
  const linkReceiptItem = useCallback((product: MatchedProduct, scannedBarcode: boolean) => {
    if (!receiptItem) return;
    const before = receiptItem.matchedProduct?.upc;
    dispatch({
      type: "RECEIPT_ITEM_UPDATE",
      itemId: receiptItem.id,
      sameProduct: true,
      updates: {
        matchedProduct: product,
        nameCorrected: false,
        searchFailed: false,
        matchConfidence: product.nameFrom ? "medium" : "high",
        matchMethod: "user_selected",
        scannedBarcode,
        replacedUpc: receiptItem.replacedUpc ?? (before !== product.upc ? before : undefined),
        // A photo of the package stays with it, not with what we took it for.
        photo: before && before !== product.upc && !hasNoBarcode(before) ? undefined : receiptItem.photo,
        checkNote: undefined,
        skipped: false,
        userCorrected: true,
        correctedData: {
          selectedProductUpc: product.upc,
          productName: product.name,
        },
      },
    });
    // A guessed name still has to be checked, so stay on this item.
    if (product.nameFrom === "reader") dispatch({ type: "RECEIPT_ITEM_SCAN_CANCEL" });
    else dispatch({ type: "RECEIPT_ITEM_REVIEWED", itemId: receiptItem.id });
  }, [receiptItem]);

  /**
   * A photo of a receipt line's package. It's saved with the receipt. While we
   * don't know the product for certain, its name is read off the photo too.
   */
  const addReceiptPhoto = useCallback(async (item: ReceiptItem, file: File) => {
    const update = (updates: Partial<ReceiptItem>) =>
      dispatch({ type: "RECEIPT_ITEM_UPDATE", itemId: item.id, updates, sameProduct: true });
    const guess = item.matchedProduct?.nameFrom === "reader" ? item.matchedProduct : null;
    try {
      const photo = await preparePhoto(file);
      update({ photo: { url: photo } });
      const [storageId, read] = await Promise.all([
        withTimeout(generateUploadUrl().then((uploadUrl) => storePhoto(photo, uploadUrl)), 30_000),
        guess || !item.matchedProduct ? readPackage(photo) : null,
      ]);
      update({
        photo: { url: photo, storageId },
        ...(read && { packageRead: read }),
        ...(read && guess && {
          matchedProduct: { ...guess, name: read.name!, brand: read.brand ?? guess.brand, sizeText: read.sizeText ?? guess.sizeText },
        }),
      });
      if (!read && (guess || !item.matchedProduct)) {
        addToast({ type: "info", title: "Photo added", message: "We couldn't read the name on it, so type it in." });
      }
    } catch (err) {
      console.error("[ScanTab] Couldn't add a product photo:", err);
      reportProblem("upload-failed", "product photo on a receipt", err);
      update({ photo: undefined });
      addToast({ type: "error", title: "Photo didn't upload", message: "Try again in a moment." });
    }
  }, [generateUploadUrl, addToast]);

  const [isLinkingBarcode, setIsLinkingBarcode] = useState(false);
  /** Bumped whenever the scan is left, so a slow lookup can't link afterwards. */
  const receiptScanRef = useRef(0);
  useEffect(() => {
    receiptScanRef.current++;
    setIsLinkingBarcode(false);
    lastBarcodeValueRef.current = null;
  }, [state.phase]);

  useEffect(() => {
    receiptBarcodeRef.current = async (barcode) => {
      if (isLinkingBarcode || !receiptItem) return;
      const scan = receiptScanRef.current;
      setIsLinkingBarcode(true);
      const { product, error } = await lookupProduct(barcode);
      if (scan !== receiptScanRef.current) return;
      const upc = normalizeBarcode(barcode);
      if (product) {
        const { name, brand, imageUrl, sizeText, categories } = product;
        linkReceiptItem({ upc, name, brand, imageUrl, sizeText, categories }, true);
        addToast({ type: "success", title: "Matched by barcode", message: name });
        return;
      }
      // Nobody lists it, but the barcode still says which product it is. Keep
      // the name if the shopper has already settled it.
      const known = receiptItem.matchedProduct;
      const settled = known && !known.nameFrom && (hasNoBarcode(known.upc) || normalizeBarcode(known.upc) === upc);
      linkReceiptItem(
        settled ? { ...known, upc } : { upc, name: receiptItem.productName, brand: receiptItem.brand ?? undefined, nameFrom: "reader" },
        true,
      );
      addToast({
        type: "info",
        title: error ? "Couldn't look up the name" : "Barcode not listed yet",
        message: error
          ? "A product database didn't answer. Type the name from the package."
          : "We checked every product database. Type the name from the package.",
      });
    };
  }, [isLinkingBarcode, receiptItem, lookupProduct, linkReceiptItem, addToast]);

  /**
   * Once every line has been dealt with, have the reader compare each match
   * with the photo again. Lines it doubts go back on the list. After a change,
   * only the changed ones are checked.
   */
  useEffect(() => {
    const receipt = state.parsedReceipt;
    if (!receipt || state.phase !== "reviewingReceipt") return;
    if (state.receiptCheck === "checking" || state.receiptCheck === "failed") return;
    if (!receipt.items.every((i) => state.reviewedReceiptItems?.has(i.id))) return;
    const items = uncheckedMatches(receipt.items);
    if (items.length === 0) return;

    dispatch({ type: "RECEIPT_CHECK_START" });
    void (async () => {
      try {
        const image = await resizeImageForVision(receipt.imageDataUrl);
        const checks = await checkMatches(items, image.split(",")[1] ?? image, receipt.metadata.storeName);
        dispatch({ type: "RECEIPT_CHECKED", receiptId: receipt.id, checks, complete: checks.length === items.length });
        for (const { itemId, reason } of checks.filter((c) => c.verdict !== "right")) {
          const item = items.find((i) => i.id === itemId);
          reportProblem("doubted", receipt.metadata.storeName ?? "receipt", `${item?.rawText} → ${item?.matchedProduct?.name}: ${reason}`);
        }
      } catch (err) {
        console.error("[ScanTab] Match check failed:", err);
        dispatch({ type: "RECEIPT_CHECKED", receiptId: receipt.id, checks: [], complete: false });
      }
    })();
  }, [state.phase, state.parsedReceipt, state.reviewedReceiptItems, state.receiptCheck]);

  // ---------- Start / resume barcode scanning ----------
  const ensureBarcodeScannerRunning = useCallback(
    async () => {
      if (!videoRef.current) return;

      try {
        setCameraError(null);

        if (!barcodeEngineRef.current) {
          const engine = createScannerEngine("zxing");
          barcodeEngineRef.current = engine;
          engine.onResult(handleBarcodeResult);
        }

        await barcodeEngineRef.current.start({
          videoElement: videoRef.current,
          kind: "barcode",
          getFocusElement: () => focusBoxRef.current,
          shouldDecode: () => !cameraCoveredRef.current && DECODING_PHASES.has(phaseRef.current),
        });

        initTorchFromVideo();

        // Camera started, phase transition handled by store selection
      } catch (err) {
        console.error("Error starting barcode scanner", err);
        setCameraError(err instanceof Error ? err.message : "Unable to access camera.");
      }
    },
    [handleBarcodeResult, initTorchFromVideo],
  );

  // ---------- Stop scanning when leaving Scan tab ----------
  useEffect(() => {
    if (activeTab !== "scan") {
      priceEngineRef.current?.stop();
      priceEngineRef.current = null;

      barcodeEngineRef.current?.stop();

      if (torchOn) void turnTorchOff();
      return;
    }

    // Only resume camera if we're past the store selection phase
    if (state.phase !== "storeSelect") {
      void ensureBarcodeScannerRunning();
    }
  }, [activeTab, ensureBarcodeScannerRunning, state.phase, torchOn, turnTorchOff]);

  // ---------- Manage price OCR ----------
  useEffect(() => {
    const shouldRunPrice = activeTab === "scan" && state.phase === "scanningPrice";

    if (shouldRunPrice && videoRef.current) {
      if (!priceEngineRef.current) {
        // Vision-LLM shelf-label reader (all devices, capture-button)
        const engine = createScannerEngine("vision-price");
        priceEngineRef.current = engine;
        engine.onResult(handlePriceResult);

        // Check if engine uses capture button mode (Safari/iOS)
        if (engine.useCaptureButton) {
          setUseCaptureButton(true);
          console.log("[ScanTab] Capture button mode enabled for price scanning");
        } else {
          setUseCaptureButton(false);
        }

        engine
          .start({
            videoElement: videoRef.current,
            kind: "price",
            getFocusElement: () => focusBoxRef.current,
          })
          .catch((err) => {
            console.error("Error starting price OCR", err);
          });
      }
    }

    if (priceEngineRef.current instanceof VisionPriceEngine) {
      priceEngineRef.current.setTag({ upc: state.barcode, productName: state.product?.name });
    }

    if (!shouldRunPrice && priceEngineRef.current) {
      priceEngineRef.current.stop();
      priceEngineRef.current = null;
      setUseCaptureButton(false);
      setIsCapturing(false);
    }
  }, [state.phase, state.barcode, state.product?.name, activeTab, handlePriceResult]);

  // ---------- Capture button handler (for Safari/iOS API mode) ----------
  const handleCapturePrice = useCallback(async () => {
    if (!priceEngineRef.current) return;
    if (isCapturing) return;
    
    const engine = priceEngineRef.current;
    if (!engine.captureNow) return;
    
    setIsCapturing(true);
    
    setReadError(null);
    // Haptic feedback for button press
    triggerHaptic("light");
    
    try {
      const started = await engine.captureNow();
      if (!started) {
        console.log("[ScanTab] Capture already in progress");
      }
    } catch (err) {
      console.error("[ScanTab] Capture error:", err);
    } finally {
      // Brief delay before allowing next capture
      setTimeout(() => setIsCapturing(false), 500);
    }
  }, [isCapturing]);

  // ---------- Cleanup ----------
  useEffect(() => {
    return () => {
      barcodeEngineRef.current?.stop();
      priceEngineRef.current?.stop();
      void turnTorchOff();
    };
  }, [turnTorchOff]);

  // ---------- UI helpers ----------
  const handleSelectStore = (storeId: string) => {
    setSelectedStoreId(storeId);
    setCurrent(storeId);
    dispatch({ type: "SELECT_STORE" });
    // Start camera after store is selected
    void ensureBarcodeScannerRunning();
  };

  const endTrip = () => {
    priceEngineRef.current?.stop();
    priceEngineRef.current = null;
    barcodeEngineRef.current?.stop();
    barcodeEngineRef.current = null;
    if (torchOn) void turnTorchOff();
    
    dispatch({ type: "END_TRIP" });
    lastBarcodeValueRef.current = null;
    lastBarcodeSeenAtRef.current = null;
    lastPriceValueRef.current = null;
    lastPriceSeenAtRef.current = null;
    setEditedPriceCents(null);
    setEditedPriceBasis(null);
    setDealRemoved(false);
    setIsStoreBrand(false);
  };

  const resetAll = () => {
    if (lastSeenRef.current?.value === state.barcode) doneBarcodeRef.current = lastSeenRef.current;
    dispatch({ type: "RESET" });
    lastBarcodeValueRef.current = null;
    lastBarcodeSeenAtRef.current = null;
    lastPriceValueRef.current = null;
    lastPriceSeenAtRef.current = null;
    setEditedPriceCents(null);
    setEditedPriceBasis(null);
    setDealRemoved(false);
    setIsStoreBrand(false);
    setEvidencePhoto(null);
    setShowProductPicker(false);
  };

  /**
   * Push the attached shelf-tag photo into Convex storage.
   *
   * A failed upload must not cost the shopper their price, so this degrades to
   * saving without evidence rather than aborting the save.
   */
  const uploadEvidencePhoto = async (): Promise<Id<"_storage"> | undefined> => {
    if (!evidencePhoto) return undefined;
    try {
      const uploadUrl = await withTimeout(generateUploadUrl(), 8_000);
      const res = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": evidencePhoto.type },
        body: evidencePhoto,
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`Upload failed (${res.status})`);
      const { storageId } = await res.json();
      return storageId as Id<"_storage">;
    } catch (err) {
      console.error("[ScanTab] Evidence photo upload failed:", err);
      reportProblem("upload-failed", "shelf tag photo", err);
      addToast({
        type: "warning",
        title: "Photo didn't upload",
        message: "The price is kept without it.",
      });
      return undefined;
    }
  };

  const backToBarcode = () => {
    priceEngineRef.current?.stop();
    priceEngineRef.current = null;

    dispatch({ type: "BACK" });
    lastBarcodeValueRef.current = null;
    lastBarcodeSeenAtRef.current = null;
    lastPriceValueRef.current = null;
    lastPriceSeenAtRef.current = null;
  };

  // ---------- Manual barcode entry handler ----------
  const handleManualBarcodeSubmit = useCallback(() => {
    const input = manualBarcodeInput.trim();
    if (!input) {
      setManualBarcodeError("Please enter a barcode");
      return;
    }

    // Validate the barcode
    const validation = validateBarcode(input);
    if (!validation.isValid) {
      setManualBarcodeError(validation.error || "Invalid barcode format");
      return;
    }

    // Clear state and proceed
    const normalized = normalizeBarcode(input);
    setShowManualBarcodeEntry(false);
    setManualBarcodeInput("");
    setManualBarcodeError(null);

    // Play sound feedback
    playBarcodeLockSound();
    triggerHaptic("medium");

    // Dispatch the barcode locked event
    dispatch({ type: "BARCODE_LOCKED", value: input, normalized });
  }, [manualBarcodeInput]);

  // ---------- Convert stores to UI format ----------
  // ---------- Price data for the sheet ----------
  const priceData: PriceData = useMemo(() => {
    const inferred = state.inferredPrice;
    if (!inferred) {
      return {
        priceCents: 0,
        priceBasis: "each" as PriceBasis,
      };
    }
    return {
      priceCents: editedPriceCents ?? inferred.displayPriceCents,
      priceBasis: editedPriceBasis ?? inferred.priceBasis,
      unitPriceCents: inferred.unitPriceCents,
      unitBasis: inferred.unitBasis,
      // A price typed in at or below the sale price means the sale was misread.
      ...(!dealRemoved && (editedPriceCents ?? Infinity) > (inferred.promotionEffectiveCents ?? 0) && {
        promotionText: inferred.promotionText,
        promotionEffectiveCents: inferred.promotionEffectiveCents,
        promotion: inferred.promotion,
      }),
      sizeText: inferred.tagDetails?.sizeText ?? inferred.tagDetails?.sizeAlternatives?.join(" or "),
      sizeMin: inferred.sizeMin,
      sizeMax: inferred.sizeMax,
      sizeUnit: inferred.sizeUnit,
    };
  }, [state.inferredPrice, editedPriceCents, editedPriceBasis, dealRemoved]);

  // ---------- Product match from lookup or state ----------
  const productMatch: ProductMatch | null = useMemo(() => {
    // Use product from state (set during lookup)
    const product = state.product;
    if (product) {
      return {
        id: product.id,
        name: product.name,
        brand: product.brand,
        sizeText: product.sizeText,
        imageUrl: product.imageUrl,
        upc: product.upc,
        isStoreBrand: isStoreBrand || product.brand?.toLowerCase().includes('publix') || product.brand?.toLowerCase().includes('great value'),
      };
    }
    
    // Fallback during lookup phase
    if (!state.barcode) return null;
    return {
      id: state.barcode,
      name: `Product (UPC ${state.barcode})`,
      upc: state.barcode,
      isStoreBrand,
    };
  }, [state.product, state.barcode, isStoreBrand]);

  // ---------- Validation helper (Priority 2: specific errors) ----------
  const validateScanData = (): { valid: boolean; message?: string } => {
    const missing: string[] = [];
    
    if (!state.barcode) missing.push("product barcode");
    if (!selectedStoreId) missing.push("store selection");
    if (priceData.priceCents === 0) missing.push("price (enter manually if OCR failed)");
    
    if (missing.length > 0) {
      return {
        valid: false,
        message: `Missing: ${missing.join(", ")}`,
      };
    }
    return { valid: true };
  };

  // ---------- Photo kept with a saved price ----------
  /**
   * The photo the price was read from. By the time someone taps save the phone
   * has usually moved, so the live view would pair the price with the wrong
   * picture, and could catch people nearby.
   */
  const lastReadPhoto = useCallback((): HTMLCanvasElement | null => {
    const image = lastReadImageRef.current;
    if (!image) return null;
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext("2d")?.putImageData(image, 0, 0);
    return canvas;
  }, []);

  // ---------- Training data recording (non-blocking, happens in background) ----------
  const recordTrainingFromCapture = useCallback((
    capturedCanvas: HTMLCanvasElement | null,
    detectedPrice: number | undefined,
    confirmedPrice: number,
    barcode: string | undefined
  ) => {
    if (!capturedCanvas) {
      if (IS_DEV) console.warn("[ScanTab Training] No captured frame to record");
      return;
    }

    if (IS_DEV) {
      console.log("[ScanTab Training] Queueing async training data upload (deferred encoding)...", {
        confirmedPrice,
        barcode,
      });
    }

    // OPTIMIZATION: Create deferred record (canvas stored, not encoded yet)
    // This saves ~100-200ms on the UI thread
    const deferredRecord = createDeferredTrainingScanRecord({
      capturedImage: capturedCanvas,
      detectedPrice,
      detectedConfidence: state.inferredPrice?.confidence === "high" ? 0.9
        : state.inferredPrice?.confidence === "medium" ? 0.7
        : 0.5,
      correctedPrice: confirmedPrice,
      storeId: selectedStoreId || undefined,
      barcode,
      inferredPrice: state.inferredPrice,
    });

    // GOLD LABEL: what the user actually confirmed, in the same schema the
    // model predicts. Paired with the model's original prediction
    // (lastPredictedLabelRef) this yields a supervised training example.
    const predictedLabel = lastPredictedLabelRef.current;
    const correctedLabel = state.inferredPrice
      ? inferredToShelfLabel(
          {
            ...state.inferredPrice,
            displayPriceCents: priceData.priceCents,
            priceBasis: priceData.priceBasis,
            promotionText: priceData.promotionText,
            promotionEffectiveCents: priceData.promotionEffectiveCents,
          },
          predictedLabel ?? undefined,
        )
      : null;

    if (!deferredRecord) {
      if (IS_DEV) console.warn("[ScanTab Training] Failed to create deferred training record");
      return;
    }

    // Queue async upload in background (doesn't block UI)
    // Encoding to base64 happens here, not on UI thread
    setTimeout(() => {
      // Now encode to base64 (expensive operation, but in background)
      const baseRecord = finalizeTrainingScanRecord(deferredRecord);

      // Attach the full predicted + corrected labels so this row is a real
      // (image → structured label) training pair, not just a scalar price.
      const finalizedRecord = {
        ...baseRecord,
        label: predictedLabel ?? undefined,
        correctedLabel: correctedLabel ?? undefined,
        correctedFields: diffShelfLabels(predictedLabel, correctedLabel),
        scanType: "price",
        provider: "groq-qwen-vision",
      };

      if (IS_DEV) {
        console.log("[ScanTab Training] Sending to API...", {
          imageSize: finalizedRecord.imageBase64.length,
          userCorrected: finalizedRecord.userCorrected,
          correctedFields: finalizedRecord.correctedFields,
        });
      }

      recordTrainingData(finalizedRecord).then((success) => {
        if (IS_DEV) {
          if (success) {
            console.log("✅ [ScanTab Training] Training data recorded successfully");
          } else {
            console.warn("⚠️  [ScanTab Training] Failed to record training data");
          }
        }
      });
    }, 0);
  }, [state.inferredPrice, priceData, selectedStoreId]);

  // ---------- Receipt save ----------
  /**
   * Persist a reviewed receipt: the receipt record itself, a price
   * observation per matched item, and the learning signals.
   *
   * Previously this was a "Coming soon" stub — the app could parse and review
   * a receipt and then dropped everything on the floor.
   */
  const handleSaveReceipt = useCallback(async () => {
    const receipt = state.parsedReceipt;
    if (!receipt) return;

    if (!selectedStoreId) {
      addToast({ type: "error", title: "Pick a store", message: "Choose which store this receipt is from." });
      return;
    }
    if (isSaving || storeCheck?.status === "differs" || unsettledEarlier) return;

    // Only save lines the user left matched and didn't skip. An unmatched or
    // skipped line is deliberately dropped rather than guessed at.
    const saveable = receipt.items.flatMap((item) => {
      const price = receiptUnitPrice(item);
      return !item.skipped && item.matchedProduct?.upc && price ? [{ item, price }] : [];
    });

    if (saveable.length === 0) {
      addToast({
        type: "error",
        title: "Nothing to save",
        message: "No items are matched to a product yet.",
      });
      return;
    }

    setIsSaving(true);
    const m = receipt.metadata;
    const chainKey = chainKeyFor(m.storeName, storeKept);
    const toCents = (n: number | null | undefined) =>
      n == null || !Number.isFinite(n) ? undefined : Math.round(n * 100);

    try {
      const result = await withTimeout(confirmReceiptScan({
        ownerKey: ownerKey || "anon",
        storeId: selectedStoreId as Id<"stores">,
        // The same receipt sent twice, after a lost signal, only counts once.
        batchId: receiptBatchId!,
        receiptDate: m.receiptDate?.getTime(),
        items: saveable.map(({ item: i, price }) => ({
          upc: normalizeBarcode(i.matchedProduct!.upc),
          productName: i.matchedProduct?.name || i.productName,
          productBrand: i.matchedProduct?.brand,
          productSizeText: i.matchedProduct?.sizeText ?? price.sizeText,
          // Everything the listing said, so it's never looked up again.
          imageUrl: i.matchedProduct?.imageUrl?.startsWith("http") ? i.matchedProduct.imageUrl : undefined,
          categories: i.matchedProduct?.categories,
          nameCorrected: i.nameCorrected || undefined,
          photoStorageId: i.photo?.storageId as Id<"_storage"> | undefined,
          ...price,
          quantity: i.quantity,
          matchConfidence: i.matchConfidence,
          matchMethod: i.matchMethod,
        })),
        receiptMeta: {
          storeName: m.storeName ?? undefined,
          storeNumber: m.storeNumber ?? undefined,
          storeAddress: m.storeAddress ?? undefined,
          city: m.city ?? undefined,
          state: m.state ?? undefined,
          zipCode: m.zipCode ?? undefined,
          chainKey,
          receiptTime: m.receiptTime ?? undefined,
          printedReceiptNumber: m.printedReceiptNumber ?? undefined,
          transactionId: m.transactionId ?? undefined,
          receiptBarcode: m.receiptBarcode ?? undefined,
          laneNumber: m.laneNumber ?? undefined,
          storePhone: m.storePhone ?? undefined,
          lines: receiptLines(receipt.items),
          subtotalCents: toCents(m.subtotal),
          taxCents: toCents(m.taxTotal),
          totalCents: toCents(m.total),
          totalSavingsCents: toCents(m.totalSavings),
          paymentMethod: m.paymentMethod ?? undefined,
          itemCountPrinted: m.itemCountPrinted ?? undefined,
          itemCountParsed: countUnits(receipt.items),
          captureMode: "live",
          ocrEngine: receipt.ocrEngine,
          llmModel: receipt.llmModel,
          overallConfidence: receipt.overallConfidence,
          parseWarnings: receipt.parseWarnings,
        },
      }), 25_000);

      // ── Teach the system (best effort; never block the save) ──────────
      // Every confirmed line becomes a supervised training row AND a memory
      // entry, so the next receipt at this chain resolves it instantly.
      void recordReceiptLines({
        chainKey,
        lines: receipt.items
          .filter((i) => !i.skipped)
          .map((i) => ({
            rawText: i.rawText || i.productName,
            normalized: normalizeShorthand(i.rawText || i.productName).key,
            predictedName: i.productName,
            predictedUpc: i.replacedUpc ?? i.matchedProduct?.upc,
            confirmedUpc: i.matchedProduct?.upc,
            confirmedName: i.matchedProduct?.name,
            userCorrected: i.userCorrected,
            predictedConfidence:
              i.matchConfidence === "high" ? 0.9 : i.matchConfidence === "medium" ? 0.6 : 0.3,
            matchMethod: i.matchMethod,
            quantity: i.quantity,
            unitPrice: i.unitPrice ?? undefined,
            totalPrice: i.totalPrice,
          }))
          .filter((l) => l.normalized.length > 0),
      }).catch((err) => {
        if (IS_DEV) console.warn("[Receipt] training capture failed:", err);
      });

      const memory = createConvexMemoryProvider(convexClient, chainKey);
      for (const { item } of saveable) {
        if (item.replacedUpc || item.nameCorrected || item.correctedData?.price !== undefined) {
          const { matchedProduct: now } = item;
          reportProblem("corrected", chainKey, `${item.rawText} → ${now?.name} (${now?.upc})${item.replacedUpc ? `, was ${item.replacedUpc}` : ""}${item.correctedData?.price !== undefined ? ", price changed" : ""}`);
        }
        void learnFromConfirmation(memory, {
          rawText: item.rawText || item.productName,
          upc: item.matchedProduct!.upc,
          displayName: item.matchedProduct?.name,
          replacedUpc: item.replacedUpc,
        });
      }

      // Lines the shopper said were wrong and never matched to anything else.
      for (const item of receipt.items) {
        const { key: normalized, isEmpty } = normalizeShorthand(item.rawText || item.productName);
        if (item.matchedProduct || !item.replacedUpc || isEmpty) continue;
        void memory.recordRejection?.({ normalized, rejectedUpc: item.replacedUpc }).catch((err) => {
          if (IS_DEV) console.warn("[Receipt] couldn't record a wrong match:", err);
        });
      }

      playSaveSuccessSound();
      triggerHaptic("success");

      // The receipt's own item tally is objective evidence of a missed line.
      if (result?.countMismatch) {
        addToast({
          type: "info",
          title: `Saved ${result.savedCount} items`,
          message: `Receipt says ${m.itemCountPrinted} items but we read ${countUnits(receipt.items)}. Some lines may have been missed.`,
        });
      } else {
        addToast({
          type: "success",
          title: `Saved ${result?.savedCount ?? saveable.length} items`,
          message: "Thanks for keeping prices fresh 🙏",
        });
      }

      closeReceipt();
    } catch (err) {
      console.error("[Receipt] save failed:", err);
      reportProblem(err instanceof TimeoutError ? "no-signal" : "save-failed", "receipt", err);
      addToast({
        type: "error",
        title: err instanceof TimeoutError ? "No signal to save it" : "It didn't save",
        message: "Your receipt is kept on this phone. Tap save again when you're back online.",
      });
    } finally {
      setIsSaving(false);
    }
  }, [
    state.parsedReceipt,
    selectedStoreId,
    isSaving,
    ownerKey,
    storeCheck,
    storeKept,
    unsettledEarlier,
    receiptBatchId,
    chainKeyFor,
    convexClient,
    confirmReceiptScan,
    recordReceiptLines,
    closeReceipt,
    addToast,
  ]);

  // ---------- Save handlers ----------
  /** What we know about the product, for one that's new to the database. */
  const productForSave = () => {
    const tag = state.inferredPrice?.tagDetails;
    const found = state.product;
    // A tag that covers two sizes doesn't say which one this is.
    const oneSize = priceData.sizeMin !== undefined && priceData.sizeMin === priceData.sizeMax;
    return {
      productName: found?.name ?? tag?.productName,
      productBrand: found?.brand ?? tag?.brand,
      productSizeText: found?.sizeText ?? (oneSize ? tag?.sizeText : undefined),
    };
  };

  const saveShelfPrice = async (basket?: { quantity: number; estimatedWeight?: number }) => {
    const validation = validateScanData();
    if (!validation.valid) {
      addToast({
        type: "error",
        title: "Cannot save price",
        message: validation.message,
      });
      return;
    }

    setIsSaving(true);
    try {
      setCurrent(selectedStoreId!);

      // Upload evidence photo first when one is attached — it's the only part
      // of the save that needs a round-trip before the mutation can reference it.
      const evidenceStorageId = await uploadEvidencePhoto();

      // Kept on the phone first, so there's no need to wait for the network.
      const sent = savePrice(sendPrice, {
        ownerKey,
        evidenceStorageId,
        // The shopper may have picked another product than the barcode's.
        upc: state.product?.upc ? normalizeBarcode(state.product.upc) : state.normalizedBarcode || state.barcode!,
        storeId: selectedStoreId as Id<"stores">,
        priceCents: priceData.priceCents,
        priceBasis: priceData.priceBasis,
        unitPriceCents: priceData.unitPriceCents,
        unitBasis: priceData.unitBasis,
        sizeMin: priceData.sizeMin,
        sizeMax: priceData.sizeMax,
        sizeUnit: priceData.sizeUnit,
        promotionText: priceData.promotionText,
        promotionEffectiveCents: priceData.promotionEffectiveCents,
        promotion: priceData.promotion,
        tagDetails: state.inferredPrice?.tagDetails,
        ...productForSave(),
        matchConfidence: state.inferredPrice?.confidence ?? "medium",
        matchMethod: "shelf_tag",
        isStoreBrand,
        addToBasket: !!basket,
        ...basket,
      });
      void sent.then((result) => {
        if (result === "saved") return;
        reportProblem(result === "waiting" ? "no-signal" : "save-failed", "shelf price");
        addToast(
          result === "waiting"
            ? { type: "info", title: "No signal yet", message: "That price is kept on this phone and will be sent later." }
            : { type: "error", title: "That price didn't save", message: "Please scan it again." },
        );
      });

      playSaveSuccessSound();
      triggerHaptic("success");

      recordTrainingFromCapture(
        lastReadPhoto(),
        state.inferredPrice?.displayPriceCents ? state.inferredPrice.displayPriceCents / 100 : undefined,
        priceData.priceCents / 100,
        state.barcode
      );
      if (editedPriceCents !== null && state.inferredPrice?.displayPriceCents) {
        reportProblem("corrected", "shelf tag price", `read ${state.inferredPrice.displayPriceCents}, typed ${editedPriceCents}`);
      }

      if (navigator.onLine) {
        addToast(
          basket
            ? { type: "success", title: "Added to basket!", message: `${basket.quantity}${basket.estimatedWeight ? ` ${priceData.priceBasis}` : ""} added` }
            : { type: "success", title: "Price saved!", message: "Thanks for keeping prices fresh 🙏" },
        );
      }

      if (basket) setActiveTab("basket");
      resetAll();
    } catch (err) {
      console.error("UI error:", err);
      reportProblem("save-failed", "shelf price", err);
      addToast({ type: "error", title: "That price didn't save", message: "Try again." });
    } finally {
      setIsSaving(false); // Allow next save immediately
    }
  };

  const handleSavePrice = () => saveShelfPrice();
  const handleSaveAndAddToBasket = (quantity: number, estimatedWeight?: number) => saveShelfPrice({ quantity, estimatedWeight });

  /** Goes on without the reader. */
  const typeThePrice = () => {
    dispatch({
      type: "PRICE_LOCKED",
      rawText: "",
      inferred: { displayPriceCents: 0, priceBasis: "each", confidence: "low", isVariableWeight: false, inferenceReason: "Change it if this is sold by weight." },
    });
    setDetailsOpen(true);
  };

  // ---------- UI State ----------
  const statusText = useMemo(() => {
    switch (state.phase) {
      case "storeSelect":
        return "Select a store to start scanning";
      case "scanningBarcode":
        return "Fit the shelf tag in the box, about 6–8 inches away";
      // Receipt phases
      case "scanningReceipt":
        if (capturedReceiptImage) return "Review your capture";
        if (isReceiptCapturing) return "Capturing...";
        if (!receiptAutoMode) return "Position receipt and tap to capture";
        if (receiptDetection?.detected) {
          if (receiptDetection.isStable) return "Hold steady...";
          const progress = Math.round((documentDetectorRef.current?.getStabilityProgress() || 0) * 100);
          return `Document detected • ${progress}%`;
        }
        return "Position receipt in frame";
      case "processingReceipt":
        return `Processing receipt...`;
      case "reviewingReceipt":
        return "Review extracted items";
      case "reviewingReceiptItem":
        return "Match product";
      default:
        return "";
    }
  }, [state.phase, capturedReceiptImage, isReceiptCapturing, receiptAutoMode, receiptDetection]);

  const toggleSound = () => {
    setSoundMuted(!muted);
    setMuted(!muted);
    if (muted) playBarcodeLockSound(); // Now on, so let them hear it.
  };

  // ---------- The card over the camera ----------
  const card = ((): ScanCardProps | null => {
    const product = {
      title: productMatch?.name ?? "",
      subtitle: [productMatch?.brand, productMatch?.sizeText].filter(Boolean).join(" · ") || undefined,
      imageUrl: productMatch?.imageUrl,
      onAddPhoto: state.product ? (file: File) => void handleProductPhoto(file) : undefined,
      addingPhoto: addingProductPhoto,
      loading: false,
      onDismiss: resetAll,
    };
    switch (state.phase) {
      case "lookingUpProduct":
        return { loading: true, title: "Looking up product", onDismiss: resetAll };
      case "productNotFound":
        return {
          ...product,
          title: productGuess?.name || "New product",
          subtitle: productGuess?.brand || `Barcode ${state.barcode}`,
          message: state.productLookupError
            ? "We couldn't look it up. The signal or a product database may be down."
            : "Not in OpenAisle yet.",
          onAddPhoto: (file: File) => {
            setNewProductPhoto(file);
            setAddingProduct(true);
          },
          ...(state.productLookupError
            ? {
                action: { label: "Try again", icon: <RotateCcw />, onClick: () => dispatch({ type: "RETRY_LOOKUP" }) },
                secondary: { label: "Name it myself", onClick: () => setAddingProduct(true) },
              }
            : { action: { label: "Add this product", icon: <Plus />, onClick: () => setAddingProduct(true) } }),
        };
      case "scanningPrice": {
        const busy = isCapturing || isAutoReading;
        return {
          ...product,
          message: busy ? "Looking for the price…" : readError ?? "Now fit its shelf tag in the box.",
          action: useCaptureButton
            ? {
                label: busy ? "Reading price…" : readError ? "Try again" : "Read the price",
                icon: <Camera />,
                busy,
                onClick: () => void handleCapturePrice(),
              }
            : undefined,
          secondary: busy ? undefined : { label: "Type the price", onClick: typeThePrice },
        };
      }
      case "confirm": {
        const known = priceData.priceCents > 0;
        // An edit on the sheet settles any doubt about what was read.
        const sure = known && (state.inferredPrice?.confidence === "high" || editedPriceCents !== null || editedPriceBasis !== null);
        const openDetails = () => setDetailsOpen(true);
        return {
          ...product,
          price: known
            ? {
                amount: `$${(priceData.priceCents / 100).toFixed(2)}`,
                detail: [
                  formatPriceBasis(priceData.priceBasis),
                  priceData.unitPriceCents &&
                    priceData.unitBasis &&
                    formatUnitPrice(priceData.unitPriceCents, priceData.unitBasis),
                ]
                  .filter(Boolean)
                  .join(" · "),
                deal: <DealLine price={priceData} className="text-sm" />,
                sure,
              }
            : undefined,
          message: known ? undefined : "Couldn't read the price.",
          action: sure
            ? { label: "Save price", icon: <Check />, busy: isSaving, onClick: () => void handleSavePrice() }
            : { label: known ? "Check the price" : "Type the price", onClick: openDetails },
          onOpen: openDetails,
        };
      }
      default:
        return null;
    }
  })();

  const inReceipt =
    state.phase === "scanningReceipt" ||
    state.phase === "processingReceipt" ||
    state.phase === "reviewingReceipt" ||
    state.phase === "reviewingReceiptItem";
  const storeName =
    (currentStore?.chainName !== "Unknown" && currentStore?.chainName) || currentStore?.name || "Store";

  // Handle manual product submission
  const handleManualProductSubmit = useCallback((product: {
    id: string;
    upc: string;
    name: string;
    brand?: string;
    sizeText?: string;
    imageUrl?: string;
    source: "database";
  }) => {
    dispatch({ 
      type: "MANUAL_PRODUCT_SUBMITTED", 
      product: {
        ...product,
        source: "database" as const,
      }
    });
    setShowManualBarcodeEntry(false);
  }, []);

  return (
    <>
      {/* Store Selection Screen - Map-first view with bottom sheet */}
      {state.phase === "storeSelect" && (
        <StoreMapSelect
          stores={storeOptions}
          lastStoreId={currentStoreId}
          onSelectStore={handleSelectStore}
          unfinished={drafts.map((draft) => ({
            id: draft.id,
            title: draft.receipt ? `Finish your ${draft.storeName} receipt` : `Read your ${draft.storeName} receipt`,
            detail: draft.receipt ? `${draft.reviewed.length} of ${draft.receipt.items.length} items checked` : "The photo is ready",
            onOpen: () => resumeDraft(draft),
            onDiscard: () => {
              setDrafts((all) => all.filter((d) => d.id !== draft.id));
              void dropDraft(draft.id);
            },
          }))}
        />
      )}

      {/* Manual Product Entry - shown when product not found */}
      {state.phase === "productNotFound" && addingProduct && state.barcode && (
        <ManualProductEntry
          barcode={state.normalizedBarcode ?? state.barcode}
          onSubmit={handleManualProductSubmit}
          onCancel={backToBarcode}
          suggestion={productGuess}
          initialPhoto={newProductPhoto}
          ownerKey={ownerKey}
        />
      )}

      {/* Manual Barcode Entry Modal */}
      {showManualBarcodeEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="bg-zinc-900 rounded-2xl p-6 w-[90%] max-w-sm mx-4 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white">Enter Barcode</h2>
              <button
                type="button"
                onClick={() => {
                  setShowManualBarcodeEntry(false);
                  setManualBarcodeInput("");
                  setManualBarcodeError(null);
                }}
                className="-mr-2 flex size-11 items-center justify-center rounded-lg hover:bg-white/10 transition-colors"
                aria-label="Close"
              >
                <X className="size-5 text-white/70" />
              </button>
            </div>
            
            <p className="text-white/60 text-sm mb-4">
              Enter the barcode number from the product package (UPC or EAN).
            </p>
            
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={manualBarcodeInput}
              onChange={(e) => {
                // Only allow digits
                const value = e.target.value.replace(/\D/g, '');
                setManualBarcodeInput(value);
                setManualBarcodeError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleManualBarcodeSubmit();
                }
              }}
              placeholder="e.g., 012345678905"
              className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-lg tracking-wider"
              autoFocus
            />
            
            {manualBarcodeError && (
              <p className="text-red-400 text-sm mt-2">{manualBarcodeError}</p>
            )}
            
            <div className="flex gap-3 mt-6">
              <button
                type="button"
                onClick={() => {
                  setShowManualBarcodeEntry(false);
                  setManualBarcodeInput("");
                  setManualBarcodeError(null);
                }}
                className="flex-1 px-4 py-3 bg-zinc-800 text-white rounded-xl hover:bg-zinc-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleManualBarcodeSubmit}
                disabled={!manualBarcodeInput.trim()}
                className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-500 disabled:opacity-50 disabled:hover:bg-blue-600 transition-colors font-medium"
              >
                Look Up
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Camera View - shown during active scanning (not during manual entry) */}
      {state.phase !== "storeSelect" && !(state.phase === "productNotFound" && addingProduct) && (
        <main className="relative h-full w-full overflow-hidden bg-black text-white">
          {/* Fullscreen camera */}
          <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover bg-black" autoPlay muted playsInline />

          {/* Receipt document detection overlay - renders bounds on top of camera */}
          {state.phase === "scanningReceipt" && !capturedReceiptImage && (
            <canvas
              ref={receiptOverlayCanvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />
          )}

          {/* Captured receipt image preview */}
          {state.phase === "scanningReceipt" && capturedReceiptImage && (
            <div className="absolute inset-0 flex items-center justify-center bg-black z-10">
              <img
                src={capturedReceiptImage}
                alt="Captured receipt"
                className="max-w-full max-h-full object-contain"
              />
            </div>
          )}

          {/* Receipt processing overlay */}
          {state.phase === "processingReceipt" && state.receiptProcessingStep && (
            <div className="absolute inset-0 z-20">
              <ReceiptProcessing
                step={state.receiptProcessingStep}
                progress={state.receiptProcessingProgress || 0}
                error={state.receiptError}
                onRetry={() => state.receiptImage && void processReceiptImage(state.receiptImage)}
                onRetake={() => {
                  receiptRunRef.current++;
                  documentDetectorRef.current?.reset();
                  dispatch({ type: "RECEIPT_RETAKE" });
                }}
                onCancel={state.receiptError ? finishReceiptLater : closeReceipt}
                className="h-full"
              />
            </div>
          )}

          {/* Receipt review overlay */}
          {state.phase === "reviewingReceipt" && state.parsedReceipt && (
            <div className="absolute inset-0 z-20 bg-white text-black">
              <ReceiptItemsGrid
                items={state.parsedReceipt.items}
                metadata={state.parsedReceipt.metadata}
                currentReviewIndex={state.currentReceiptItemIndex || 0}
                reviewedItems={state.reviewedReceiptItems || new Set()}
                onSelectItem={(index: number) => dispatch({ type: "RECEIPT_ITEM_SELECT", index })}
                onConfirmItem={(id: string) => {
                  const confirmed = state.parsedReceipt?.items.find((i) => i.id === id);
                  if (!confirmed?.matchedProduct?.upc || confirmed.matchedProduct.nameFrom === "reader") return;
                  dispatch({ type: "RECEIPT_ITEM_REVIEWED", itemId: id });
                }}
                onSkipItem={(id: string) => {
                  dispatch({ type: "RECEIPT_ITEM_UPDATE", itemId: id, updates: { skipped: true } });
                  dispatch({ type: "RECEIPT_ITEM_REVIEWED", itemId: id });
                }}
                onConfirmAll={() => { void handleSaveReceipt(); }}
                onLeave={throwReceiptAway}
                onFinishLater={finishReceiptLater}
                isSaving={isSaving}
                blocked={unsettledEarlier ? "Already saved. Check the top" : storeCheck?.status === "differs" ? "Choose the store first" : undefined}
                notices={
                  unsettledEarlier ? (
                    <SameReceiptNotice
                      earlier={unsettledEarlier}
                      onLeave={closeReceipt}
                      onSaveAgain={() => setEarlier((e) => e && { ...e, again: true })}
                    />
                  ) : storeCheck?.status === "differs" && selectedStore ? (
                    <WrongStoreNotice
                      check={storeCheck}
                      selected={selectedStore}
                      stores={knownStores}
                      adding={isAddingStore}
                      onUse={takeStoreForReceipt}
                      onAdd={() => void addReceiptStore()}
                      onKeep={() => takeStoreForReceipt(selectedStore.id)}
                    />
                  ) : undefined
                }
                onAddPhoto={(item, file) => void addReceiptPhoto(item, file)}
                check={state.receiptCheck}
                onRetryCheck={() => dispatch({ type: "RECEIPT_CHECK_RETRY" })}
              />
            </div>
          )}

          {/* Receipt item detail overlay */}
          {state.phase === "reviewingReceiptItem" && state.parsedReceipt && state.currentReceiptItemIndex !== undefined && (
            <div className="absolute inset-0 z-20 bg-white text-black">
              <ReceiptItemReview
                // A newly linked product starts the form over.
                key={`${state.currentReceiptItemIndex}-${state.parsedReceipt.items[state.currentReceiptItemIndex]?.matchedProduct?.upc}`}
                item={state.parsedReceipt.items[state.currentReceiptItemIndex]}
                onConfirm={() => {
                  const item = state.parsedReceipt!.items[state.currentReceiptItemIndex!];
                  dispatch({ type: "RECEIPT_ITEM_UPDATE", itemId: item.id, updates: { skipped: false } });
                  dispatch({ type: "RECEIPT_ITEM_REVIEWED", itemId: item.id });
                }}
                onEdit={(data) => {
                  const item = state.parsedReceipt!.items[state.currentReceiptItemIndex!];
                  dispatch({ type: "RECEIPT_ITEM_UPDATE", itemId: item.id, updates: data, sameProduct: !!data.matchedProduct });
                }}
                onSkip={() => {
                  const item = state.parsedReceipt!.items[state.currentReceiptItemIndex!];
                  dispatch({ type: "RECEIPT_ITEM_UPDATE", itemId: item.id, updates: { skipped: true } });
                  dispatch({ type: "RECEIPT_ITEM_REVIEWED", itemId: item.id });
                }}
                onWrong={() => dispatch({ type: "RECEIPT_ITEM_WRONG", itemId: state.parsedReceipt!.items[state.currentReceiptItemIndex!].id })}
                onAddPhoto={(file) => void addReceiptPhoto(state.parsedReceipt!.items[state.currentReceiptItemIndex!], file)}
                onSearchProduct={handleReceiptProductSearch}
                searchResults={receiptSearchResults}
                searchMessage={receiptSearchMessage}
                isSearching={isReceiptSearching}
                onScanBarcode={() => dispatch({ type: "RECEIPT_ITEM_SCAN" })}
                onSelectProduct={({ upc, name, brand, imageUrl, sizeText, categories, nameFrom }) =>
                  linkReceiptItem({ upc, name, brand, imageUrl, sizeText, categories, nameFrom }, false)
                }
                onClose={() => dispatch({ type: "RECEIPT_ITEM_SELECT", index: -1 })}
              />
            </div>
          )}

          {!inReceipt && (
            <>
              <div className="pointer-events-none absolute inset-0 bg-black/20" />
              <FocusFrame ref={focusBoxRef} />
              <div
                ref={outlineRef}
                aria-hidden
                className="pointer-events-none absolute left-0 top-0 rounded-lg border-[3px] border-white/75 opacity-0 transition-[transform,width,height,opacity] ease-linear"
              />
            </>
          )}

          {/* Top controls: flashlight, store, sound */}
          <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
            {torchAvailable ? (
              <RoundButton on={torchOn} onClick={toggleTorch} aria-label="Flashlight" aria-pressed={torchOn}>
                {torchOn ? <Flashlight /> : <FlashlightOff />}
              </RoundButton>
            ) : (
              <span className="size-11 shrink-0" />
            )}

            {/* Leaving the store here would throw the receipt away */}
            {state.phase !== "scanningReceiptItem" && (
              <button
                type="button"
                onClick={endTrip}
                aria-label={`${storeName}. Change store`}
                className="flex h-11 min-w-0 items-center gap-2 rounded-full bg-black/45 px-4 backdrop-blur-md"
              >
                <span className="truncate text-sm font-semibold">{storeName}</span>
                <X className="size-3.5 shrink-0 text-white/60" />
              </button>
            )}

            <div className="flex shrink-0 items-center gap-2">
              {!inReceipt && (
                <RoundButton onClick={toggleSound} aria-label="Sound" aria-pressed={!muted}>
                  {muted ? <VolumeX /> : <Volume2 />}
                </RoundButton>
              )}

              {/* Barcode scan button - switches back from receipt mode */}
              {state.phase === "scanningReceipt" && (
                <button
                  type="button"
                  onClick={() => dispatch({ type: "SWITCH_TO_BARCODE" })}
                  className="p-2 rounded-xl bg-black/50 backdrop-blur-sm border border-white/20 hover:bg-white/10 transition-colors"
                  aria-label="Scan barcode"
                  title="Switch to barcode scanner"
                >
                  <ScanBarcode className="size-5 text-white/70" />
                </button>
              )}

              {/* Receipt auto mode toggle */}
              {state.phase === "scanningReceipt" && !capturedReceiptImage && (
                <button
                  type="button"
                  onClick={() => {
                    setReceiptAutoMode(!receiptAutoMode);
                    documentDetectorRef.current?.reset();
                  }}
                  className={`p-2 rounded-xl backdrop-blur-sm border transition-colors ${
                    receiptAutoMode
                      ? "bg-green-500/20 border-green-400/50 hover:bg-green-500/30"
                      : "bg-black/50 border-white/20 hover:bg-white/10"
                  }`}
                  aria-label={receiptAutoMode ? "Disable auto-capture" : "Enable auto-capture"}
                  title={receiptAutoMode ? "Auto mode ON" : "Auto mode OFF"}
                >
                  <Scan className={`size-5 ${receiptAutoMode ? "text-green-400" : "text-white/70"}`} />
                </button>
              )}

              {/* Receipt gallery button */}
              {state.phase === "scanningReceipt" && !capturedReceiptImage && (
                <>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleReceiptGallerySelect}
                    className="hidden"
                    id="receipt-gallery-input"
                  />
                  <label
                    htmlFor="receipt-gallery-input"
                    className="p-2 rounded-xl bg-black/50 backdrop-blur-sm border border-white/20 hover:bg-white/10 transition-colors cursor-pointer"
                    title="Select from gallery"
                  >
                    <ImagePlus className="size-5 text-white/70" />
                  </label>
                </>
              )}

              {/* Receipt rotate button (when image captured) */}
              {state.phase === "scanningReceipt" && capturedReceiptImage && (
                <button
                  type="button"
                  onClick={rotateReceiptImage}
                  className="p-2 rounded-xl bg-black/50 backdrop-blur-sm border border-white/20 hover:bg-white/10 transition-colors"
                  aria-label="Rotate image"
                  title="Rotate image"
                >
                  <RotateCcw className="size-5 text-white/70" />
                </button>
              )}

            </div>
          </div>

          {/* Receipt label + status */}
          {inReceipt && (
            <div className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+5rem)] z-10 flex flex-col items-center px-4">
              <span className="mb-3 rounded-full bg-black/60 px-4 py-1.5 text-xs font-medium uppercase tracking-wider text-white/90 backdrop-blur-sm">
                {receiptAutoMode ? "Receipt Scan • Auto" : "Receipt Scan"}
              </span>
              <p className="max-w-xs rounded-2xl bg-black/50 px-4 py-2 text-center text-sm text-white/80 backdrop-blur-sm">
                {statusText}
              </p>
            </div>
          )}

          {/* Below the box while nothing is scanned yet */}
          {state.phase === "scanningBarcode" && !cameraError && (
            <>
              <div className="absolute inset-x-0 top-[62%] flex justify-center px-6">
                {barcodeHint ? (
                  <p role="status" className="text-balance rounded-2xl bg-[#f5a524] px-4 py-2 text-center text-sm font-medium text-[#42290a]">
                    {barcodeHint}
                  </p>
                ) : (
                  <p role="status" className="text-balance rounded-2xl bg-black/45 px-4 py-2 text-center text-sm backdrop-blur-md">
                    {scanSeemsStuck
                      ? "Still looking. Pull back until the bars look sharp, or type the barcode below."
                      : statusText}
                  </p>
                )}
              </div>
              <div className="absolute inset-x-0 bottom-5 flex justify-center gap-3 px-4">
                <button
                  type="button"
                  onClick={() => dispatch({ type: "SWITCH_TO_RECEIPT" })}
                  className="flex h-12 items-center gap-2 rounded-full bg-black/45 px-5 text-sm font-medium backdrop-blur-md"
                >
                  <Receipt className="size-5" /> Scan a receipt
                </button>
                <button
                  type="button"
                  onClick={() => setShowManualBarcodeEntry(true)}
                  className="flex h-12 items-center gap-2 rounded-full bg-black/45 px-5 text-sm font-medium backdrop-blur-md"
                >
                  <Keyboard className="size-5" /> Type barcode
                </button>
              </div>
            </>
          )}

          {/* Scanning the package for one receipt line */}
          {state.phase === "scanningReceiptItem" && receiptItem && (
            <>
              {!cameraError && (
                <div className="absolute inset-x-0 top-[62%] flex justify-center px-6">
                  <p
                    role="status"
                    className={
                      barcodeHint
                        ? "text-balance rounded-2xl bg-[#f5a524] px-4 py-2 text-center text-sm font-medium text-[#42290a]"
                        : "text-balance rounded-2xl bg-black/45 px-4 py-2 text-center text-sm backdrop-blur-md"
                    }
                  >
                    {isLinkingBarcode ? "Looking up product…" : barcodeHint ?? "Fit the package's barcode in the box"}
                  </p>
                </div>
              )}
              <div className="absolute inset-x-4 bottom-5 rounded-3xl bg-white p-4 text-black shadow-2xl">
                <p className="text-sm text-black/60">Scan the barcode on</p>
                <p className="mt-0.5 font-semibold">
                  {[receiptItem.brand, receiptItem.productName].filter(Boolean).join(" ")}
                </p>
                <p className="mt-0.5 font-mono text-xs text-black/50">{receiptItem.rawText}</p>
                <button
                  type="button"
                  onClick={() => dispatch({ type: "RECEIPT_ITEM_SCAN_CANCEL" })}
                  className="mt-3 h-12 w-full rounded-2xl bg-black/5 text-sm font-semibold text-black/70"
                >
                  Back
                </button>
              </div>
            </>
          )}

      {/* Receipt framing guide - shown when no document detected and not showing captured image */}
      {state.phase === "scanningReceipt" && !capturedReceiptImage && (!receiptAutoMode || !receiptDetection?.detected) && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-[80%] max-w-[320px] aspect-[3/4] relative rounded-2xl border-2 border-green-400" />
        </div>
      )}

      {/* Receipt stability progress indicator */}
      {state.phase === "scanningReceipt" && receiptAutoMode && receiptDetection?.detected && !receiptDetection.isStable && !capturedReceiptImage && (
        <div className="absolute inset-x-0 bottom-36 flex justify-center pointer-events-none">
          <div className="w-32 h-1.5 bg-white/20 rounded-full overflow-hidden">
            <div 
              className="h-full bg-green-400 transition-all duration-150 ease-out rounded-full"
              style={{ width: `${(documentDetectorRef.current?.getStabilityProgress() || 0) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Receipt capture/review controls at bottom */}
      {state.phase === "scanningReceipt" && (
        <div className="absolute bottom-0 inset-x-0 p-6 pb-10 flex items-center justify-center pointer-events-auto z-10">
          {capturedReceiptImage ? (
            <div className="flex items-center gap-8">
              <button
                onClick={retakeReceiptPhoto}
                className="flex flex-col items-center gap-2"
              >
                <div className="p-3 rounded-xl bg-black/50 backdrop-blur-sm border border-white/20 hover:bg-white/10 transition-colors">
                  <RotateCcw className="size-6 text-white" />
                </div>
                <span className="text-xs text-white/70">Retake</span>
              </button>
              
              <button
                onClick={confirmReceiptCapture}
                className="flex flex-col items-center gap-2"
              >
                <div className="p-5 rounded-full bg-white hover:bg-white/90 transition-colors shadow-lg active:scale-95">
                  <Check className="size-8 text-black" />
                </div>
                <span className="text-xs text-white/70">Use Photo</span>
              </button>
            </div>
          ) : (
            <button
              onClick={manualReceiptCapture}
              disabled={isReceiptCapturing}
              className="group"
            >
              <div className={`size-20 rounded-full border-4 border-white flex items-center justify-center transition-all ${
                isReceiptCapturing 
                  ? "bg-green-500/30" 
                  : "bg-white/10 group-hover:bg-white/20 group-active:scale-95"
              }`}>
                <div className={`size-14 rounded-full transition-colors ${
                  isReceiptCapturing ? "bg-green-400" : "bg-white group-active:bg-white/80"
                }`} />
              </div>
            </button>
          )}
        </div>
      )}

      {/* OCR Debug Display - DEV ONLY - shows raw model/LLM output during price scanning */}
      {IS_DEV && state.phase === "scanningPrice" && ocrDebugText && (
        <div className="absolute top-40 inset-x-0 flex justify-center pointer-events-none px-4 z-10">
          <div className="bg-purple-600/90 backdrop-blur-sm text-white px-4 py-2 rounded-xl max-w-sm">
            <div className="text-xs uppercase tracking-wide text-purple-200 mb-1">🔧 DEV: OCR Reading</div>
            <div className="font-mono text-sm break-all">{ocrDebugText}</div>
            {ocrDebugConfidence !== null && (
              <div className="text-xs text-purple-200 mt-1">
                Confidence: {(ocrDebugConfidence * 100).toFixed(0)}%
                {lastOcrTime && ` • ${((Date.now() - lastOcrTime) / 1000).toFixed(1)}s ago`}
              </div>
            )}
          </div>
        </div>
      )}

      {card && !detailsOpen && <ScanCard key={state.barcode} {...card} />}

      {/* Update Price Sheet - modern bottom sheet */}
      <UpdatePriceSheet
        isOpen={state.phase === "confirm" && detailsOpen}
        onClose={() => setDetailsOpen(false)}
        product={productMatch}
        priceData={priceData}
        store={currentStore}
        availableStores={availableStores}
        matchConfidence={state.inferredPrice?.confidence ?? "medium"}
        matchMethod="shelf_tag"
        confidenceReason={state.inferredPrice?.inferenceReason}
        basisInferred={state.inferredPrice?.confidence === "high"}
        basisReason={state.inferredPrice?.inferenceReason}
        onSavePrice={handleSavePrice}
        onSaveAndAddToBasket={handleSaveAndAddToBasket}
        onChangeProduct={() => setShowProductPicker(true)}
        onChangeStore={(storeId) => setSelectedStoreId(storeId)}
        onChangePriceBasis={(basis) => setEditedPriceBasis(basis)}
        onEditPrice={(cents) => setEditedPriceCents(cents)}
        onRemoveDeal={() => setDealRemoved(true)}
        onToggleStoreBrand={(val) => setIsStoreBrand(val)}
        onAddProductPhoto={(file) => void handleProductPhoto(file)}
        addingProductPhoto={addingProductPhoto}
        onAddPhoto={(file) => {
          setEvidencePhoto(file);
          addToast({
            type: "success",
            title: "Photo attached",
            message: "It'll be saved with this price.",
          });
        }}
        attachedPhotoName={evidencePhoto?.name}
        isSaving={isSaving}
      />

      {/* Correct a wrong product match without losing the scanned price */}
      <ProductPickerSheet
        isOpen={showProductPicker}
        onClose={() => setShowProductPicker(false)}
        initialQuery={state.product?.name ?? ""}
        onSelect={(result) => {
          dispatch({
            type: "PRODUCT_REPLACED",
            product: {
              id: result.upc,
              upc: result.upc,
              name: result.name,
              brand: result.brand,
              sizeText: result.sizeText,
              imageUrl: result.imageUrl,
              categories: result.categories,
              source: "openfoodfacts",
            },
          });
          setShowProductPicker(false);
          addToast({
            type: "success",
            title: "Product updated",
            message: result.name,
          });
        }}
      />

      {/* Camera error with troubleshooting steps */}
          {cameraError && (
            <div className="absolute inset-x-0 top-40 px-4">
              <div className="bg-red-500/90 backdrop-blur-sm text-white px-4 py-3 rounded-2xl text-sm">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <Camera className="size-5" />
                  <span className="font-medium">Camera Access Issue</span>
                </div>
                <p className="text-center text-white/90 mb-3">{cameraError}</p>
                <div className="space-y-2 text-left bg-black/20 rounded-xl p-3">
                  <p className="font-medium text-xs uppercase tracking-wide text-white/70">Try these steps:</p>
                  {getCameraTroubleshooting(cameraError).steps.map((step, i) => (
                    <p key={i} className="text-white/90 flex gap-2">
                      <span className="text-white/50">{i + 1}.</span>
                      {step}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      )}


    </>
  );
}
