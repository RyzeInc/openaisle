"use client";

import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

import { useTabs } from "@/components/tabs/TabShell";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";

import { createScannerEngine } from "../../lib/scanner";
import type { ScanResult, ScannerEngine, ScanKind } from "../../lib/scanner";

import { useOwnerKey } from "@/lib/useOwnerKey";
import { useLocalStoreIds } from "@/lib/useLocalStoreIds";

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
type ScanPhase = "idle" | "scanningBarcode" | "scanningPrice" | "priceLocked" | "confirm";

interface ScanState {
  phase: ScanPhase;
  barcode?: string;
  price?: string; // raw detected price text (e.g., "3.99")
}

type ScanEvent =
  | { type: "START" }
  | { type: "BARCODE_LOCKED"; value: string }
  | { type: "PRICE_LOCKED"; value: string }
  | { type: "RESET" }
  | { type: "BACK" }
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
      return { phase: "scanningPrice", barcode: event.value, price: undefined };

    case "PRICE_LOCKED":
      if (state.phase !== "scanningPrice") return state;
      return { ...state, phase: "priceLocked", price: event.value };

    case "CONFIRM":
      if (state.phase !== "priceLocked") return state;
      return { ...state, phase: "confirm" };

    case "RESET":
      return { phase: "scanningBarcode", barcode: undefined, price: undefined };

    case "BACK":
      return { phase: "scanningBarcode", barcode: undefined, price: undefined };

    default:
      return state;
  }
}

// ---------- Stabilization constants ----------
const PRICE_STABILITY_MS = 200;

function parsePriceToCents(raw: string | undefined): number | null {
  if (!raw) return null;
  // keep digits + dot
  const cleaned = raw.replace(/[^\d.]/g, "");
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  // avoid float issues
  return Math.round(num * 100);
}

export default function ScanTab() {
  const { activeTab, setActiveTab } = useTabs();
  const ownerKey = useOwnerKey();
  const { currentStoreId, setCurrent } = useLocalStoreIds();

  // Convex calls (cast to any so missing API entries don't hard-fail TS during iteration)
  const ensureSeeded = useMutation((api as any).stores?.ensureSeeded);
  const confirmShelfScan = useMutation((api as any).scans?.confirmShelfScan);

  // Prefer listStores if you implement it; fallback to listChainsAndDefaults (or nothing).
  const storesList =
    (useQuery as any)((api as any).stores?.listStores, {}) ??
    (useQuery as any)((api as any).stores?.listChainsAndDefaults, {}) ??
    null;

  // Local UI state for confirm phase
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(currentStoreId ?? null);
  const [priceTypeChoice, setPriceTypeChoice] = useState<"total" | "unit">("total");
  const [unitChoice, setUnitChoice] = useState<"lb" | "ea">("lb");
  const [isStoreBrand, setIsStoreBrand] = useState(false);

  // Keep selected store synced when local store changes
  useEffect(() => {
    if (currentStoreId && !selectedStoreId) setSelectedStoreId(currentStoreId);
  }, [currentStoreId, selectedStoreId]);

  useEffect(() => {
    // Seed chains/stores if available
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

    setLiveBarcode(value);

    setBarcodePing(true);
    window.setTimeout(() => setBarcodePing(false), 150);

    // Rough bounding box from ZXing result points (best-effort)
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
      setSheetOpen(true);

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
        setSheetOpen(true);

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
          const engineKind: ScanKind = "barcode";
          const engine = createScannerEngine("zxing", engineKind);
          barcodeEngineRef.current = engine;
          engine.onResult(handleBarcodeResult);
        }

        await barcodeEngineRef.current.start({
          videoElement: videoRef.current,
          kind: "barcode",
        });

        initTorchFromVideo();

        if (shouldSetPhaseToScanning) {
          dispatch({ type: "START" });
        }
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

    // Returning to Scan tab: resume camera; only auto-advance from idle.
    void ensureBarcodeScannerRunning(state.phase === "idle");
  }, [activeTab, ensureBarcodeScannerRunning, state.phase, torchOn, turnTorchOff]);

  // ---------- Manage price OCR ----------
  useEffect(() => {
    const shouldRunPrice = activeTab === "scan" && state.phase === "scanningPrice";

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
    setSheetOpen(false);
  };

  const statusText = useMemo(() => {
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
        return "Select store + interpretation, then save.";
      default:
        return "";
    }
  }, [state.phase]);

  const frameLabel = state.phase === "scanningBarcode" ? "Barcode" : "Price on shelf tag";

  const frameBorderClasses = useMemo(() => {
    if (state.phase === "scanningBarcode") return "border-green-400";
    if (state.phase === "scanningPrice") return "border-blue-400";
    if (state.phase === "priceLocked" || state.phase === "confirm") return "border-emerald-400";
    return "border-white/20";
  }, [state.phase]);

  const showBottomSheet = state.phase === "scanningPrice" || state.phase === "priceLocked" || state.phase === "confirm";

  // normalize stores data into a simple array of options
  const storeOptions: Array<{ id: string; label: string }> = useMemo(() => {
    if (!storesList) return [];
    // If listStores exists, assume it returns [{_id, chainName, name, kind}, ...]
    if (Array.isArray(storesList) && storesList.length && storesList[0]?.chainName) {
      return storesList.map((s: any) => ({
        id: String(s._id),
        label: `${s.chainName}${s.kind === "location" ? ` — ${s.name}` : ""}`,
      }));
    }
    // If listChainsAndDefaults exists, assume it returns [{ chain, defaultStore }, ...]
    if (Array.isArray(storesList) && storesList.length && storesList[0]?.chain?.name) {
      return storesList
        .map((row: any) => row?.defaultStore && row?.chain?.name
          ? { id: String(row.defaultStore._id), label: String(row.chain.name) }
          : null
        )
        .filter(Boolean) as Array<{ id: string; label: string }>;
    }
    return [];
  }, [storesList]);

  const onSave = async () => {
    const upc = state.barcode;
    const cents = parsePriceToCents(state.price);

    if (!upc || cents == null) return;

    // If you haven't loaded stores, allow saving without a store (but you likely want to block this)
    const storeId = selectedStoreId;
    if (!storeId) {
      alert("Select a store before saving.");
      return;
    }

    try {
      // persist local store selection
      setCurrent(storeId);

      // Call Convex if available
      if (confirmShelfScan) {
        await confirmShelfScan({
          userId: ownerKey || "anon",
          upc,
          storeId,
          priceCents: cents,
          priceType: priceTypeChoice,
          unit: priceTypeChoice === "unit" ? unitChoice : undefined,
          isStoreBrand,
        });
      }

      // go to basket
      setActiveTab("basket");
      resetAll();
    } catch (err) {
      console.error("Save failed:", err);
      alert("Save failed (check console). This usually means Convex functions aren't wired yet.");
    }
  };

  const canEnterConfirm = state.phase === "priceLocked";
  const canSave =
    state.phase === "confirm" &&
    !!state.barcode &&
    parsePriceToCents(state.price) != null &&
    !!selectedStoreId;

  return (
    <main className="h-screen w-screen overflow-hidden bg-black text-white relative">
      {/* Fullscreen camera */}
      <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover bg-black" autoPlay muted playsInline />

      {/* Top overlay */}
      <div className="absolute top-0 inset-x-0 flex items-start justify-between px-4 py-3 pointer-events-none">
        <div className="flex flex-col gap-2 pointer-events-auto">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold">OpenAisle</span>
            <span className="text-[10px] text-gray-300">Scan</span>
          </div>

          <div className="flex gap-2">
            {state.phase !== "idle" && state.phase !== "scanningBarcode" && (
              <button
                type="button"
                onClick={backToBarcode}
                className="px-3 py-2 rounded-full bg-black/60 border border-white/15 text-[11px]"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={resetAll}
              className="px-3 py-2 rounded-full bg-black/60 border border-white/15 text-[11px]"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          {state.phase === "scanningBarcode" && liveBarcode && (
            <div className="px-2 py-1 rounded bg-black/70 text-[10px] font-mono">Reading: {liveBarcode}</div>
          )}

          {torchAvailable && (
            <button
              type="button"
              onClick={toggleTorch}
              className="w-8 h-8 rounded-full bg-black/70 border border-white/30 flex items-center justify-center text-xs"
              aria-label="Toggle torch"
            >
              {torchOn ? "🔦" : "💡"}
            </button>
          )}
        </div>
      </div>

      {/* Frame label + status */}
      <div className="absolute inset-x-0 top-20 px-4 flex flex-col items-center pointer-events-none">
        <span className="text-[10px] uppercase tracking-wide text-gray-200 bg-black/60 px-2 py-1 rounded-full mb-2">
          {frameLabel}
        </span>
        <p className="text-[11px] text-gray-200 text-center bg-black/40 px-3 py-1 rounded-full">{statusText}</p>
      </div>

      {/* Central framing box + detected rect */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div
          className={`w-3/4 max-w-xs h-32 rounded-xl border-2 transition-colors ${
            barcodePing && state.phase === "scanningBarcode" ? "border-green-300" : frameBorderClasses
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

      {/* Bottom sheet */}
      {showBottomSheet && (
        <div
          className={`absolute inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] transition-transform duration-300 pointer-events-auto ${
            sheetOpen ? "translate-y-0" : "translate-y-[68%]"
          }`}
        >
          <Card className="rounded-t-3xl rounded-b-none border-t border-zinc-800 bg-zinc-900/95 text-white overflow-hidden">
            <CardHeader className="pt-2 pb-2 px-4">
              <button
                type="button"
                onClick={() => setSheetOpen((o) => !o)}
                className="w-full flex flex-col items-center gap-2"
                aria-label="Toggle captured data"
              >
                <div className="h-1 w-10 rounded-full bg-zinc-500/80" />
                <div className="w-full flex items-center justify-start">
                  <CardTitle className="text-sm">Captured data</CardTitle>
                </div>
              </button>
            </CardHeader>

            <CardContent className="px-4 pb-2 text-xs space-y-3">
              <div>
                <p className="text-gray-400">Barcode</p>
                <p className="font-mono">{state.barcode ?? "— not locked yet —"}</p>
              </div>

              <div>
                <p className="text-gray-400">Price</p>
                <p className="font-mono">{state.price ? `$${state.price}` : "— not locked yet —"}</p>
              </div>

              {state.phase === "confirm" && (
                <div className="pt-1 space-y-3">
                  <div>
                    <p className="text-gray-400 mb-1">Store</p>
                    <select
                      value={selectedStoreId ?? ""}
                      onChange={(e) => setSelectedStoreId(e.target.value || null)}
                      className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                    >
                      <option value="">Select store…</option>
                      {storeOptions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[11px] text-zinc-400">
                      This is the store the shelf label was scanned at.
                    </p>
                    {!storeOptions.length && (
                      <p className="mt-1 text-[11px] text-amber-300">
                        No store list loaded yet (Convex stores query not wired). You can still develop the UI.
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="text-gray-400 mb-1">Interpretation</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setPriceTypeChoice("total")}
                        className={`flex-1 rounded-xl border px-3 py-2 text-xs ${
                          priceTypeChoice === "total"
                            ? "border-emerald-500 bg-emerald-500/10"
                            : "border-zinc-700 bg-zinc-950"
                        }`}
                      >
                        Total price
                      </button>
                      <button
                        type="button"
                        onClick={() => setPriceTypeChoice("unit")}
                        className={`flex-1 rounded-xl border px-3 py-2 text-xs ${
                          priceTypeChoice === "unit"
                            ? "border-emerald-500 bg-emerald-500/10"
                            : "border-zinc-700 bg-zinc-950"
                        }`}
                      >
                        Unit price
                      </button>
                    </div>

                    {priceTypeChoice === "unit" && (
                      <div className="mt-2">
                        <p className="text-gray-400 mb-1">Unit</p>
                        <select
                          value={unitChoice}
                          onChange={(e) => setUnitChoice(e.target.value as "lb" | "ea")}
                          className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                        >
                          <option value="lb">$/lb</option>
                          <option value="ea">$/each</option>
                        </select>
                      </div>
                    )}

                    <p className="mt-2 text-[11px] text-zinc-400">
                      Produce and deli often use unit prices — saving this correctly now prevents bad comparisons later.
                    </p>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2">
                    <div>
                      <p className="text-gray-300 text-xs">Store brand</p>
                      <p className="text-[11px] text-zinc-400">Flag this as the store’s own brand (foundation for swaps).</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsStoreBrand((v) => !v)}
                      className={`h-7 w-12 rounded-full border transition-colors ${
                        isStoreBrand ? "border-emerald-500 bg-emerald-500/20" : "border-zinc-700 bg-zinc-900"
                      }`}
                      aria-label="Toggle store brand"
                    >
                      <div
                        className={`h-5 w-5 rounded-full bg-white transition-transform ${
                          isStoreBrand ? "translate-x-5" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              )}
            </CardContent>

            <CardFooter className="px-4 pb-4 flex justify-between gap-2">
              {state.phase === "priceLocked" ? (
                <>
                  <Button variant="outline" size="sm" className="flex-1" onClick={resetAll}>
                    Reset
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      if (canEnterConfirm) {
                        // default selected store to currentStoreId if available
                        if (!selectedStoreId && currentStoreId) setSelectedStoreId(currentStoreId);
                        dispatch({ type: "CONFIRM" });
                      }
                    }}
                  >
                    Confirm
                  </Button>
                </>
              ) : state.phase === "confirm" ? (
                <>
                  <Button variant="outline" size="sm" className="flex-1" onClick={resetAll}>
                    Reset
                  </Button>
                  <Button size="sm" className="flex-1" onClick={onSave} disabled={!canSave}>
                    Save to Basket
                  </Button>
                </>
              ) : (
                <Button variant="outline" size="sm" className="flex-1" onClick={resetAll}>
                  Reset
                </Button>
              )}
            </CardFooter>
          </Card>
        </div>
      )}

      {cameraError && (
        <div className="absolute inset-x-0 top-14 px-4">
          <p className="text-xs text-red-400 text-center bg-black/70 px-3 py-2 rounded-xl">Camera error: {cameraError}</p>
        </div>
      )}
    </main>
  );
}
