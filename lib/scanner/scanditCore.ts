// lib/scanner/scanditCore.ts
import { DataCaptureContext } from "@scandit/web-datacapture-core";
import { barcodeCaptureLoader } from "@scandit/web-datacapture-barcode";
import { labelCaptureLoader } from "@scandit/web-datacapture-label";

const SCANDIT_LICENSE_KEY = process.env.NEXT_PUBLIC_SCANDIT_LICENSE_KEY!;

// IMPORTANT: don't read `document` at module top-level
function getLibLocation() {
  if (typeof document === "undefined") {
    // We're on the server / during build. This value will never be used there.
    return "sdc-lib/"; // simple relative path placeholder
  }
  return new URL("sdc-lib/", document.baseURI).toString();
}

let contextPromise: Promise<DataCaptureContext> | null = null;

export function getScanditContext() {
  if (!contextPromise) {
    contextPromise = DataCaptureContext.forLicenseKey(SCANDIT_LICENSE_KEY, {
      libraryLocation: getLibLocation(),
      moduleLoaders: [barcodeCaptureLoader(), labelCaptureLoader()],
    });
  }
  return contextPromise;
}
