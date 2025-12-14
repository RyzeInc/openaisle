// app/scan/ScanClient.tsx
"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  getScanditBootstrap,
  type ScanPhase,
  type ParsedLabelData,
} from "@/lib/scanner/scanditBootstrap";

type TripItem = {
  id: string;
  barcode: string | null;
  unitPrice: string | null;
  totalPrice: string | null;
  createdAt: number;
};

export default function ScanClient() {
  const cameraContainerRef = useRef<HTMLDivElement | null>(null);

  const [phase, setPhase] = useState<ScanPhase>("PRODUCT_BARCODE");
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [lastBarcode, setLastBarcode] = useState<string | null>(null);
  const [lastUnitPrice, setLastUnitPrice] = useState<string | null>(null);

  const [items, setItems] = useState<TripItem[]>([]);

  // Init Scandit once
  useEffect(() => {
    let cancelled = false;

    async function init() {
      const container = cameraContainerRef.current;
      if (!container) {
        console.error("[ScanClient] camera container not ready yet");
        return;
      }

      setIsStarting(true);
      setError(null);

      try {
        await getScanditBootstrap(container, {
          onLabelCaptured: (data: ParsedLabelData) => {
            if (cancelled) return;

            // Phase 1: treat scan as "product barcode"
            if (phase === "PRODUCT_BARCODE") {
              setLastBarcode(data.productCode);
              setPhase("PRICE_LABEL");
              return;
            }

            // Phase 2: treat scan as "price label"
            setLastUnitPrice(data.unitPrice);

            setItems((prev) => [
              {
                id: `${Date.now()}-${prev.length}`,
                barcode: lastBarcode ?? data.productCode,
                unitPrice: data.unitPrice,
                totalPrice: data.totalPrice,
                createdAt: Date.now(),
              },
              ...prev,
            ]);

            // Go back to product phase for the next item
            setPhase("PRODUCT_BARCODE");
          },
        });
      } catch (err: any) {
        console.error("[ScanClient] Failed to init Scandit", err);
        if (err && typeof err === "object" && "message" in err) {
          setError(String(err.message));
        } else if (typeof err === "string") {
          setError(err);
        } else {
          setError("Failed to initialize scanner – see console logs.");
        }
      } finally {
        if (!cancelled) {
          setIsStarting(false);
        }
      }
    }

    init();

    return () => {
      cancelled = true;
    };
  }, [phase, lastBarcode]);

  // Keep Scandit phase in sync (for future phase-specific settings)
  useEffect(() => {
    async function syncPhase() {
      const container = cameraContainerRef.current;
      if (!container) return;

      try {
        const boot = await getScanditBootstrap(container, {
          onLabelCaptured: () => {},
        });
        await boot.setPhase(phase);
      } catch (e) {
        console.warn("[ScanClient] failed to sync phase", e);
      }
    }

    syncPhase();
  }, [phase]);

  const statusText =
    error
      ? error
      : isStarting
        ? "Starting camera…"
        : phase === "PRODUCT_BARCODE"
          ? "Step 1: Center the product barcode in the frame"
          : "Step 2: Center the shelf price label in the frame";

  return (
    <div className="flex flex-col min-h-screen bg-black text-white">
      {/* Top bar */}
      <header className="p-3 border-b border-zinc-800 flex items-center justify-between">
        <span className="font-semibold text-sm">Scan</span>
        <div className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-gray-400">
          <span
            className={
              "px-2 py-1 rounded-full " +
              (phase === "PRODUCT_BARCODE"
                ? "bg-emerald-500 text-black"
                : "bg-zinc-800")
            }
          >
            Product
          </span>
          <span
            className={
              "px-2 py-1 rounded-full " +
              (phase === "PRICE_LABEL"
                ? "bg-emerald-500 text-black"
                : "bg-zinc-800")
            }
          >
            Price label
          </span>
        </div>
      </header>

      {/* Camera view area */}
      <div className="flex-1 flex items-center justify-center bg-black">
        <div className="relative w-full max-w-md aspect-[9/16] bg-black">
          {/* Scandit attaches its canvas into this container */}
          <div
            ref={cameraContainerRef}
            className="absolute inset-0 overflow-hidden"
          />

          {/* Custom viewfinder overlay */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-3/4 h-1/3 border-2 border-emerald-400 rounded-xl shadow-[0_0_20px_rgba(16,185,129,0.7)]" />
          </div>

          {/* Status text overlay */}
          <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center px-4">
            <div className="bg-black/70 text-xs px-3 py-2 rounded-full text-gray-100 text-center">
              {statusText}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom info panel */}
      <section className="border-t border-zinc-800 bg-zinc-900 p-3 space-y-2">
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
              {lastUnitPrice ?? <span className="text-gray-500">—</span>}
            </div>
          </div>
        </div>

        {/* Trip items list */}
        <div className="mt-2 max-h-40 overflow-y-auto text-xs">
          {items.length === 0 ? (
            <p className="text-gray-500">
              Scan a product barcode, then its shelf price. Items from this
              trip will appear here.
            </p>
          ) : (
            <ul className="space-y-1">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="border border-zinc-800 rounded px-2 py-1 flex justify-between"
                >
                  <div>
                    <div className="font-mono text-[11px]">
                      {item.barcode ?? "Unknown barcode"}
                    </div>
                    <div className="text-[11px] text-gray-400">
                      {new Date(item.createdAt).toLocaleTimeString()}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm">
                      {item.unitPrice ?? "—"}
                    </div>
                    <div className="text-[11px] text-gray-400">Unit price</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
