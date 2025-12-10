// lib/scanner/scanditCore.ts
import { DataCaptureContext } from "@scandit/web-datacapture-core";
import { barcodeCaptureLoader } from "@scandit/web-datacapture-barcode";
import { labelCaptureLoader } from "@scandit/web-datacapture-label";

const SCANDIT_LICENSE_KEY = process.env.NEXT_PUBLIC_SCANDIT_LICENSE_KEY!;

// Guard against SSR – don't touch `document` on the server
function getLibLocation() {
  // In a Next.js app, anything under /public is served from the root.
  // We copied sdc-lib into public/sdc-lib, so the public URL is "/sdc-lib/".
  return "/sdc-lib/";
}

let contextPromise: Promise<DataCaptureContext> | null = null;

export function getScanditContext(): Promise<DataCaptureContext> {
  if (!contextPromise) {
    contextPromise = DataCaptureContext.forLicenseKey(SCANDIT_LICENSE_KEY, {
      libraryLocation: getLibLocation(),
      moduleLoaders: [barcodeCaptureLoader(), labelCaptureLoader()],
    });
  }
  return contextPromise;
}
