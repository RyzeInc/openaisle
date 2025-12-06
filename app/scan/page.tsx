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

import { Button } from "../../components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from "../../components/ui/card";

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
      // Immediately move into price scanning; barcode stays locked.
      return { phase: "scanningPrice", barcode: event.value, price: state.price };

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

const BARCODE_STABILITY_MS = 700;
const PRICE_STABILITY_MS = 1000;

export default function ScanPage() {
  const [state, dispatch] = useReducer(scanReducer, initialState);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const barcodeEngineRef = useRef<ScannerEngine | null>(null);
  const priceEngineRef = useRef<ScannerEngine | null>(null);

  const [hasStarted, setHasStarted] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Track phase in a ref so callbacks see latest value.
  const phaseRef = useRef<ScanPhase>(state.phase);
  useEffect(() => {
    phaseRef.current = state.phase;
  }, [state.phase]);

  // Stabilization refs for barcode
  const lastBarcodeValueRef = useRef<string | null>(null);
  const lastBarcodeSeenAtRef = useRef<number | null>(null);

  // Stabilization refs for price
  const lastPriceValueRef = useRef<string | null>(null);
  const lastPriceSeenAtRef = useRef<number | null>(null);

  // ---------- Result handlers from engines ----------

  const handleBarcodeResult = useCallback((result: ScanResult) => {
    if (result.kind !== "barcode") return;
    if (phaseRef.current !== "scanningBarcode") return;

    const now = Date.now();
    const value = result.value;

    if (lastBarcodeValueRef.current === value) {
      const firstSeen = lastBarcodeSeenAtRef.current ?? now;
      if (now - firstSeen >= BARCODE_STABILITY_MS) {
        // Lock barcode once it's stable for the window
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

  // ---------- Start scanning (triggered by user tap) ----------

  const startScanning = useCallback(async () => {
    if (!videoRef.current) return;

    try {
      setCameraError(null);

      // Barcode engine (ZXing) runs for the whole session.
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

      setHasStarted(true);
      dispatch({ type: "START" });
    } catch (err) {
      console.error("Error starting barcode scanner", err);
      setCameraError(
        err instanceof Error ? err.message : "Unable to access camera."
      );
    }
  }, [handleBarcodeResult]);

  // ---------- Manage price OCR engine based on phase ----------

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

  // ---------- Cleanup on unmount ----------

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
  };

  const statusText = (() => {
    switch (state.phase) {
      case "idle":
        return "Ready to start scanning.";
      case "scanningBarcode":
        return "Scan & hold item barcode…";
      case "scanningPrice":
        return "Scan & hold price tag…";
      case "priceLocked":
        return "Review and confirm the detected price.";
      case "confirm":
        return "Data confirmed (hook this up to Convex).";
      default:
        return "";
    }
  })();

  return (
    <main className="min-h-screen flex flex-col bg-black text-white">
      <div className="flex-1 flex flex-col items-center pt-4 pb-2 px-4">
        <h1 className="text-xl font-semibold mb-2 text-center">OpenAisle Scan</h1>
        <p className="text-xs text-center text-gray-400 mb-4">
          Scan item barcode, then shelf price. Hold steady to lock each value.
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
            {/* Simple overlay guide for v0 */}
            <div className="absolute inset-0 pointer-events-none flex flex-col justify-around">
              <div className="mx-6 border border-green-500/60 rounded-xl h-24" />
              <div className="mx-10 border border-blue-500/60 rounded-xl h-16" />
            </div>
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
              <p className="text-gray-400">Barcode</p>
              <p className="font-mono break-all">
                {state.barcode ?? "— not locked yet —"}
              </p>
            </div>
            <div>
              <p className="text-gray-400">Price</p>
              <p className="font-mono">
                {state.price ? `$${state.price}` : "— not locked yet —"}
              </p>
            </div>
          </CardContent>
          <CardFooter className="flex justify-between gap-2">
            {!hasStarted ? (
              <Button
                className="flex-1"
                size="sm"
                onClick={startScanning}
              >
                Start scanning
              </Button>
            ) : state.phase === "priceLocked" ? (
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
