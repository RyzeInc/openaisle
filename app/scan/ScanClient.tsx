// app/scan/ScanClient.tsx
"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  createScannerEngine,
  type ScannerEngine,
  type ScanResult,
} from "@/lib/scanner";

// Simple modes: which engine is currently using the camera
type ScanMode = "barcode" | "label";

export default function ScanClient() {
  const cameraContainerRef = useRef<HTMLDivElement | null>(null);

  const barcodeEngineRef = useRef<ScannerEngine | null>(null);
  const labelEngineRef = useRef<ScannerEngine | null>(null);

  const [mode, setMode] = useState<ScanMode>("barcode");
  const [isStarting, setIsStarting] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [lastBarcode, setLastBarcode] = useState<string | null>(null);
  const [lastPrice, setLastPrice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Attach result listeners once
  useEffect(() => {
    if (!barcodeEngineRef.current) {
      barcodeEngineRef.current = createScannerEngine(
        "scandit" as any,
        "barcode" as any
      );
    }
    if (!labelEngineRef.current) {
      labelEngineRef.current = createScannerEngine(
        "scandit-label" as any,
        "price" as any
      );
    }

    const barcodeEngine = barcodeEngineRef.current;
    const labelEngine = labelEngineRef.current;

    // Barcode results
    barcodeEngine.onResult((result: ScanResult) => {
      if (result.kind === "barcode") {
        setLastBarcode(result.value);
        console.log("[ScanClient] barcode result", result);
      }
    });

    // Label / price results
    labelEngine.onResult((result: ScanResult) => {
      if (result.kind === "price") {
        setLastPrice(result.value);
        console.log("[ScanClient] price result", result);
      }
    });

    return () => {
      barcodeEngine.offResult(() => {});
      labelEngine.offResult(() => {});
    };
  }, []);

  // Helper to stop whatever engine is running
  async function stopEngines() {
    const b = barcodeEngineRef.current;
    const l = labelEngineRef.current;

    try {
      if (b) await b.stop();
      if (l) await l.stop();
    } catch (e) {
      console.warn("[ScanClient] error while stopping engines", e);
    }
    setIsRunning(false);
  }

  // Start barcode engine into the camera container
  async function startBarcode() {
    const container = cameraContainerRef.current;
    if (!container) {
      setError("Camera container not ready.");
      console.error("[ScanClient] no camera container element");
      return;
    }

    const engine = barcodeEngineRef.current;
    if (!engine) {
      setError("Barcode engine not initialized.");
      console.error("[ScanClient] barcode engine missing");
      return;
    }

    await stopEngines();
    setMode("barcode");
    setError(null);
    setIsStarting(true);

    try {
      console.log("[ScanClient] starting barcode engine");
      await engine.start({ videoElement: container } as any);
      setIsRunning(true);
      console.log("[ScanClient] barcode engine started");
    } catch (err: unknown) {
      console.error("[ScanClient] Error starting barcode scanner", err);
      try {
        console.error(
          "[ScanClient] Error starting barcode scanner (JSON)",
          JSON.stringify(err)
        );
      } catch {
        // ignore
      }

      if (err && typeof err === "object" && "message" in err) {
        setError(String((err as any).message));
      } else if (typeof err === "string") {
        setError(err);
      } else {
        setError("Unknown scanner error – check console logs.");
      }
      setIsRunning(false);
    } finally {
      setIsStarting(false);
    }
  }

  // Start label (price) engine into the same container
  async function startLabel() {
    const container = cameraContainerRef.current;
    if (!container) {
      setError("Camera container not ready.");
      console.error("[ScanClient] no camera container element");
      return;
    }

    const engine = labelEngineRef.current;
    if (!engine) {
      setError("Label engine not initialized.");
      console.error("[ScanClient] label engine missing");
      return;
    }

    await stopEngines();
    setMode("label");
    setError(null);
    setIsStarting(true);

    try {
      console.log("[ScanClient] starting label engine");
      await engine.start({ containerElement: container } as any);
      setIsRunning(true);
      console.log("[ScanClient] label engine started");
    } catch (err: unknown) {
      console.error("[ScanClient] Error starting label scanner", err);
      try {
        console.error(
          "[ScanClient] Error starting label scanner (JSON)",
          JSON.stringify(err)
        );
      } catch {
        // ignore
      }

      if (err && typeof err === "object" && "message" in err) {
        setError(String((err as any).message));
      } else if (typeof err === "string") {
        setError(err);
      } else {
        setError("Unknown label scanner error – check console logs.");
      }
      setIsRunning(false);
    } finally {
      setIsStarting(false);
    }
  }

  // On first mount, auto-start the barcode scanner
  useEffect(() => {
    let cancelled = false;

    (async () => {
      // wait a tick so the ref is attached
      await new Promise((r) => setTimeout(r, 0));
      if (cancelled) return;
      await startBarcode();
    })();

    return () => {
      cancelled = true;
      stopEngines();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const statusText = (() => {
    if (error) return error;
    if (isStarting) return "Starting camera…";
    if (isRunning) return mode === "barcode" ? "Scanning barcode…" : "Scanning label…";
    return "Ready to start scanner";
  })();

return (
  <div className="flex flex-col h-[100svh] bg-black text-white">
    {/* Camera wrapper */}
    <div className="relative flex-1 bg-black">
      {/* Scandit container – React does NOT put children inside this */}
      <div
        ref={cameraContainerRef}
        className="absolute inset-0"
      />

      {/* Status overlay lives in a sibling, not inside Scandit’s element */}
      {!isRunning && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-gray-300 pointer-events-none">
          {statusText}
        </div>
      )}
    </div>

    {/* Bottom control + last results */}
    <div className="border-t border-zinc-800 bg-zinc-900 p-3 space-y-2">
      <div className="flex justify-between text-xs text-gray-300">
        <div>
          <div className="font-semibold text-[11px] uppercase tracking-wide text-gray-400">
            Last barcode
          </div>
          <div className="text-sm">
            {lastBarcode ?? <span className="text-gray-500">—</span>}
          </div>
        </div>
        <div className="text-right">
          <div className="font-semibold text-[11px] uppercase tracking-wide text-gray-400">
            Last unit price
          </div>
          <div className="text-sm">
            {lastPrice ?? <span className="text-gray-500">—</span>}
          </div>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={startBarcode}
          className={`flex-1 rounded-full px-3 py-2 text-sm font-medium border ${
            mode === "barcode"
              ? "bg-emerald-500 border-emerald-500 text-black"
              : "bg-zinc-800 border-zinc-700 text-gray-100"
          }`}
        >
          Barcode
        </button>
        <button
          type="button"
          onClick={startLabel}
          className={`flex-1 rounded-full px-3 py-2 text-sm font-medium border ${
            mode === "label"
              ? "bg-amber-400 border-amber-400 text-black"
              : "bg-zinc-800 border-zinc-700 text-gray-100"
          }`}
        >
          Label price
        </button>
      </div>

      {error && (
        <p className="text-xs text-red-400 mt-1">
          {error}
        </p>
      )}
    </div>
  </div>
);
}
