"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import Image from "next/image";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

import { useTabs } from "@/components/tabs/TabShell";

import { createScannerEngine } from "../../lib/scanner";
import type { ScanResult, ScannerEngine } from "../../lib/scanner";

import { useOwnerKey } from "@/lib/useOwnerKey";
import { useLocalStoreIds } from "@/lib/useLocalStoreIds";
import { useToast } from "@/components/ui/toast";
import { useProductLookup, type LookedUpProduct } from "@/lib/useProductLookup";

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

import { RotateCcw, Flashlight, FlashlightOff, Camera, X, Loader2, Keyboard, Receipt, Scan } from "lucide-react";

import { StoreMapSelect, type StoreOption } from "@/components/scan/StoreMapSelect";
import { ManualProductEntry } from "@/components/scan/ManualProductEntry";
import { ReceiptScanMode } from "@/components/scan/ReceiptScanMode";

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
} from "@/lib/training/recordTrainingData";
import { cropVideoFrameToPrice, calculatePriceTagROI } from "@/lib/training/cropImageToROI";

// Dev mode check - only show debug UI in development
const IS_DEV = process.env.NODE_ENV === "development";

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
// Target: 4 OCRs/second = 250ms total cycle
// With 150ms scan interval, use 100ms stability for quick lock-in
const PRICE_STABILITY_MS = 100;

export default function ScanTab() {
  const { activeTab, setActiveTab } = useTabs();
  const ownerKey = useOwnerKey();
  const { currentStoreId, setCurrent } = useLocalStoreIds();
  const { addToast } = useToast();

  // Convex calls
  const ensureSeeded = useMutation(api.stores.ensureSeeded);
  const confirmShelfScan = useMutation(api.scans.confirmShelfScan);

  // Fetch stores list (only visible locations for PWA)
  const storesList = useQuery(api.stores.listVisibleStoreLocations, {});

  // Product lookup hook
  const {
    lookupProduct,
    reset: resetProductLookup,
  } = useProductLookup();

  // Local UI state - initialize to null for consistent SSR/client hydration
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [isStoreBrand, setIsStoreBrand] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  // Manual barcode entry state
  const [showManualBarcodeEntry, setShowManualBarcodeEntry] = useState(false);
  const [manualBarcodeInput, setManualBarcodeInput] = useState("");
  const [manualBarcodeError, setManualBarcodeError] = useState<string | null>(null);

  // Price editing state (for UpdatePriceSheet callbacks)
  const [editedPriceCents, setEditedPriceCents] = useState<number | null>(null);
  const [editedPriceBasis, setEditedPriceBasis] = useState<PriceBasis | null>(null);

  // Scan mode selection (barcode vs receipt)
  const [scanMode, setScanMode] = useState<'barcode' | 'receipt' | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  // State machine for scan workflow - MUST be defined before effects that use it
  const [state, dispatch] = useReducer(scanReducer, initialState);

  // Keep selected store synced when local store changes
  useEffect(() => {
    if (currentStoreId && !selectedStoreId) setSelectedStoreId(currentStoreId);
  }, [currentStoreId, selectedStoreId]);

  // Initialize mounted state to fix hydration
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Auto-start barcode mode when store is selected
  useEffect(() => {
    if (isMounted && selectedStoreId && scanMode === null && state.phase === "storeSelect") {
      setScanMode('barcode');
      dispatch({ type: "SELECT_STORE" });
      void ensureBarcodeScannerRunning();
    }
  }, [isMounted, selectedStoreId, scanMode, state.phase]);

  useEffect(() => {
    ensureSeeded?.({}).catch(() => {});
  }, [ensureSeeded]);

  // Try to lock screen orientation to portrait while the Scan tab is active.
  useEffect(() => {
    let active = true;

    (async () => {
      if (!active) return;
      if (activeTab === "scan") {
        const ok = await lockToPortrait();
        if (!ok && !orientationNoticeShownRef.current) {
          // Only show user-facing notice once per session if locking failed.
          orientationNoticeShownRef.current = true;
          addToast({
            type: "info",
            title: "Rotation lock unavailable",
            message:
              "Could not lock to portrait on this device/browser. If you need a stable orientation, enable rotation lock in system settings or use the PWA on Android.",
          });
        }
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
  }, [activeTab, addToast]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trainingCanvasRef = useRef<HTMLCanvasElement | null>(null); // For capturing training images
  const barcodeEngineRef = useRef<ScannerEngine | null>(null);
  const priceEngineRef = useRef<ScannerEngine | null>(null);
  const orientationNoticeShownRef = useRef<boolean>(false);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [liveBarcode, setLiveBarcode] = useState<string | null>(null);

  // OCR debug display - shows raw text from model/LLM
  const [ocrDebugText, setOcrDebugText] = useState<string | null>(null);
  const [ocrDebugConfidence, setOcrDebugConfidence] = useState<number | null>(null);
  const [lastOcrTime, setLastOcrTime] = useState<number | null>(null);

  // Capture button state (for Safari/iOS API mode)
  const [useCaptureButton, setUseCaptureButton] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);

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
      setIsStoreBrand(false);
      setShowManualBarcodeEntry(false);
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
        setShowManualBarcodeEntry(false); // Manual entry handled via productNotFound phase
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
      }).catch(err => {
        if (IS_DEV) console.error("[Training Data] Failed to record:", err);
      });
    }

    // Only process successful price results
    if (result.kind !== "price") return;
    if (phaseRef.current !== "scanningPrice") return;

    const now = Date.now();
    const rawText = result.value;
    
    // Update OCR debug display (only in dev mode)
    if (IS_DEV) {
      const rawOcrText = typeof result.raw === 'string' ? result.raw : rawText;
      setOcrDebugText(rawOcrText);
      setOcrDebugConfidence(result.confidence ?? null);
      setLastOcrTime(now);
      console.log(`[OCR Debug] Raw: "${rawOcrText}" | Parsed: "${rawText}" | Confidence: ${result.confidence ?? 'N/A'}`);
    }

    // Parse and infer price data
    const priceCents = parsePriceToCents(rawText);
    if (priceCents === null) return;

    // Lock immediately on first valid price read to save LLM tokens
    // Previously required stabilization (same price for 100ms) but this wasted scans
    
    // Infer price basis from the OCR text
    const inferred = inferPriceBasis(rawText, priceCents);
    
    // Enhance inferred data with OCR-extracted unit price if available
    if (result.priceData) {
      // If OCR extracted a unit price directly, use it (more accurate)
      if (result.priceData.unitPrice) {
        const unitPriceCents = Math.round(parseFloat(result.priceData.unitPrice) * 100);
        if (!isNaN(unitPriceCents)) {
          inferred.unitPriceCents = unitPriceCents;
          inferred.unitBasis = result.priceData.unitBasis || undefined;
        }
      }
      // If OCR detected promotion text, include it
      if (result.priceData.promoText && !inferred.promotionText) {
        inferred.promotionText = result.priceData.promoText;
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
  }, [addToast, torchAvailable, torchOn]);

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
        // Use PaddleOCR ONNX engine for faster, more accurate OCR
        const engine = createScannerEngine("paddleocr");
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
          })
          .catch((err) => {
            console.error("Error starting price OCR", err);
          });
      }
    }

    if (!shouldRunPrice && priceEngineRef.current) {
      priceEngineRef.current.stop();
      priceEngineRef.current = null;
      setUseCaptureButton(false);
      setIsCapturing(false);
    }
  }, [state.phase, activeTab, handlePriceResult]);

  // ---------- Capture button handler (for Safari/iOS API mode) ----------
  const handleCapturePrice = useCallback(async () => {
    if (!priceEngineRef.current) return;
    if (isCapturing) return;
    
    const engine = priceEngineRef.current;
    if (!engine.captureNow) return;
    
    setIsCapturing(true);
    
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
  };

  const toggleScanMode = () => {
    if (scanMode === 'barcode') {
      setScanMode('receipt');
    } else if (scanMode === 'receipt') {
      setScanMode('barcode');
    }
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

  // ---------- Synchronous frame capture (must happen IMMEDIATELY on button press) ----------
  const captureFrameSync = useCallback((): HTMLCanvasElement | null => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) {
      if (IS_DEV) console.warn("[ScanTab] No video frame available for capture");
      return null;
    }

    // Create canvas immediately
    if (!trainingCanvasRef.current) {
      trainingCanvasRef.current = document.createElement("canvas");
    }
    const canvas = trainingCanvasRef.current;
    
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      if (IS_DEV) console.warn("[ScanTab] Could not get canvas context");
      return null;
    }

    // OPTIMIZATION: Crop during draw, not after
    // This avoids creating a second canvas and saves ~50-100ms
    if (state.phase === "scanningPrice") {
      const roi = calculatePriceTagROI(video);
      if (roi) {
        // Draw only the ROI region, directly to canvas
        canvas.width = roi.width;
        canvas.height = roi.height;
        ctx.drawImage(video, roi.x, roi.y, roi.width, roi.height, 0, 0, roi.width, roi.height);
        if (IS_DEV) console.log("[ScanTab] ✅ Frame captured and cropped to ROI (optimized draw)");
        return canvas;
      }
    }

    // Fallback: draw full frame
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    if (IS_DEV) console.log("[ScanTab] ✅ Frame captured (full)");
    return canvas;
  }, [state.phase]);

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

    if (!deferredRecord) {
      if (IS_DEV) console.warn("[ScanTab Training] Failed to create deferred training record");
      return;
    }

    // Queue async upload in background (doesn't block UI)
    // Encoding to base64 happens here, not on UI thread
    setTimeout(() => {
      // Now encode to base64 (expensive operation, but in background)
      const finalizedRecord = finalizeTrainingScanRecord(deferredRecord);

      if (IS_DEV) {
        console.log("[ScanTab Training] Sending to API...", {
          imageSize: finalizedRecord.imageBase64.length,
          userCorrected: finalizedRecord.userCorrected,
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
  }, [state.inferredPrice, selectedStoreId]);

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

      // OPTIMIZATION: Fire Convex mutation without awaiting
      // This saves ~300-500ms by not blocking on network latency
      confirmShelfScan({
        ownerKey: ownerKey || "anon",
        upc: state.normalizedBarcode || state.barcode!,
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
      }).catch(err => {
        // Handle error asynchronously (don't block UI)
        console.error("Save failed:", err);
        addToast({ 
          type: "error", 
          title: "Save failed", 
          message: err instanceof Error ? err.message : "Please try again",
        });
      });

      // Play success sound and haptic IMMEDIATELY (don't wait for DB write)
      playSaveSuccessSound();
      triggerHaptic("success");

      // Capture frame IMMEDIATELY (synchronously), then record async
      const capturedFrame = captureFrameSync();
      recordTrainingFromCapture(
        capturedFrame,
        state.inferredPrice?.displayPriceCents ? state.inferredPrice.displayPriceCents / 100 : undefined,
        priceData.priceCents / 100,
        state.barcode
      );

      addToast({ 
        type: "success", 
        title: "Price saved!", 
        message: "Thanks for keeping prices fresh 🙏" 
      });
      
      resetAll();
      setIsSaving(false);  // Allow next save immediately
    } catch (err) {
      console.error("UI error:", err);
      const errorMessage = err instanceof Error ? err.message : "Please try again";
      addToast({ 
        type: "error", 
        title: "Error", 
        message: errorMessage,
      });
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

      // OPTIMIZATION: Fire Convex mutation without awaiting
      confirmShelfScan({
        ownerKey: ownerKey || "anon",
        upc: state.normalizedBarcode || state.barcode!,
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
      }).catch(err => {
        console.error("Save failed:", err);
        addToast({ 
          type: "error", 
          title: "Save failed", 
          message: err instanceof Error ? err.message : "Please try again",
        });
      });

      // Play success sound and haptic IMMEDIATELY
      playSaveSuccessSound();
      triggerHaptic("success");

      // Capture frame IMMEDIATELY (synchronously), then record async
      const capturedFrame = captureFrameSync();
      recordTrainingFromCapture(
        capturedFrame,
        state.inferredPrice?.displayPriceCents ? state.inferredPrice.displayPriceCents / 100 : undefined,
        priceData.priceCents / 100,
        state.barcode
      );

      addToast({ 
        type: "success", 
        title: "Added to basket!", 
        message: `${quantity}${estimatedWeight ? ` ${priceData.priceBasis}` : ''} added` 
      });
      
      setActiveTab("basket");
      resetAll();
      setIsSaving(false);  // Allow next save immediately
    } catch (err) {
      console.error("UI error:", err);
      const errorMessage = err instanceof Error ? err.message : "Please try again";
      addToast({ 
        type: "error", 
        title: "Error", 
        message: errorMessage,
      });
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
        // Different text for capture button mode vs continuous scanning
        if (useCaptureButton) {
          return isCapturing 
            ? "Reading price..." 
            : "Frame the shelf tag and tap to capture.";
        }
        return "Now scan the price on the shelf tag.";
      case "confirm":
        return "Review and save the price.";
      default:
        return "";
    }
  }, [state.phase, useCaptureButton, isCapturing]);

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
    setShowManualBarcodeEntry(false);
  }, []);

  return (
    <>
      {/* Store Selection Screen - Map-first view with bottom sheet */}
      {state.phase === "storeSelect" && !selectedStoreId && (
        <StoreMapSelect
          stores={storeOptions}
          lastStoreId={currentStoreId}
          onSelectStore={handleSelectStore}
        />
      )}

      {/* Receipt Scan Mode */}
      {scanMode === 'receipt' && selectedStoreId && currentStore && (
        <ReceiptScanMode
          storeId={selectedStoreId}
          storeName={currentStore.name}
          onBack={() => setScanMode('barcode')}
          onReceiptProcessed={(data) => {
            console.log('Receipt processed:', data);
            // TODO: Handle receipt data and populate products
          }}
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

      {/* Camera View - shown during active barcode scanning (not during manual entry or receipt mode) */}
      {state.phase !== "storeSelect" && state.phase !== "productNotFound" && scanMode === 'barcode' && (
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

              {/* Scan mode switcher button - toggle between barcode and receipt */}
              {selectedStoreId && state.phase !== "storeSelect" && (
                <button
                  type="button"
                  onClick={toggleScanMode}
                  className="p-2 rounded-xl bg-black/50 backdrop-blur-sm border border-white/20 hover:bg-white/10 transition-colors"
                  aria-label={`Switch to ${scanMode === 'barcode' ? 'receipt' : 'barcode'} scan mode`}
                  title={`Switch to ${scanMode === 'barcode' ? 'receipt' : 'barcode'} scanning`}
                >
                  {scanMode === 'barcode' ? (
                    <Receipt className="size-5 text-white/70" />
                  ) : (
                    <Scan className="size-5 text-white/70" />
                  )}
                </button>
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

      {/* Central framing box - different sizes for barcode vs price */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div
          className={`relative rounded-2xl border-2 transition-all duration-200 ${
            state.phase === "scanningPrice" 
              ? "w-[80%] max-w-[350px] h-28" // Taller for price (capture full tag)
              : "w-3/4 max-w-xs h-32" // Taller for barcodes
          } ${
            barcodePing && state.phase === "scanningBarcode" ? "border-green-300 shadow-lg shadow-green-500/30" : frameBorderClasses
          }`}
        >
          {/* Capture button - shown during price scanning in capture mode (Safari/iOS) */}
          {state.phase === "scanningPrice" && useCaptureButton && (
            <button
              type="button"
              onClick={handleCapturePrice}
              disabled={isCapturing}
              className={`absolute inset-0 m-auto w-16 h-16 rounded-full pointer-events-auto transition-all duration-200 flex items-center justify-center ${
                isCapturing 
                  ? "bg-blue-500/80 scale-95" 
                  : "bg-white/20 hover:bg-white/30 active:scale-95 active:bg-blue-500/60"
              } backdrop-blur-sm border-2 border-white/50 shadow-lg`}
              aria-label="Capture price"
            >
              {isCapturing ? (
                <Loader2 className="size-7 text-white animate-spin" />
              ) : (
                <Camera className="size-7 text-white" />
              )}
            </button>
          )}
        </div>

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

      {/* Locked barcode indicator during price scan - shows product info */}
      {state.phase === "scanningPrice" && state.barcode && (
        <div className="absolute bottom-32 inset-x-0 flex justify-center pointer-events-none px-4">
          <div className="bg-emerald-500/90 backdrop-blur-sm text-white px-4 py-3 rounded-2xl flex items-center gap-3 text-sm font-medium max-w-sm">
            {/* Product image thumbnail if available */}
            {state.product?.imageUrl && (
              <Image 
                src={state.product.imageUrl} 
                alt="Product thumbnail" 
                width={40}
                height={40}
                className="rounded-lg bg-white/20 object-cover flex-shrink-0"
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
