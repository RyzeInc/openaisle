// lib/scanner/scanditCore.ts
"use client";

import { DataCaptureContext } from "@scandit/web-datacapture-core";
import { labelCaptureLoader } from "@scandit/web-datacapture-label";

const SCANDIT_LICENSE_KEY = process.env.NEXT_PUBLIC_SCANDIT_LICENSE_KEY;

if (!SCANDIT_LICENSE_KEY) {
  throw new Error(
    "NEXT_PUBLIC_SCANDIT_LICENSE_KEY is missing. Set it in your .env.local"
  );
}

function getLibLocation(): string {
  if (typeof window === "undefined") {
    return "/sdc-lib/";
  }
  return new URL("/sdc-lib/", window.location.origin).toString();
}

let contextPromise: Promise<DataCaptureContext> | null = null;

export function getScanditContext(): Promise<DataCaptureContext> {
  if (!contextPromise) {
    const libraryLocation = getLibLocation();
    console.log("[ScanditCore] Using libraryLocation:", libraryLocation);

    contextPromise = DataCaptureContext.forLicenseKey(SCANDIT_LICENSE_KEY!, {
      libraryLocation,
      moduleLoaders: [labelCaptureLoader()],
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
