// lib/scanner/scanditCore.ts
import { DataCaptureContext } from "@scandit/web-datacapture-core";
import { barcodeCaptureLoader } from "@scandit/web-datacapture-barcode";
import { labelCaptureLoader } from "@scandit/web-datacapture-label";

const SCANDIT_LICENSE_KEY = process.env.NEXT_PUBLIC_SCANDIT_LICENSE_KEY!;
const LIB_LOCATION = new URL("sdc-lib/", document.baseURI).toString();

let contextPromise: Promise<DataCaptureContext> | null = null;

export function getScanditContext() {
  if (!contextPromise) {
    contextPromise = DataCaptureContext.forLicenseKey(SCANDIT_LICENSE_KEY, {
      libraryLocation: LIB_LOCATION,
      moduleLoaders: [barcodeCaptureLoader(), labelCaptureLoader()],
    });
  }
  return contextPromise;
}
