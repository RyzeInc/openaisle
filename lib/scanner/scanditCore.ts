// lib/scanner/scanditCore.ts
"use client";

import { DataCaptureContext } from "@scandit/web-datacapture-core";
import { barcodeCaptureLoader } from "@scandit/web-datacapture-barcode";
import { labelCaptureLoader } from "@scandit/web-datacapture-label";

const SCANDIT_LICENSE_KEY = process.env.NEXT_PUBLIC_SCANDIT_LICENSE_KEY;

if (!SCANDIT_LICENSE_KEY) {
  // Fail loudly and clearly if env is missing
  throw new Error(
    "NEXT_PUBLIC_SCANDIT_LICENSE_KEY is missing. Set it in your .env.local"
  );
}

/**
 * Compute the path where the Scandit engine JS/WASM files live.
 *
 * Your repo has them in: public/sdc-lib/...
 * In Next.js, /public/sdc-lib/... is served at /sdc-lib/...
 */
function getLibLocation(): string {
  if (typeof window === "undefined") {
    // On the server we don't touch window/document at all.
    return "/sdc-lib/";
  }

  return new URL("/sdc-lib/", window.location.origin).toString();
}

// Singleton context promise – only created once per tab
let contextPromise: Promise<DataCaptureContext> | null = null;

export function getScanditContext(): Promise<DataCaptureContext> {
  if (!contextPromise) {
    const libraryLocation = getLibLocation();
    console.log("[ScanditCore] Using libraryLocation:", libraryLocation);

    contextPromise = DataCaptureContext.forLicenseKey(SCANDIT_LICENSE_KEY!, {
      libraryLocation,
      moduleLoaders: [barcodeCaptureLoader(), labelCaptureLoader()],
    })
      .then((ctx) => {
        console.log("[ScanditCore] DataCaptureContext ready", ctx);
        return ctx;
      })
      .catch((err) => {
        console.error(
          "[ScanditCore] FAILED to create DataCaptureContext",
          err
        );
        // Don't cache a failed promise
        contextPromise = null;

        const error =
          err instanceof Error
            ? err
            : new Error("Failed to create DataCaptureContext");
        throw error;
      });
  }

  return contextPromise;
}
