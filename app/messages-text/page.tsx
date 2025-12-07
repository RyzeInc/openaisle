"use client";

import React, {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";

import { createScannerEngine } from "../../lib/scanner";
import type {
  ScanResult,
  ScannerEngine,
  ScanKind,
} from "../../lib/scanner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from "@/components/ui/card";

// ---------- State machine types ----------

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

    case "CONFIRM":
      if (state.phase !== "priceLocked") return state;
      return { ...state, phase: "confirm" };

    case "RESET":
      return initialState;

    default:
      return state;
  }
}

// ---------- Stabilization constants ----------

const BARCODE_STABILITY_MS = 400;
const PRICE_STABILITY_MS = 900;

export default function ScanPage() {
  const [state, dispatch] = useReducer(scanReducer, initialState);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const barcodeEngineRef = useRef<ScannerEngine | null>(null);
  const priceEngineRef = useRef<ScannerEngine | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);

  // live barcode preview
  const [liveBarcode, setLiveBarcode] = useState<string | null>(null);

  // keep phase in ref for callbacks
  const phaseRef = useRef<ScanPhase>(state.phase);
  useEffect(() => {
    phaseRef.current = state.phase;
    if (state.phase !== "scanningBarcode") {
      setLiveBarcode(null);
    }
  }, [state.phase]);

  // stabilization refs
  const lastBarcodeValueRef = useRef<string | null>(null);
  const lastBarcodeSeenAtRef = useRef<number | null>(null);

  const lastPriceValueRef = useRef<string | null>(null);
  const lastPriceSeenAtRef = useRef<number | null>(null);

  // ---------- Result handlers ----------

  const handleBarcodeResult = useCallback((result: ScanResult) => {
    if (result.kind !== "barcode") return;
    if (phaseRef.current !== "scanningBarcode") return;

    const now = Date.now();
    const value = result.value;

    setLiveBarcode(value);

    if (lastBarcodeValueRef.current === value) {
      const firstSeen = lastBarcodeSeenAtRef.current ?? now;
      if (now - firstSeen >= BARCODE_STABILITY_MS) {
        dispatch({ type: "BARCODE_LOCKED", value });
        lastBarcodeValueRef.current = null;
        lastBarcodeSeenAtRef.current = null;
      }
    } else {
      lastBarcodeValueRef.current = value;
      lastBarcodeSeenAtRef.current = now;
    }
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
        lastPriceValueRef.current = null;
        lastPriceSeenAtRef.current = null;
      }
    } else {
      lastPriceValueRef.current = value;
      lastPriceSeenAtRef.current = now;
    }
  }, []);

  // ---------- Start scanning (auto) ----------

  const startScanning = useCallback(async () => {
    if (!videoRef.current) return;

    try {
      setCameraError(null);

      if (!barcodeEngineRef.current) {
        const engineKind: ScanKind = "barcode";
        const engine = createScannerEngine("zxing", engineKind);
        barcodeEngineRef.current = engine;
        engine.onResult(handleBarcodeResult);

        await engine.start({
          videoElement: videoRef.current,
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
    if (!videoRef.current) return;
    void startScanning();
  }, [startScanning]);

  // ---------- Manage price OCR ----------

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
      priceEngineRef.current.stop();
      priceEngineRef.current = null;
    }
  }, [state.phase, handlePriceResult]);

  // ---------- Cleanup ----------

  useEffect(() => {
    return () => {
      barcodeEngineRef.current?.stop();
      priceEngineRef.current?.stop();
    };
  }, []);

  // ---------- UI helpers ----------

  const resetAll = () => {
    dispatch({ type: "RESET" });
    lastBarcodeValueRef.current = null;
    lastBarcodeSeenAtRef.current = null;
    lastPriceValueRef.current = null;
    lastPriceSeenAtRef.current = null;
    setLiveBarcode(null);
  };

  const statusText = (() => {
    switch (state.phase) {
      case "idle":
        return "Initializing camera…";
      case "scanningBarcode":
        return "Align the barcode inside the frame and hold steady.";
      case "scanningPrice":
        return "Align the shelf price inside the frame and hold steady.";
      case "priceLocked":
        return "Review the detected price and confirm.";
      case "confirm":
        return "Data confirmed (hook this up to Convex).";
      default:
        return "";
    }
  })();

  const frameLabel =
    state.phase === "scanningBarcode" ? "Barcode" : "Price on shelf tag";

  const frameBorderClasses = (() => {
    if (state.phase === "scanningBarcode") return "border-green-400";
    if (state.phase === "scanningPrice") return "border-blue-400";
    if (state.phase === "priceLocked" || state.phase === "confirm")
      return "border-emerald-400";
    return "border-white/20";
  })();

  return (
    <main className="min-h-screen flex flex-col bg-black text-white">
      <div className="flex-1 flex flex-col items-center pt-4 pb-2 px-4">
        <h1 className="text-xl font-semibold mb-2 text-center">
          OpenAisle Scan
        </h1>
        <p className="text-xs text-center text-gray-400 mb-4">
          Step 1: scan item barcode. Step 2: scan shelf price. Hold to lock.
        </p>

        <div className="w-full max-w-sm mb-4">
          <div className="relative rounded-2xl overflow-hidden bg-black border border-white/10">
            <video
              ref={videoRef}
              className="w-full aspect-[9/16] object-cover bg-black"
              autoPlay
              muted
              playsInline
            />

            {/* Single framing box overlay */}
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div
                className={`w-3/4 max-w-xs h-32 rounded-xl border-2 ${frameBorderClasses}`}
              />
            </div>

            {/* Label under the frame */}
            <div className="absolute inset-x-0 bottom-6 flex justify-center pointer-events-none">
              <span className="text-[10px] uppercase tracking-wide text-gray-200 bg-black/60 px-2 py-1 rounded-full">
                {frameLabel}
              </span>
            </div>

            {/* Live barcode readout (top-left) during barcode phase */}
            {state.phase === "scanningBarcode" && liveBarcode && (
              <div className="absolute top-2 left-2 px-2 py-1 rounded bg-black/70 text-[10px] font-mono">
                Reading: {liveBarcode}
              </div>
            )}
          </div>
        </div>

        {cameraError && (
          <p className="text-xs text-red-400 mb-2 text-center">
            Camera error: {cameraError}
          </p>
        )}

        <p className="text-xs text-gray-300 mb-4 text-center">{statusText}</p>

        <Card className="w-full max-w-sm bg-zinc-900/80 border-zinc-800 text-white">
          <CardHeader>
            <CardTitle className="text-sm">Captured data</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div>
              <p className="text-gray-400">Price</p>
              <p className="font-mono">
                {state.price ? `$${state.price}` : "— not locked yet —"}
              </p>
            </div>
          </CardContent>
          <CardFooter className="flex justify-between gap-2">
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
    </main>
  );
}
