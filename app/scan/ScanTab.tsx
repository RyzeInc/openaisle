"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

import { useTabs } from "@/components/tabs/TabShell";

import { createScannerEngine } from "../../lib/scanner";
import type { ScanResult, ScannerEngine } from "../../lib/scanner";

import { useOwnerKey } from "@/lib/useOwnerKey";
import { useLocalStoreIds } from "@/lib/useLocalStoreIds";
import { useToast } from "@/components/ui/toast";
import { useProductLookup, useProductFromDB, type LookedUpProduct } from "@/lib/useProductLookup";

import { 
  UpdatePriceSheet,
  type ProductMatch,
  type PriceData,
  type StoreInfo,
} from "@/components/scan/UpdatePriceSheet";

import { 
  inferPriceBasis, 
  parsePriceToCents,
  type PriceBasis,
  type InferredPriceData,
} from "@/lib/priceBasisInference";

import { RotateCcw, Flashlight, FlashlightOff, Camera, X, Loader2, Keyboard } from "lucide-react";

import { StoreSelectScreen, type StoreOption } from "@/components/scan/StoreSelectScreen";
import { ManualProductEntry } from "@/components/scan/ManualProductEntry";

// New utilities
import { 
  validateBarcode, 
  normalizeBarcode, 
  type ScannedProduct, 
  findDuplicateScan,
  type BarcodeValidationResult,
} from "@/lib/barcodeUtils";
import { 
  playBarcodeLockSound,
  playPriceLockSound,
  playSaveSuccessSound,
  triggerHaptic,
  initAudioContext,
} from "@/lib/audioFeedback";
import { getCameraTroubleshooting, type CameraTroubleshootingInfo } from "@/lib/cameraTroubleshooting";

// Note: Audio feedback is now handled by lib/audioFeedback.ts
// which provides distinct sounds for barcode lock, price lock, and save success

// ---------- State machine types ----------
type ScanPhase = "storeSelect" | "scanningBarcode" | "lookingUpProduct" | "productNotFound" | "scanningPrice" | "confirm";

interface ScanState {
  phase: ScanPhase;
  barcode?: string;
  normalizedBarcode?: string; // For consistent DB lookups
  rawPriceText?: string;
  inferredPrice?: InferredPriceData;
  // Product lookup result
  product?: LookedUpProduct;
  productLookupError?: string;
}

type ScanEvent =
  | { type: "SELECT_STORE" }
  | { type: "BARCODE_LOCKED"; value: string; normalized: string }
  | { type: "PRODUCT_LOOKUP_START" }
  | { type: "PRODUCT_FOUND"; product: LookedUpProduct }
  | { type: "PRODUCT_NOT_FOUND"; error?: string }
  | { type: "MANUAL_PRODUCT_SUBMITTED"; product: LookedUpProduct }
  | { type: "PRICE_LOCKED"; rawText: string; inferred: InferredPriceData }
  | { type: "RESET" }
  | { type: "BACK" }
  | { type: "END_TRIP" };

const initialState: ScanState = {
  phase: "storeSelect",
  barcode: undefined,
  normalizedBarcode: undefined,
  rawPriceText: undefined,
  inferredPrice: undefined,
  product: undefined,
  productLookupError: undefined,
};

function scanReducer(state: ScanState, event: ScanEvent): ScanState {
  switch (event.type) {
    case "SELECT_STORE":
      return { phase: "scanningBarcode", barcode: undefined, normalizedBarcode: undefined, rawPriceText: undefined, inferredPrice: undefined, product: undefined };

    case "BARCODE_LOCKED":
      if (state.phase !== "scanningBarcode") return state;
      return { ...state, phase: "lookingUpProduct", barcode: event.value, normalizedBarcode: event.normalized };

    case "PRODUCT_LOOKUP_START":
      return { ...state, phase: "lookingUpProduct" };

    case "PRODUCT_FOUND":
      if (state.phase !== "lookingUpProduct") return state;
      return { ...state, phase: "scanningPrice", product: event.product };

    case "PRODUCT_NOT_FOUND":
      if (state.phase !== "lookingUpProduct") return state;
      return { ...state, phase: "productNotFound", productLookupError: event.error };

    case "MANUAL_PRODUCT_SUBMITTED":
      if (state.phase !== "productNotFound") return state;
      return { ...state, phase: "scanningPrice", product: event.product };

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
      return { phase: "storeSelect", barcode: undefined, normalizedBarcode: undefined, rawPriceText: undefined, inferredPrice: undefined, product: undefined };

    default:
      return state;
  }
}

// ---------- Stabilization constants ----------
const PRICE_STABILITY_MS = 200;

export default function ScanTab() {
  const { activeTab, setActiveTab } = useTabs();
  const ownerKey = useOwnerKey();
  const { currentStoreId, setCurrent } = useLocalStoreIds();
  const { addToast } = useToast();

  // Convex calls
  const ensureSeeded = useMutation(api.stores.ensureSeeded);
  const confirmShelfScan = useMutation(api.scans.confirmShelfScan);

  // Fetch stores list
  const storesList = useQuery(api.stores.listStores, {});

  // Product lookup hook
  const {
    status: productLookupStatus,
    product: lookedUpProduct,
    requiresManualEntry,
    lookupProduct,
    reset: resetProductLookup,
  } = useProductLookup();

  // Local UI state
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(currentStoreId ?? null);
  const [isStoreBrand, setIsStoreBrand] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showManualEntry, setShowManualEntry] = useState(false);
  
  // Manual barcode entry state
  const [showManualBarcodeEntry, setShowManualBarcodeEntry] = useState(false);
  const [manualBarcodeInput, setManualBarcodeInput] = useState("");
  const [manualBarcodeError, setManualBarcodeError] = useState<string | null>(null);

  // Price editing state (for UpdatePriceSheet callbacks)
  const [editedPriceCents, setEditedPriceCents] = useState<number | null>(null);
  const [editedPriceBasis, setEditedPriceBasis] = useState<PriceBasis | null>(null);

  // Keep selected store synced when local store changes
  useEffect(() => {
    if (currentStoreId && !selectedStoreId) setSelectedStoreId(currentStoreId);
  }, [currentStoreId, selectedStoreId]);

  useEffect(() => {
    ensureSeeded?.({}).catch(() => {});
  }, [ensureSeeded]);

  const [state, dispatch] = useReducer(scanReducer, initialState);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const barcodeEngineRef = useRef<ScannerEngine | null>(null);
  const priceEngineRef = useRef<ScannerEngine | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [liveBarcode, setLiveBarcode] = useState<string | null>(null);

  // visual feedback for barcode detection
  const [barcodePing, setBarcodePing] = useState(false);
  const [barcodeBox, setBarcodeBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  const videoTrackRef = useRef<MediaStreamTrack | null>(null);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const phaseRef = useRef<ScanPhase>(state.phase);
  useEffect(() => {
    phaseRef.current = state.phase;
    if (state.phase !== "scanningBarcode") {
      setLiveBarcode(null);
      setBarcodeBox(null);
    }
    // Reset edited values when starting new scan
    if (state.phase === "scanningBarcode") {
      setEditedPriceCents(null);
      setEditedPriceBasis(null);
      setIsStoreBrand(false);
      setShowManualEntry(false);
      resetProductLookup();
    }
  }, [state.phase, resetProductLookup]);

  // Product lookup effect - triggers when barcode is locked
  useEffect(() => {
    if (state.phase !== "lookingUpProduct" || !state.barcode) return;

    const doLookup = async () => {
      // First check our database via the Convex query (reactive)
      // The useProductFromDB hook handles this, but for immediate feedback
      // we use the lookupProduct function which checks both DB and OFF
      
      const result = await lookupProduct(state.barcode!);
      
      if (result.status === "found" && result.product) {
        dispatch({ type: "PRODUCT_FOUND", product: result.product });
      } else {
        dispatch({ type: "PRODUCT_NOT_FOUND", error: result.error || undefined });
        setShowManualEntry(true);
      }
    };

    doLookup();
  }, [state.phase, state.barcode, lookupProduct]);

  const lastBarcodeValueRef = useRef<string | null>(null);
  const lastBarcodeSeenAtRef = useRef<number | null>(null);

  const lastPriceValueRef = useRef<string | null>(null);
  const lastPriceSeenAtRef = useRef<number | null>(null);

  // ---------- Result handlers ----------
  const handleBarcodeResult = useCallback((result: ScanResult) => {
    if (result.kind !== "barcode") return;
    if (phaseRef.current !== "scanningBarcode") return;

    const value = result.value;

    // Validate barcode format and check digit
    const validation = validateBarcode(value);
    if (!validation.isValid) {
      // Still show the live barcode for feedback, but don't lock
      setLiveBarcode(`${value} (invalid)`);
      return;
    }

    // Use normalized barcode for consistent DB lookups
    const normalized = normalizeBarcode(value);

    setLiveBarcode(value);

    setBarcodePing(true);
    window.setTimeout(() => setBarcodePing(false), 150);

    // Rough bounding box from ZXing result points
    const raw: any = result.raw;
    const videoEl = videoRef.current;
    if (raw && typeof raw.getResultPoints === "function" && videoEl) {
      const pts = raw.getResultPoints();
      if (pts && pts.length) {
        const xs = pts.map((p: any) => (typeof p.getX === "function" ? p.getX() : p.x));
        const ys = pts.map((p: any) => (typeof p.getY === "function" ? p.getY() : p.y));

        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);

        const vw = videoEl.videoWidth || 1;
        const vh = videoEl.videoHeight || 1;

        setBarcodeBox({
          x: minX / vw,
          y: minY / vh,
          w: (maxX - minX) / vw,
          h: (maxY - minY) / vh,
        });
      }
    }

    // Faster lock: second identical read locks immediately
    if (lastBarcodeValueRef.current === value) {
      // Play barcode lock sound and haptic feedback
      playBarcodeLockSound();
      triggerHaptic("medium");
      
      dispatch({ type: "BARCODE_LOCKED", value, normalized });

      lastBarcodeValueRef.current = null;
      lastBarcodeSeenAtRef.current = null;
    } else {
      lastBarcodeValueRef.current = value;
      lastBarcodeSeenAtRef.current = Date.now();
    }
  }, []);

  const handlePriceResult = useCallback((result: ScanResult) => {
    if (result.kind !== "price") return;
    if (phaseRef.current !== "scanningPrice") return;

    const now = Date.now();
    const rawText = result.value;

    // Parse and infer price data
    const priceCents = parsePriceToCents(rawText);
    if (priceCents === null) return;

    // Stabilization: wait for consistent reads
    if (lastPriceValueRef.current === rawText) {
      const firstSeen = lastPriceSeenAtRef.current ?? now;
      if (now - firstSeen >= PRICE_STABILITY_MS) {
        // Infer price basis from the OCR text
        const inferred = inferPriceBasis(rawText, priceCents);
        
        // Play price lock confirmation sound and haptic
        playPriceLockSound();
        triggerHaptic("light");
        
        dispatch({ 
          type: "PRICE_LOCKED", 
          rawText,
          inferred,
        });

        lastPriceValueRef.current = null;
        lastPriceSeenAtRef.current = null;
      }
    } else {
      lastPriceValueRef.current = rawText;
      lastPriceSeenAtRef.current = now;
    }
  }, []);

  // ---------- Torch helpers ----------
  const initTorchFromVideo = useCallback(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    const stream = videoEl.srcObject as MediaStream | null;
    if (!stream) return;

    const track = stream.getVideoTracks()[0];
    if (!track) return;

    videoTrackRef.current = track;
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

  const toggleTorch = async () => {
    const track = videoTrackRef.current;
    if (!track) return;

    try {
      const desired = !torchOn;
      const anyTrack = track as any;
      if (typeof anyTrack.applyConstraints === "function") {
        await anyTrack.applyConstraints({ advanced: [{ torch: desired }] } as any);
        setTorchOn(desired);
      }
    } catch (err) {
      console.error("Torch toggle failed:", err);
      setTorchAvailable(false);
      setTorchOn(false);
    }
  };

  // ---------- Start / resume barcode scanning ----------
  const ensureBarcodeScannerRunning = useCallback(
    async (_shouldSetPhaseToScanning: boolean) => {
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
      void ensureBarcodeScannerRunning(false);
    }
  }, [activeTab, ensureBarcodeScannerRunning, state.phase, torchOn, turnTorchOff]);

  // ---------- Manage price OCR ----------
  useEffect(() => {
    const shouldRunPrice = activeTab === "scan" && state.phase === "scanningPrice";

    if (shouldRunPrice && videoRef.current) {
      if (!priceEngineRef.current) {
        const engine = createScannerEngine("tesseract");
        priceEngineRef.current = engine;
        engine.onResult(handlePriceResult);

        engine
          .start({
            videoElement: videoRef.current,
            kind: "price",
          })
          .catch((err) => {
            console.error("Error starting price OCR", err);
          });
      }
    }

    if (!shouldRunPrice && priceEngineRef.current) {
      priceEngineRef.current.stop();
      priceEngineRef.current = null;
    }
  }, [state.phase, activeTab, handlePriceResult]);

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
    void ensureBarcodeScannerRunning(false);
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
    setLiveBarcode(null);
    setBarcodeBox(null);
    setEditedPriceCents(null);
    setEditedPriceBasis(null);
    setIsStoreBrand(false);
  };

  const resetAll = () => {
    dispatch({ type: "RESET" });
    lastBarcodeValueRef.current = null;
    lastBarcodeSeenAtRef.current = null;
    lastPriceValueRef.current = null;
    lastPriceSeenAtRef.current = null;
    setLiveBarcode(null);
    setBarcodeBox(null);
    setEditedPriceCents(null);
    setEditedPriceBasis(null);
    setIsStoreBrand(false);
  };

  const backToBarcode = () => {
    priceEngineRef.current?.stop();
    priceEngineRef.current = null;

    dispatch({ type: "BACK" });
    lastBarcodeValueRef.current = null;
    lastBarcodeSeenAtRef.current = null;
    lastPriceValueRef.current = null;
    lastPriceSeenAtRef.current = null;
    setLiveBarcode(null);
    setBarcodeBox(null);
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
  const storeOptions: StoreOption[] = useMemo(() => {
    if (!storesList || !Array.isArray(storesList)) return [];
    return storesList.map((s) => ({
      id: String(s._id),
      name: s.name,
      chainName: s.chainName,
      address: s.address,
    }));
  }, [storesList]);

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
      promotionText: inferred.promotionText,
      promotionEffectiveCents: inferred.promotionEffectiveCents,
      sizeMin: inferred.sizeMin,
      sizeMax: inferred.sizeMax,
      sizeUnit: inferred.sizeUnit,
    };
  }, [state.inferredPrice, editedPriceCents, editedPriceBasis]);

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

  // ---------- Save handlers ----------
  const handleSavePrice = async () => {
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

      await confirmShelfScan({
        ownerKey: ownerKey || "anon",
        upc: state.normalizedBarcode || state.barcode!, // Use normalized for consistent DB storage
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
        matchConfidence: state.inferredPrice?.confidence ?? "medium",
        matchMethod: "shelf_tag",
        isStoreBrand,
        addToBasket: false,
      });

      // Play success sound and haptic
      playSaveSuccessSound();
      triggerHaptic("success");

      addToast({ 
        type: "success", 
        title: "Price saved!", 
        message: "Thanks for keeping prices fresh 🙏" 
      });
      
      resetAll();
    } catch (err) {
      console.error("Save failed:", err);
      const errorMessage = err instanceof Error ? err.message : "Please try again";
      addToast({ 
        type: "error", 
        title: "Save failed", 
        message: errorMessage,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAndAddToBasket = async (quantity: number, estimatedWeight?: number) => {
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

      await confirmShelfScan({
        ownerKey: ownerKey || "anon",
        upc: state.normalizedBarcode || state.barcode!, // Use normalized for consistent DB storage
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
        matchConfidence: state.inferredPrice?.confidence ?? "medium",
        matchMethod: "shelf_tag",
        isStoreBrand,
        addToBasket: true,
        quantity,
        estimatedWeight,
      });

      // Play success sound and haptic
      playSaveSuccessSound();
      triggerHaptic("success");

      addToast({ 
        type: "success", 
        title: "Added to basket!", 
        message: `${quantity}${estimatedWeight ? ` ${priceData.priceBasis}` : ''} added` 
      });
      
      setActiveTab("basket");
      resetAll();
    } catch (err) {
      console.error("Save failed:", err);
      const errorMessage = err instanceof Error ? err.message : "Please try again";
      addToast({ 
        type: "error", 
        title: "Save failed", 
        message: errorMessage,
      });
    } finally {
      setIsSaving(false);
    }
  };

  // ---------- UI State ----------
  const statusText = useMemo(() => {
    switch (state.phase) {
      case "storeSelect":
        return "Select a store to start scanning";
      case "scanningBarcode":
        return "Align the barcode inside the frame and hold steady.";
      case "lookingUpProduct":
        return "Looking up product...";
      case "productNotFound":
        return "Product not found. Add it manually.";
      case "scanningPrice":
        return "Now scan the price on the shelf tag.";
      case "confirm":
        return "Review and save the price.";
      default:
        return "";
    }
  }, [state.phase]);

  const frameLabel = useMemo(() => {
    if (state.phase === "scanningBarcode") return "Barcode";
    if (state.phase === "lookingUpProduct") return "Looking up...";
    return "Price on shelf tag";
  }, [state.phase]);

  const frameBorderClasses = useMemo(() => {
    if (state.phase === "scanningBarcode") return "border-green-400";
    if (state.phase === "lookingUpProduct") return "border-yellow-400";
    if (state.phase === "scanningPrice") return "border-blue-400";
    if (state.phase === "confirm") return "border-emerald-400";
    return "border-white/20";
  }, [state.phase]);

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
    setShowManualEntry(false);
  }, []);

  return (
    <>
      {/* Store Selection Screen - shown before scanning starts */}
      {state.phase === "storeSelect" && (
        <StoreSelectScreen
          stores={storeOptions}
          lastStoreId={currentStoreId}
          onSelectStore={handleSelectStore}
        />
      )}

      {/* Manual Product Entry - shown when product not found */}
      {state.phase === "productNotFound" && state.barcode && (
        <ManualProductEntry
          barcode={state.barcode}
          onSubmit={handleManualProductSubmit}
          onCancel={backToBarcode}
          ownerKey={ownerKey || "anon"}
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
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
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
      {state.phase !== "storeSelect" && state.phase !== "productNotFound" && (
        <main className="h-screen w-screen overflow-hidden bg-black text-white relative">
          {/* Fullscreen camera */}
          <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover bg-black" autoPlay muted playsInline />

          {/* Product lookup loading overlay */}
          {state.phase === "lookingUpProduct" && (
            <div className="absolute inset-0 bg-black/70 flex items-center justify-center z-20">
              <div className="bg-white/10 backdrop-blur-lg rounded-3xl p-8 flex flex-col items-center gap-4">
                <Loader2 className="size-10 text-white animate-spin" />
                <div className="text-center">
                  <p className="text-white font-medium">Looking up product...</p>
                  <p className="text-white/60 text-sm mt-1">Barcode: {state.barcode}</p>
                </div>
              </div>
            </div>
          )}

          {/* Top overlay - clean, minimal */}
          <div className="absolute top-0 inset-x-0 flex items-start justify-between px-4 py-3 pointer-events-none">
            <div className="flex flex-col gap-2 pointer-events-auto">
              {/* Store chip with end trip option */}
              <button
                type="button"
                onClick={endTrip}
                className="bg-black/60 backdrop-blur-sm rounded-xl px-3 py-2 flex items-center gap-2 hover:bg-black/70 transition-colors"
              >
                <span className="text-sm font-semibold">{currentStore?.chainName || currentStore?.name || "Store"}</span>
                <X className="size-3.5 text-white/60" />
              </button>

              <div className="flex gap-2">
                {state.phase !== "scanningBarcode" && state.phase !== "lookingUpProduct" && (
                  <button
                    type="button"
                    onClick={backToBarcode}
                    className="px-3 py-2 rounded-xl bg-black/60 backdrop-blur-sm border border-white/15 text-xs hover:bg-white/10 transition-colors"
                  >
                    ← Back
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetAll}
                  className="p-2 rounded-xl bg-black/60 backdrop-blur-sm border border-white/15 hover:bg-white/10 transition-colors"
                  aria-label="Reset"
                >
                  <RotateCcw className="size-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 pointer-events-auto">
              {state.phase === "scanningBarcode" && liveBarcode && (
                <div className="px-3 py-1.5 rounded-lg bg-black/70 backdrop-blur-sm text-xs font-mono">
                  {liveBarcode}
                </div>
              )}

              {/* Manual barcode entry button - subtle icon */}
              {state.phase === "scanningBarcode" && (
                <button
                  type="button"
                  onClick={() => setShowManualBarcodeEntry(true)}
                  className="p-2 rounded-xl bg-black/50 backdrop-blur-sm border border-white/20 hover:bg-white/10 transition-colors"
                  aria-label="Enter barcode manually"
                  title="Enter barcode manually"
                >
                  <Keyboard className="size-5 text-white/70" />
                </button>
              )}

              {torchAvailable && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  className="p-2 rounded-xl bg-black/70 backdrop-blur-sm border border-white/30 hover:bg-white/10 transition-colors"
                  aria-label="Toggle flashlight"
                >
                  {torchOn ? <Flashlight className="size-5 text-yellow-400" /> : <FlashlightOff className="size-5" />}
                </button>
              )}
            </div>
          </div>

      {/* Frame label + status - modern pill style */}
      <div className="absolute inset-x-0 top-24 px-4 flex flex-col items-center pointer-events-none">
        <span className="text-xs uppercase tracking-wider text-white/90 bg-black/60 backdrop-blur-sm px-4 py-1.5 rounded-full mb-3 font-medium">
          {frameLabel}
        </span>
        <p className="text-sm text-white/80 text-center bg-black/50 backdrop-blur-sm px-4 py-2 rounded-2xl max-w-xs">
          {statusText}
        </p>
      </div>

      {/* Central framing box */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div
          className={`w-3/4 max-w-xs h-32 rounded-2xl border-2 transition-colors ${
            barcodePing && state.phase === "scanningBarcode" ? "border-green-300 shadow-lg shadow-green-500/30" : frameBorderClasses
          }`}
        />

        {state.phase === "scanningBarcode" && barcodeBox && (
          <div
            className="absolute border-2 border-green-300/80 rounded-lg shadow-lg shadow-green-500/20"
            style={{
              left: `${barcodeBox.x * 100}%`,
              top: `${barcodeBox.y * 100}%`,
              width: `${barcodeBox.w * 100}%`,
              height: `${barcodeBox.h * 100}%`,
            }}
          />
        )}
      </div>

      {/* Locked barcode indicator during price scan - shows product info */}
      {state.phase === "scanningPrice" && state.barcode && (
        <div className="absolute bottom-32 inset-x-0 flex justify-center pointer-events-none px-4">
          <div className="bg-emerald-500/90 backdrop-blur-sm text-white px-4 py-3 rounded-2xl flex items-center gap-3 text-sm font-medium max-w-sm">
            {/* Product image thumbnail if available */}
            {state.product?.imageUrl && (
              <img 
                src={state.product.imageUrl} 
                alt="" 
                className="size-10 rounded-lg bg-white/20 object-cover flex-shrink-0"
              />
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="size-2 bg-white rounded-full animate-pulse flex-shrink-0" />
                <span className="truncate">
                  {state.product?.name || `UPC: ${state.barcode}`}
                </span>
              </div>
              {state.product?.brand && (
                <p className="text-xs text-white/70 truncate mt-0.5">{state.product.brand}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Update Price Sheet - modern bottom sheet */}
      <UpdatePriceSheet
        isOpen={state.phase === "confirm"}
        onClose={resetAll}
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
        onChangeProduct={() => {
          // TODO: Open product search modal
          addToast({ type: "info", title: "Coming soon", message: "Product search will be available soon" });
        }}
        onChangeStore={(storeId) => setSelectedStoreId(storeId)}
        onChangePriceBasis={(basis) => setEditedPriceBasis(basis)}
        onEditPrice={(cents) => setEditedPriceCents(cents)}
        onToggleStoreBrand={(val) => setIsStoreBrand(val)}
        isSaving={isSaving}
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
