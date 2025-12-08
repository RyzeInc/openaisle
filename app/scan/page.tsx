"use client";

import React, {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import Link from "next/link";

import { createScannerEngine } from "../../lib/scanner";
import type { ScanKind, ScannerEngine, ScanResult } from "../../lib/scanner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import {
  NotebookPen,
  Search,
  ScanLine,
  Store,
  User,
  ChevronLeft,
} from "lucide-react";

// ---------- Haptic helper ----------

function triggerHaptic(short: boolean = true) {
  if (typeof window === "undefined") return;
  const nav = window.navigator as any;
  if (typeof nav.vibrate === "function") {
    nav.vibrate(short ? 40 : [25, 35, 25]);
  }
}

// ---------- State machine ----------

type ScanPhase =
  | "idle"
  | "scanningBarcode"
  | "scanningPrice"
  | "priceLocked"
  | "confirm";

interface ScanState {
  phase: ScanPhase;
  barcode?: string;
  price?: string;
}

type ScanEvent =
  | { type: "START" }
  | { type: "BARCODE_LOCKED"; value: string }
  | { type: "PRICE_LOCKED"; value: string }
  | { type: "RESET" }
  | { type: "BACK_TO_BARCODE" }
  | { type: "CONFIRM" };

const initialState: ScanState = {
  phase: "idle",
  barcode: undefined,
  price: undefined,
};

function scanReducer(state: ScanState, event: ScanEvent): ScanState {
  switch (event.type) {
    case "START":
      return { phase: "scanningBarcode", barcode: undefined, price: undefined };
    case "BARCODE_LOCKED":
      if (state.phase !== "scanningBarcode") return state;
      return {
        phase: "scanningPrice",
        barcode: event.value,
        price: state.price,
      };
    case "PRICE_LOCKED":
      if (state.phase !== "scanningPrice") return state;
      return { ...state, phase: "priceLocked", price: event.value };
    case "BACK_TO_BARCODE":
      // Go back to barcode step and clear price
      return {
        phase: "scanningBarcode",
        barcode: undefined,
        price: undefined,
      };
    case "CONFIRM":
      if (state.phase !== "priceLocked") return state;
      return { ...state, phase: "confirm" };
    case "RESET":
      return initialState;
    default:
      return state;
  }
}

const PRICE_STABILITY_MS = 900;

// ---------- Component ----------

export default function ScanPage() {
  const [state, dispatch] = useReducer(scanReducer, initialState);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const barcodeEngineRef = useRef<ScannerEngine | null>(null);
  const priceEngineRef = useRef<ScannerEngine | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [liveBarcode, setLiveBarcode] = useState<string | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);

  const phaseRef = useRef<ScanPhase>(state.phase);
  useEffect(() => {
    phaseRef.current = state.phase;
    if (state.phase !== "scanningBarcode") {
      setLiveBarcode(null);
    }
  }, [state.phase]);

  const lastPriceValueRef = useRef<string | null>(null);
  const lastPriceSeenAtRef = useRef<number | null>(null);

  const [barcodeLockFlash, setBarcodeLockFlash] = useState(false);

  // ---------- Result handlers ----------

  const handleBarcodeResult = useCallback((result: ScanResult) => {
    if (result.kind !== "barcode") return;
    if (phaseRef.current !== "scanningBarcode") return;

    const value = result.value;
    setLiveBarcode(value);
    console.log("[ScanPage] Barcode from Scandit:", value);

    dispatch({ type: "BARCODE_LOCKED", value });
    triggerHaptic(true);

    setBarcodeLockFlash(true);
    window.setTimeout(() => setBarcodeLockFlash(false), 250);
  }, []);

  const handlePriceResult = useCallback((result: ScanResult) => {
    if (result.kind !== "price") return;
    if (phaseRef.current !== "scanningPrice") return;

    const now = Date.now();
    const value = result.value;

    if (lastPriceValueRef.current === value) {
      const firstSeen = lastPriceSeenAtRef.current ?? now;
      if (now - firstSeen >= PRICE_STABILITY_MS) {
        dispatch({ type: "PRICE_LOCKED", value });
        triggerHaptic(false);
        lastPriceValueRef.current = null;
        lastPriceSeenAtRef.current = null;
      }
    } else {
      lastPriceValueRef.current = value;
      lastPriceSeenAtRef.current = now;
    }
  }, []);

  // ---------- Start barcode scanning ----------

  const startScanning = useCallback(async () => {
    if (!videoRef.current) return;

    try {
      setCameraError(null);

      if (!barcodeEngineRef.current) {
        const engineKind: ScanKind = "barcode";
        const engine = createScannerEngine("scandit", engineKind);
        barcodeEngineRef.current = engine;
        engine.onResult(handleBarcodeResult);

        await engine.start({
          videoElement: videoRef.current,
          kind: engineKind,
        });
      } else {
        // If we already had an engine, stop and restart it cleanly
        await barcodeEngineRef.current.stop();
        barcodeEngineRef.current = null;
        await startScanning();
        return;
      }

      dispatch({ type: "START" });
    } catch (err) {
      console.error("Error starting barcode scanner", err);
      setCameraError(
        err instanceof Error ? err.message : "Unable to access camera."
      );
    }
  }, [handleBarcodeResult]);

  useEffect(() => {
    if (!videoRef.current) return;
    void startScanning();
  }, [startScanning]);

  // ---------- Manage Tesseract price OCR ----------

  useEffect(() => {
    const shouldRunPrice = state.phase === "scanningPrice";

    if (shouldRunPrice && videoRef.current) {
      if (!priceEngineRef.current) {
        const engineKind: ScanKind = "price";
        const engine = createScannerEngine("tesseract", engineKind);
        priceEngineRef.current = engine;
        engine.onResult(handlePriceResult);

        engine
          .start({
            videoElement: videoRef.current,
            kind: engineKind,
          })
          .catch((err) => {
            console.error("Error starting price OCR", err);
          });
      }
    }

    if (!shouldRunPrice && priceEngineRef.current) {
      void priceEngineRef.current.stop();
      priceEngineRef.current = null;
    }
  }, [state.phase, handlePriceResult]);

  // ---------- Cleanup ----------

  useEffect(() => {
    return () => {
      void barcodeEngineRef.current?.stop();
      void priceEngineRef.current?.stop();
    };
  }, []);

  // ---------- UI helpers ----------

  const resetAll = () => {
    dispatch({ type: "RESET" });
    lastPriceValueRef.current = null;
    lastPriceSeenAtRef.current = null;
    setLiveBarcode(null);
    setSheetOpen(false);

    // restart barcode engine from scratch
    void (async () => {
      if (barcodeEngineRef.current) {
        await barcodeEngineRef.current.stop();
        barcodeEngineRef.current = null;
      }
      if (videoRef.current) {
        await startScanning();
      }
    })();
  };

  const backToBarcode = () => {
    dispatch({ type: "BACK_TO_BARCODE" });
    lastPriceValueRef.current = null;
    lastPriceSeenAtRef.current = null;
    setSheetOpen(false);

    // restart full scanning flow
    void (async () => {
      if (barcodeEngineRef.current) {
        await barcodeEngineRef.current.stop();
        barcodeEngineRef.current = null;
      }
      if (videoRef.current) {
        await startScanning();
      }
    })();
  };

  const statusText = (() => {
    switch (state.phase) {
      case "idle":
        return "Initializing camera…";
      case "scanningBarcode":
        return "Align the barcode inside the frame and hold steady.";
      case "scanningPrice":
        return "Now align the shelf price inside the same frame.";
      case "priceLocked":
        return "Review the detected price and confirm.";
      case "confirm":
        return "Data confirmed (hook this up to Convex).";
      default:
        return "";
    }
  })();

  const showBarcodeCapturedBanner =
    state.phase === "scanningPrice" ||
    state.phase === "priceLocked" ||
    state.phase === "confirm";

  const frameLabel =
    state.phase === "scanningBarcode" ? "Barcode" : "Price on shelf tag";

  const showBottomSheet =
    state.phase === "scanningPrice" ||
    state.phase === "priceLocked" ||
    state.phase === "confirm";

  const showBackArrow =
    state.phase === "scanningPrice" || state.phase === "priceLocked";

  // ---------- Render ----------

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-white text-gray-900">
      {/* Camera + Scandit view layer */}
      <div className="absolute inset-0 z-0">
        <video
          ref={videoRef}
          className="w-full h-full object-cover bg-black"
          autoPlay
          muted
          playsInline
        />
      </div>

      {/* Lightened vignette to focus center */}
      <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_center,transparent_0,transparent_45%,rgba(0,0,0,0.45)_100%)]" />

      {/* Top overlay */}
      <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between px-4 pt-4 pointer-events-none">
        <div className="flex items-center gap-3 pointer-events-auto">
          {showBackArrow && (
            <button
              type="button"
              onClick={backToBarcode}
              className="w-8 h-8 rounded-full bg-white/90 border border-gray-200 flex items-center justify-center shadow-sm"
            >
              <ChevronLeft className="w-4 h-4 text-gray-700" />
            </button>
          )}
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold tracking-wide">
              OpenAisle
            </span>
            <span className="text-[10px] text-gray-500 uppercase tracking-[0.2em]">
              Scan
            </span>
          </div>
        </div>

        {state.phase === "scanningBarcode" && liveBarcode && (
          <div className="px-2 py-1 rounded bg-white/90 text-[10px] font-mono border border-emerald-300 text-gray-800 pointer-events-auto shadow-sm">
            Reading: {liveBarcode}
          </div>
        )}
      </div>

      {/* Center overlay: basic frame + flash on barcode lock */}
      <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
        <div className="relative w-[72%] max-w-xs h-40">
          {/* Soft frame just to guide user; Scandit draws its own boxes on top */}
          <div className="absolute inset-0 rounded-3xl border-[2px] border-white/70 shadow-[0_0_20px_rgba(0,0,0,0.25)]" />

          {/* Quick flash when barcode is captured */}
          {barcodeLockFlash && (
            <div className="absolute inset-1 rounded-2xl border-[2px] border-emerald-400 shadow-[0_0_25px_rgba(16,185,129,0.9)] opacity-90" />
          )}
        </div>
      </div>

      {/* Frame label + status + banner */}
      <div className="absolute inset-x-0 bottom-28 z-20 px-4 flex flex-col items-center gap-2 pointer-events-none">
        {showBarcodeCapturedBanner && (
          <div className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full mb-1 shadow-sm transition-opacity duration-300">
            Barcode captured — move to shelf price
          </div>
        )}

        <span className="text-[10px] uppercase tracking-wide text-gray-700 bg-white/90 px-2 py-1 rounded-full border border-gray-200 shadow-sm">
          {frameLabel}
        </span>
        <p className="text-[11px] text-gray-700 text-center bg-white/85 px-3 py-1 rounded-full max-w-xs border border-gray-200 shadow-sm transition-opacity duration-300">
          {statusText}
        </p>
      </div>

      {/* Bottom sheet for captured data */}
      {showBottomSheet && (
        <div
          className={`absolute inset-x-0 bottom-20 z-30 transition-transform duration-300 ${
            sheetOpen ? "translate-y-0" : "translate-y-[62%]"
          }`}
        >
          <div className="flex justify-center mb-1">
            <button
              type="button"
              className="w-12 h-1.5 rounded-full bg-gray-400/80"
              onClick={() => setSheetOpen((open) => !open)}
            />
          </div>

          <Card className="rounded-t-3xl border-t border-gray-200 bg-white/95 text-gray-900 shadow-lg">
            <CardHeader className="pb-2 pt-2 px-4 flex flex-row items-center justify-between">
              <CardTitle className="text-sm">Captured data</CardTitle>
              <span className="text-[10px] text-gray-500">
                {sheetOpen ? "Tap handle to collapse" : "Tap handle to expand"}
              </span>
            </CardHeader>
            <CardContent className="px-4 pb-2 text-xs space-y-2">
              <div className="flex justify-between items-center">
                <p className="text-gray-500">Barcode</p>
                <p className="font-mono text-[11px]">
                  {state.barcode ?? "—"}
                </p>
              </div>
              <div className="flex justify-between items-center">
                <p className="text-gray-500">Price</p>
                <p className="font-mono">
                  {state.price ? `$${state.price}` : "— not locked yet —"}
                </p>
              </div>
            </CardContent>
            <CardFooter className="px-4 pb-4 flex justify-between gap-2">
              {state.phase === "priceLocked" ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={resetAll}
                  >
                    Reset
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => dispatch({ type: "CONFIRM" })}
                  >
                    Confirm
                  </Button>
                </>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={resetAll}
                >
                  Reset
                </Button>
              )}
            </CardFooter>
          </Card>
        </div>
      )}

      {/* Bottom nav — clickable with next/link */}
      <nav className="absolute inset-x-0 bottom-0 z-30 h-20 bg-white text-gray-800 flex items-center justify-around border-t border-gray-200 shadow-[0_-4px_12px_rgba(0,0,0,0.06)]">
        {/* List */}
        <Link
          href="/list"
          className="flex flex-col items-center justify-center text-xs gap-1"
        >
          <NotebookPen className="w-6 h-6" />
          <span className="text-[11px]">List</span>
        </Link>

        {/* Search */}
        <Link
          href="/search"
          className="flex flex-col items-center justify-center text-xs gap-1"
        >
          <Search className="w-6 h-6" />
          <span className="text-[11px]">Search</span>
        </Link>

        {/* Scan (current tab) */}
        <Link
          href="/scan"
          className="flex flex-col items-center justify-center text-xs gap-1"
        >
          <div className="rounded-full bg-emerald-500 text-black w-12 h-12 flex items-center justify-center shadow-[0_0_18px_rgba(16,185,129,0.8)]">
            <ScanLine className="w-6 h-6" />
          </div>
          <span className="text-[11px] font-semibold text-emerald-600">
            Scan
          </span>
        </Link>

        {/* Market */}
        <Link
          href="/market"
          className="flex flex-col items-center justify-center text-xs gap-1"
        >
          <Store className="w-6 h-6" />
          <span className="text-[11px]">Market</span>
        </Link>

        {/* You */}
        <Link
          href="/you"
          className="flex flex-col items-center justify-center text-xs gap-1"
        >
          <User className="w-6 h-6" />
          <span className="text-[11px]">You</span>
        </Link>
      </nav>

      {cameraError && (
        <div className="absolute inset-x-0 top-16 z-40 px-4">
          <p className="text-xs text-red-700 text-center bg-red-50 px-3 py-2 rounded-xl border border-red-200">
            Camera error: {cameraError}
          </p>
        </div>
      )}
    </main>
  );
}
