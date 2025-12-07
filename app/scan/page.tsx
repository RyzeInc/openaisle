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
import {
  NotebookPen,
  Search,
  ScanLine,
  Store,
  User,
} from "lucide-react";

// Simple cross-platform haptic helper (works where Vibration API is supported)
function triggerHaptic(short: boolean = true) {
  if (typeof window === "undefined") return;

  const nav = window.navigator as any;
  if (typeof nav.vibrate === "function") {
    // 30–60ms is enough to feel like a “tap”
    nav.vibrate(short ? 50 : [30, 40, 30]);
  }
  // iOS Safari currently ignores navigator.vibrate, so this is a no-op there,
  // but it won't crash anything.
}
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

//const BARCODE_STABILITY_MS = 400;
const PRICE_STABILITY_MS = 200;

export default function ScanPage() {
  const [state, dispatch] = useReducer(scanReducer, initialState);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const barcodeEngineRef = useRef<ScannerEngine | null>(null);
  const priceEngineRef = useRef<ScannerEngine | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [liveBarcode, setLiveBarcode] = useState<string | null>(null);

  // visual feedback for barcode detection
  const [barcodePing, setBarcodePing] = useState(false);
  const [barcodeBox, setBarcodeBox] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);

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

  // Debug log so we know ZXing is actually firing
  console.log("ZXing barcode result:", value, result);

  setLiveBarcode(value);

  // Quick visual ping on the frame
  setBarcodePing(true);
  window.setTimeout(() => setBarcodePing(false), 150);

  // Try to compute a rough bounding box from ZXing's result points
  const raw: any = result.raw;
  const videoEl = videoRef.current;
  if (raw && typeof raw.getResultPoints === "function" && videoEl) {
    const pts = raw.getResultPoints();
    if (pts && pts.length) {
      const xs = pts.map((p: any) =>
        typeof p.getX === "function" ? p.getX() : p.x,
      );
      const ys = pts.map((p: any) =>
        typeof p.getY === "function" ? p.getY() : p.y,
      );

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

  // ⚡ Faster lock: second identical read locks immediately
if (lastBarcodeValueRef.current === value) {
  dispatch({ type: "BARCODE_LOCKED", value });

  // 🔔 Haptic tap on successful barcode lock
  triggerHaptic(true);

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
    const caps =
      typeof anyTrack.getCapabilities === "function"
        ? anyTrack.getCapabilities()
        : {};
    if (caps && "torch" in caps) {
      setTorchAvailable(true);
    }
  }, []);

  const toggleTorch = async () => {
    const track = videoTrackRef.current;
    if (!track) return;

    try {
      const desired = !torchOn;
      const anyTrack = track as any;
      if (typeof anyTrack.applyConstraints === "function") {
        await anyTrack.applyConstraints({
          advanced: [{ torch: desired }],
        } as any);
        setTorchOn(desired);
      }
    } catch (err) {
      console.error("Torch toggle failed:", err);
      setTorchAvailable(false);
      setTorchOn(false);
    }
  };

  // ---------- Start scanning (auto) ----------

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

        initTorchFromVideo();
      }

      dispatch({ type: "START" });
    } catch (err) {
      console.error("Error starting barcode scanner", err);
      setCameraError(
        err instanceof Error ? err.message : "Unable to access camera.",
      );
    }
  }, [handleBarcodeResult, initTorchFromVideo]);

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
      const track = videoTrackRef.current as any;
      if (track?.applyConstraints) {
        track
          .applyConstraints({ advanced: [{ torch: false }] } as any)
          .catch(() => {});
      }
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
    setBarcodeBox(null);
    setSheetOpen(false);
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

  // Only show bottom sheet once barcode has been locked
  const showBottomSheet =
    state.phase === "scanningPrice" ||
    state.phase === "priceLocked" ||
    state.phase === "confirm";

  return (
    <main className="h-screen w-screen overflow-hidden bg-black text-white relative">
      {/* Fullscreen camera */}
      <video
        ref={videoRef}
        className="absolute inset-0 w-full h-full object-cover bg-black"
        autoPlay
        muted
        playsInline
      />

      {/* Top overlay */}
      <div className="absolute top-0 inset-x-0 flex items-center justify-between px-4 py-3 pointer-events-none">
        <div className="flex flex-col gap-0.5 pointer-events-auto">
          <span className="text-xs font-semibold">OpenAisle</span>
          <span className="text-[10px] text-gray-300">Scan</span>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          {state.phase === "scanningBarcode" && liveBarcode && (
            <div className="px-2 py-1 rounded bg-black/70 text-[10px] font-mono">
              Reading: {liveBarcode}
            </div>
          )}

          {torchAvailable && (
            <button
              type="button"
              onClick={toggleTorch}
              className="w-8 h-8 rounded-full bg-black/70 border border-white/30 flex items-center justify-center text-xs"
            >
              {torchOn ? "🔦" : "💡"}
            </button>
          )}
        </div>
      </div>

      {/* Central framing box + Yuka-style detected rect */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div
          className={`w-3/4 max-w-xs h-32 rounded-xl border-2 transition-colors ${
            barcodePing && state.phase === "scanningBarcode"
              ? "border-green-300"
              : frameBorderClasses
          }`}
        />
        {state.phase === "scanningBarcode" && barcodeBox && (
          <div
            className="absolute border-2 border-green-300/80 rounded-lg"
            style={{
              left: `${barcodeBox.x * 100}%`,
              top: `${barcodeBox.y * 100}%`,
              width: `${barcodeBox.w * 100}%`,
              height: `${barcodeBox.h * 100}%`,
            }}
          />
        )}
      </div>

      {/* Frame label + status */}
      <div className="absolute inset-x-0 bottom-28 px-4 flex flex-col items-center pointer-events-none">
        <span className="text-[10px] uppercase tracking-wide text-gray-200 bg-black/60 px-2 py-1 rounded-full mb-2">
          {frameLabel}
        </span>
        <p className="text-[11px] text-gray-200 text-center bg-black/40 px-3 py-1 rounded-full">
          {statusText}
        </p>
      </div>

      {/* Bottom sheet (only after barcode step is done) */}
      {showBottomSheet && (
        <div
          className={`absolute inset-x-0 bottom-14 transition-transform duration-300 ${
            sheetOpen ? "translate-y-0" : "translate-y-[65%]"
          }`}
        >
          <div className="flex justify-center mb-1">
            <button
              type="button"
              className="w-10 h-1.5 rounded-full bg-zinc-500/80"
              onClick={() => setSheetOpen((open) => !open)}
            />
          </div>

          <Card className="rounded-t-3xl border-t border-zinc-800 bg-zinc-900/95 text-white">
            <CardHeader className="pb-2 pt-2 px-4 flex flex-row items-center justify-between">
              <CardTitle className="text-sm">Captured data</CardTitle>
              <span className="text-[10px] text-gray-400">
                {sheetOpen ? "Tap handle to collapse" : "Tap handle to expand"}
              </span>
            </CardHeader>
            <CardContent className="px-4 pb-2 text-xs space-y-2">
              <div>
                <p className="text-gray-400">Price</p>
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

      {/* Bottom navigation bar — icons only, always visible */}
      <nav className="absolute inset-x-0 bottom-0 h-14 bg-white text-black flex items-center justify-around border-t border-zinc-200">
        <button type="button" className="flex items-center justify-center">
          <NotebookPen className="w-5 h-5" />
        </button>
        <button type="button" className="flex items-center justify-center">
          <Search className="w-5 h-5" />
        </button>
        <button type="button" className="flex items-center justify-center">
          <div className="rounded-full bg-black text-white w-9 h-9 flex items-center justify-center shadow-md">
            <ScanLine className="w-5 h-5" />
          </div>
        </button>
        <button type="button" className="flex items-center justify-center">
          <Store className="w-5 h-5" />
        </button>
        <button type="button" className="flex items-center justify-center">
          <User className="w-5 h-5" />
        </button>
      </nav>

      {cameraError && (
        <div className="absolute inset-x-0 top-14 px-4">
          <p className="text-xs text-red-400 text-center bg-black/70 px-3 py-2 rounded-xl">
            Camera error: {cameraError}
          </p>
        </div>
      )}
    </main>
  );
}
