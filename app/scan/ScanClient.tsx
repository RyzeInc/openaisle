// app/scan/ScanClient.tsx
"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  getScanditBootstrap,
  type ScanPhase,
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
  const [lastPrice, setLastPrice] = useState<string | null>(null);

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
          onProductBarcodeScanned: (code) => {
            if (cancelled) return;
            setLastBarcode(code);
            // After barcode → switch to price-label phase
            setPhase("PRICE_LABEL");
          },
          onPriceLabelScanned: ({ unitPrice }) => {
            if (cancelled) return;
            setLastPrice(unitPrice);

            setItems((prev) => [
              {
                id: `${Date.now()}-${prev.length}`,
                barcode: lastBarcode,
                unitPrice: unitPrice,
                totalPrice: null,
                createdAt: Date.now(),
              },
              ...prev,
            ]);

            // After capturing a price, go back to barcode mode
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
  }, []);

  // Keep Scandit phase in sync with React state
  useEffect(() => {
    async function syncPhase() {
      const container = cameraContainerRef.current;
      if (!container) return;

      try {
        const boot = await getScanditBootstrap(container, {
          // No-op callbacks here; real callbacks were attached during init()
          onProductBarcodeScanned: () => {},
          onPriceLabelScanned: () => {},
        });
        await boot.setPhase(phase);
      } catch (e) {
        console.warn("[ScanClient] failed to sync phase", e);
      }
    }

    syncPhase();
  }, [phase]);

  const statusText =
    isStarting
      ? "Starting camera..."
      : phase === "PRODUCT_BARCODE"
        ? "Point at the product barcode"
        : "Now point at the shelf price label";

  return (
    <div className="flex flex-col h-full bg-black text-white">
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

      {/* Camera view */}
      <div className="relative flex-1 bg-black">
        <div
          ref={cameraContainerRef}
          className="absolute inset-0 overflow-hidden"
        />

        {/* Status overlay */}
        <div className="absolute inset-0 flex items-end justify-center pb-8 pointer-events-none">
          <div className="bg-black/60 text-xs px-3 py-1 rounded-full text-gray-100">
            {statusText}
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
              {lastPrice ?? <span className="text-gray-500">—</span>}
            </div>
          </div>
        </div>

        {/* Trip items list (local only for now) */}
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

        {error && (
          <p className="text-xs text-red-400 mt-1">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}
