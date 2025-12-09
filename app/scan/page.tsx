"use client";

import React, {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";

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
  | { type: "CONFIRM" }
  | { type: "BACK_ONE_STEP" };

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

    case "CONFIRM":
      if (state.phase !== "priceLocked") return state;
      return { ...state, phase: "confirm" };

    case "BACK_ONE_STEP":
      if (state.phase === "scanningPrice") {
        // go back to barcode step, keep barcode cleared
        return { phase: "scanningBarcode", barcode: undefined, price: undefined };
      }
      if (state.phase === "priceLocked" || state.phase === "confirm") {
        // go back to price step
        return { phase: "scanningPrice", barcode: state.barcode, price: undefined };
      }
      return state;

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

  // Scandit container (NOT a <video> anymore)
  const scanContainerRef = useRef<HTMLDivElement | null>(null);

  const barcodeEngineRef = useRef<ScannerEngine | null>(null);
  const priceEngineRef = useRef<ScannerEngine | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [liveBarcode, setLiveBarcode] = useState<string | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);

  const [priceScanActive, setPriceScanActive] = useState(false);
  const [priceLockFlash, setPriceLockFlash] = useState(false);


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
    window.setTimeout(() => setBarcodeLockFlash(false), 220);
  }, []);

const handlePriceResult = useCallback((result: ScanResult) => {
  if (result.kind !== "price") return;
  if (phaseRef.current !== "scanningPrice") return;

  console.log("[ScanPage] Price from Smart Label:", result.value);

  // Lock immediately — Smart Label already does heavy confidence work.
  const value = result.value;
  dispatch({ type: "PRICE_LOCKED", value });

  // Stop the “scanning” animation and flash once to confirm
  setPriceScanActive(false);
  setPriceLockFlash(true);
  window.setTimeout(() => setPriceLockFlash(false), 250);
}, []);

  // ---------- Start barcode scanning (Scandit) ----------

  const startScanning = useCallback(async () => {
    const container = scanContainerRef.current;
    if (!container) return;

    try {
      setCameraError(null);

      if (!barcodeEngineRef.current) {
        const engineKind: ScanKind = "barcode";
        const engine = createScannerEngine("scandit", engineKind);
        barcodeEngineRef.current = engine;
        engine.onResult(handleBarcodeResult);

        await engine.start({
          // treat this as a generic HTMLElement; engine knows what to do
          videoElement: container as any,
          kind: engineKind,
        });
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
    if (!scanContainerRef.current) return;
    void startScanning();
  }, [startScanning]);

 // ---------- Manage price capture via Scandit Smart Label ----------
// ---------- Manage price capture via Scandit Smart Label ----------
useEffect(() => {
  const shouldRunPrice = state.phase === "scanningPrice";

  if (shouldRunPrice && scanContainerRef.current) {
    setPriceScanActive(true);

    if (!priceEngineRef.current) {
      const engineKind: ScanKind = "price";
      const engine = createScannerEngine("scandit-label", engineKind);
      priceEngineRef.current = engine;
      engine.onResult(handlePriceResult);

      engine
        .start({
          containerElement: scanContainerRef.current,
          kind: engineKind,
        })
        .catch((err) => {
          console.error("Error starting Smart Label price capture", err);
          setPriceScanActive(false);
        });
    }
  } else if (!shouldRunPrice && priceEngineRef.current) {
    setPriceScanActive(false);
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

  // Only show captured-data sheet once price is locked (so it never hides the instructions)
  const showBottomSheet =
    state.phase === "priceLocked" || state.phase === "confirm";

  const canGoBackOneStep =
    state.phase === "scanningPrice" ||
    state.phase === "priceLocked" ||
    state.phase === "confirm";

  // ---------- Render ----------

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-black text-white">
      {/* Scandit view container – Scandit owns camera + overlay here */}
      <div
        ref={scanContainerRef}
        className="absolute inset-0 z-0 w-full h-full bg-black"
      />

      {/* Soft vignette to focus the center a bit, but let Scandit draw its own brackets */}
      <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_center,transparent_0,transparent_45%,rgba(0,0,0,0.75)_100%)]" />

      {/* Top bar with OpenAisle + back arrow */}
      <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between px-4 pt-4">
        <div className="flex items-center gap-3">
          {canGoBackOneStep && (
            <button
              type="button"
              onClick={() => dispatch({ type: "BACK_ONE_STEP" })}
              className="w-9 h-9 rounded-full bg-white/85 text-black flex items-center justify-center shadow-sm"
            >
              <span className="-ml-[1px] text-lg">‹</span>
            </button>
          )}
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold tracking-wide text-white">
              OpenAisle
            </span>
            <span className="text-[10px] text-gray-200 uppercase tracking-[0.2em]">
              Scan
            </span>
          </div>
        </div>

        {state.phase === "scanningBarcode" && liveBarcode && (
          <div className="px-2 py-1 rounded bg-black/70 text-[10px] font-mono border border-emerald-400/40">
            Reading: {liveBarcode}
          </div>
        )}
      </div>

      {/* Bottom instructional labels */}
      <div className="absolute inset-x-0 bottom-28 z-20 px-4 flex flex-col items-center gap-1 pointer-events-none">
        {showBarcodeCapturedBanner && (
          <div className="text-[11px] text-emerald-900 bg-emerald-400/90 px-3 py-1 rounded-full mb-1 shadow-md">
            Barcode captured — move to shelf price
          </div>
        )}

        <span className="text-[10px] uppercase tracking-wide text-gray-900 bg-white/90 px-2 py-1 rounded-full">
          {frameLabel}
        </span>
        <p className="text-[11px] text-gray-900 text-center bg-white/90 px-3 py-1 rounded-full max-w-xs shadow-sm">
          {statusText}
        </p>
      </div>

      {/* Captured-data sheet (only after price is locked) */}
      {showBottomSheet && (
        <div className="absolute inset-x-0 bottom-16 z-30">
          <Card className="mx-0 rounded-t-3xl rounded-b-none border-t border-zinc-200 bg-white/98 text-zinc-900 shadow-[0_-6px_18px_rgba(0,0,0,0.18)]">
            <CardHeader className="pt-3 pb-1 px-4 flex flex-col items-center gap-2">
              {/* Handle INSIDE the sheet */}
              <button
                type="button"
                onClick={() => setSheetOpen((open) => !open)}
                className="w-10 h-1.5 rounded-full bg-zinc-300"
              />
              <CardTitle className="text-sm font-semibold">
                Captured data
              </CardTitle>
            </CardHeader>

            <CardContent
              className={`px-4 transition-[max-height,opacity] duration-250 overflow-hidden ${
                sheetOpen ? "max-h-40 opacity-100 pb-2" : "max-h-0 opacity-0"
              }`}
            >
              <div className="text-xs space-y-2">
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
              </div>
            </CardContent>

            <CardFooter className="px-4 pb-4 pt-2 flex justify-between gap-2 border-t border-zinc-200/70">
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

      {/* Bottom nav (unchanged behavior, light theme) */}
      <nav className="absolute inset-x-0 bottom-0 z-30 h-16 bg-white text-zinc-900 flex items-center justify-around border-t border-zinc-200">
        <button
          type="button"
          className="flex flex-col items-center justify-center text-[11px] gap-0.5 opacity-80"
        >
          <NotebookPen className="w-5 h-5" />
          <span>List</span>
        </button>
        <button
          type="button"
          className="flex flex-col items-center justify-center text-[11px] gap-0.5 opacity-80"
        >
          <Search className="w-5 h-5" />
          <span>Search</span>
        </button>
        <button
          type="button"
          className="flex flex-col items-center justify-center text-[11px] gap-0.5"
        >
          <div className="rounded-full bg-emerald-500 text-black w-11 h-11 flex items-center justify-center shadow-[0_0_18px_rgba(16,185,129,0.8)]">
            <ScanLine className="w-5 h-5" />
          </div>
          <span className="mt-[1px]">Scan</span>
        </button>
        <button
          type="button"
          className="flex flex-col items-center justify-center text-[11px] gap-0.5 opacity-80"
        >
          <Store className="w-5 h-5" />
          <span>Market</span>
        </button>
        <button
          type="button"
          className="flex flex-col items-center justify-center text-[11px] gap-0.5 opacity-80"
        >
          <User className="w-5 h-5" />
          <span>You</span>
        </button>
      </nav>

      {cameraError && (
        <div className="absolute inset-x-0 top-16 z-40 px-4">
          <p className="text-xs text-red-400 text-center bg-black/80 px-3 py-2 rounded-xl">
            Camera error: {cameraError}
          </p>
        </div>
      )}
    </main>
  );
}
