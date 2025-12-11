// lib/scanner/scanditCore.ts
import { DataCaptureContext } from "@scandit/web-datacapture-core";
import { barcodeCaptureLoader } from "@scandit/web-datacapture-barcode";
import { labelCaptureLoader } from "@scandit/web-datacapture-label";

const SCANDIT_LICENSE_KEY = process.env.NEXT_PUBLIC_SCANDIT_LICENSE_KEY!;
if (!SCANDIT_LICENSE_KEY) {
  // This will surface VERY clearly in the browser / console if env is misconfigured.
  // And prevents us from ever returning an "undefined" context.
  throw new Error(
    "NEXT_PUBLIC_SCANDIT_LICENSE_KEY is missing. Set it in your env."
  );
}

// Guard against SSR – don't touch `document` on the server
function getLibLocation() {
  if (typeof document === "undefined") {
    // This is only used during SSR, but the value must still be a valid-ish string.
    return "/sdc-lib/";
  }

  // This must match where you copied the Scandit .js/.wasm files:
  // public/sdc-lib/...
  return new URL("sdc-lib/", document.baseURI).toString();
}

let contextPromise: Promise<DataCaptureContext> | null = null;

export function getScanditContext(): Promise<DataCaptureContext> {
  if (!contextPromise) {
    console.log("[ScanditCore] Creating DataCaptureContext");

    contextPromise = DataCaptureContext.forLicenseKey(SCANDIT_LICENSE_KEY, {
      libraryLocation: getLibLocation(),
      moduleLoaders: [
        barcodeCaptureLoader(), // for BarcodeCapture
        labelCaptureLoader(),   // for LabelCapture
      ],
    }).then((ctx) => {
      console.log("[ScanditCore] DataCaptureContext ready", ctx);
      return ctx;
    }).catch((err) => {
      console.error("[ScanditCore] FAILED to create DataCaptureContext", err);
      // Very important: don't cache a failed promise as "the" context
      contextPromise = null;
      throw err;
    });
  }

  return contextPromise;
}
