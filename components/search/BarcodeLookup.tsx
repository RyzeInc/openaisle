"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";
import { FocusFrame, RoundButton } from "@/components/scan/ScanViewfinder";
import { createScannerEngine, type ScanResult, type ScannerEngine } from "@/lib/scanner";
import { playBarcodeLockSound, triggerHaptic } from "@/lib/audioFeedback";
import { validateBarcode } from "@/lib/barcodeUtils";
import { useProductLookup, type LookedUpProduct } from "@/lib/useProductLookup";

const AIM = "Fit the barcode in the box";

/** Scan something to see it. No store and no price, unlike the Scan tab. */
export function BarcodeLookup({ onFound, onClose }: { onFound: (product: LookedUpProduct) => void; onClose: () => void }) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const boxRef = React.useRef<HTMLDivElement>(null);
  const { lookupProduct } = useProductLookup();
  const [message, setMessage] = React.useState(AIM);
  const [busy, setBusy] = React.useState(false);
  /** Looked up without luck. Not tried again until something else is scanned, or they ask. */
  const [failed, setFailed] = React.useState<{ barcode: string; again: boolean } | null>(null);

  const lookUp = async (barcode: string) => {
    setBusy(true);
    setFailed(null);
    setMessage("Looking it up…");
    const { product, error } = await lookupProduct(barcode);
    if (!videoRef.current) return; // Closed meanwhile.
    if (product) return onFound(product);
    setBusy(false);
    setFailed({ barcode, again: !!error });
    setMessage(error ? "We couldn't look it up. The signal or a product database may be down." : "No product database lists this one yet.");
  };

  const seenRef = React.useRef<string | null>(null);
  const onScan = (result: ScanResult) => {
    const { value } = result;
    if (busy || value === failed?.barcode) return;
    const check = validateBarcode(value);
    if (!/^\d+$/.test(value) || !check.isValid || !check.checkDigitValid) return;
    // Twice the same, so a misread doesn't count.
    if (seenRef.current !== value) {
      seenRef.current = value;
      return;
    }
    seenRef.current = null;
    playBarcodeLockSound();
    triggerHaptic("medium");
    void lookUp(value);
  };
  const onScanRef = React.useRef(onScan);
  React.useEffect(() => {
    onScanRef.current = onScan;
  });

  React.useEffect(() => {
    const engine: ScannerEngine = createScannerEngine("zxing");
    let closed = false;
    engine.onResult((result) => onScanRef.current(result));
    engine
      .start({ videoElement: videoRef.current!, kind: "barcode", getFocusElement: () => boxRef.current })
      .catch((err) => {
        console.error("[BarcodeLookup] camera:", err);
        if (!closed) setMessage("The camera didn't open. Allow it for OpenAisle in your phone's settings, or type the barcode number in the search box.");
      });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      closed = true;
      window.removeEventListener("keydown", onKey);
      engine.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one camera for as long as it's open
  }, []);

  // On the page itself: inside a tab it would scroll away with the results.
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Scan a barcode" className="fixed inset-0 z-[60] overflow-hidden bg-black text-white">
      <video ref={videoRef} className="absolute inset-0 size-full object-cover" autoPlay muted playsInline />
      <FocusFrame ref={boxRef} />
      <RoundButton onClick={onClose} aria-label="Close" className="absolute right-4 top-[calc(env(safe-area-inset-top)+0.75rem)]">
        <X />
      </RoundButton>
      <div className="absolute inset-x-0 top-[62%] flex flex-col items-center gap-3 px-6">
        <p role="status" className="flex items-center gap-2 text-balance rounded-2xl bg-black/45 px-4 py-2 text-center text-sm backdrop-blur-md">
          {busy && <Loader2 className="size-4 shrink-0 animate-spin" />}
          {message}
        </p>
        {failed?.again && (
          <button type="button" onClick={() => void lookUp(failed.barcode)} className="h-11 rounded-full bg-white px-5 text-sm font-semibold text-black">
            Try again
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
