// lib/scanner/scanditCore.ts
import { DataCaptureContext } from "@scandit/web-datacapture-core";
import { barcodeCaptureLoader } from "@scandit/web-datacapture-barcode";
import { labelCaptureLoader } from "@scandit/web-datacapture-label";

const SCANDIT_LICENSE_KEY = process.env.NEXT_PUBLIC_SCANDIT_LICENSE_KEY!;

// Guard against SSR – don't touch `document` on the server
function getLibLocation() {
  if (typeof document === "undefined") {
    // This value is never actually used on the server; just needs to be valid-ish.
    return "/sdc-lib/";
  }
  // Adjust this to wherever you’re serving the copied sdc-lib folder
  return new URL("sdc-lib/", document.baseURI).toString();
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
