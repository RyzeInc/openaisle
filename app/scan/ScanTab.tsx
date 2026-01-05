"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

import { useTabs } from "@/components/tabs/TabShell";
import { Button } from "@/components/ui/button";

import { createScannerEngine } from "../../lib/scanner";
import type { ScanResult, ScannerEngine } from "../../lib/scanner";

import { useOwnerKey } from "@/lib/useOwnerKey";
import { useLocalStoreIds } from "@/lib/useLocalStoreIds";
import { useToast } from "@/components/ui/toast";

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

import { RotateCcw, Flashlight, FlashlightOff, Camera, X } from "lucide-react";

import { StoreSelectScreen, type StoreOption } from "@/components/scan/StoreSelectScreen";

// ---------- tiny beep on barcode lock ----------
function playBeep() {
  try {
    const AudioCtx = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = 880;
    gain.gain.value = 0.03;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    window.setTimeout(() => {
      osc.stop();
      ctx.close().catch(() => {});
    }, 70);
  } catch {
    // ignore
  }
}

// ---------- State machine types ----------
type ScanPhase = "storeSelect" | "scanningBarcode" | "scanningPrice" | "confirm";

interface ScanState {
  phase: ScanPhase;
  barcode?: string;
  rawPriceText?: string;
  inferredPrice?: InferredPriceData;
}

type ScanEvent =
  | { type: "SELECT_STORE" }
  | { type: "BARCODE_LOCKED"; value: string }
  | { type: "PRICE_LOCKED"; rawText: string; inferred: InferredPriceData }
  | { type: "RESET" }
  | { type: "BACK" }
  | { type: "END_TRIP" };

const initialState: ScanState = {
  phase: "storeSelect",
  barcode: undefined,
  rawPriceText: undefined,
  inferredPrice: undefined,
};

function scanReducer(state: ScanState, event: ScanEvent): ScanState {
  switch (event.type) {
    case "SELECT_STORE":
      return { phase: "scanningBarcode", barcode: undefined, rawPriceText: undefined, inferredPrice: undefined };

    case "BARCODE_LOCKED":
      if (state.phase !== "scanningBarcode") return state;
      return { phase: "scanningPrice", barcode: event.value, rawPriceText: undefined, inferredPrice: undefined };

    case "PRICE_LOCKED":
      if (state.phase !== "scanningPrice") return state;
      return { 
        ...state, 
        phase: "confirm", 
        rawPriceText: event.rawText,
        inferredPrice: event.inferred,
      };

    case "RESET":
      return { phase: "scanningBarcode", barcode: undefined, rawPriceText: undefined, inferredPrice: undefined };

    case "BACK":
      if (state.phase === "scanningPrice") {
        return { phase: "scanningBarcode", barcode: undefined, rawPriceText: undefined, inferredPrice: undefined };
      }
      if (state.phase === "confirm") {
        return { ...state, phase: "scanningPrice" };
      }
      return state;

    case "END_TRIP":
      return { phase: "storeSelect", barcode: undefined, rawPriceText: undefined, inferredPrice: undefined };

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

  // Local UI state
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(currentStoreId ?? null);
  const [isStoreBrand, setIsStoreBrand] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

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
    }
  }, [state.phase]);

  const lastBarcodeValueRef = useRef<string | null>(null);
  const lastBarcodeSeenAtRef = useRef<number | null>(null);

  const lastPriceValueRef = useRef<string | null>(null);
  const lastPriceSeenAtRef = useRef<number | null>(null);

  // ---------- Result handlers ----------
  const handleBarcodeResult = useCallback((result: ScanResult) => {
    if (result.kind !== "barcode") return;
    if (phaseRef.current !== "scanningBarcode") return;

    const value = result.value;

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
      playBeep();
      dispatch({ type: "BARCODE_LOCKED", value });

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
    async (shouldSetPhaseToScanning: boolean) => {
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

  // ---------- Mock product match (in real app, would query Convex) ----------
  const productMatch: ProductMatch | null = useMemo(() => {
    if (!state.barcode) return null;
    // TODO: Query Convex for product by UPC
    return {
      id: state.barcode,
      name: `Product (UPC ${state.barcode})`,
      upc: state.barcode,
      isStoreBrand,
    };
  }, [state.barcode, isStoreBrand]);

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
        upc: state.barcode!, // Validated in validateScanData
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
        upc: state.barcode!, // Validated in validateScanData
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
      case "scanningPrice":
        return "Now scan the price on the shelf tag.";
      case "confirm":
        return "Review and save the price.";
      default:
        return "";
    }
  }, [state.phase]);

  const frameLabel = state.phase === "scanningBarcode" ? "Barcode" : "Price on shelf tag";

  const frameBorderClasses = useMemo(() => {
    if (state.phase === "scanningBarcode") return "border-green-400";
    if (state.phase === "scanningPrice") return "border-blue-400";
    if (state.phase === "confirm") return "border-emerald-400";
    return "border-white/20";
  }, [state.phase]);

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

      {/* Camera View - shown during active scanning */}
      {state.phase !== "storeSelect" && (
        <main className="h-screen w-screen overflow-hidden bg-black text-white relative">
          {/* Fullscreen camera */}
          <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover bg-black" autoPlay muted playsInline />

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
                {state.phase !== "scanningBarcode" && (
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

      {/* Locked barcode indicator during price scan */}
      {state.phase === "scanningPrice" && state.barcode && (
        <div className="absolute bottom-32 inset-x-0 flex justify-center pointer-events-none">
          <div className="bg-emerald-500/90 backdrop-blur-sm text-white px-4 py-2 rounded-2xl flex items-center gap-2 text-sm font-medium">
            <span className="size-2 bg-white rounded-full animate-pulse" />
            Barcode locked: {state.barcode}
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

      {/* Camera error */}
          {cameraError && (
            <div className="absolute inset-x-0 top-40 px-4">
              <div className="bg-red-500/90 backdrop-blur-sm text-white px-4 py-3 rounded-2xl text-sm text-center">
                <Camera className="size-5 mx-auto mb-2" />
                Camera error: {cameraError}
              </div>
            </div>
          )}
        </main>
      )}
    </>
  );
}
