// lib/scanner/scanditLabelEngine.ts

import {
  DataCaptureContext,
  DataCaptureView,
  Camera,
  FrameSourceState,
  RectangularViewfinder,
  RectangularViewfinderStyle,
} from "@scandit/web-datacapture-core";

import { barcodeCaptureLoader } from "@scandit/web-datacapture-barcode";

import {
  LabelCapture,
  LabelCaptureBasicOverlay,
  LabelCaptureListener,
  LabelCaptureSession,
  LabelCaptureSettingsBuilder,
  LabelDefinitionBuilder,
  TotalPriceTextBuilder,
  CapturedLabel,
  // ❌ remove LabelCaptureFeedback
} from "@scandit/web-datacapture-label";

import type {
  ScannerEngine,
  ScannerStartOptions,
  ScanResult,
} from "./types";

const SCANDIT_LICENSE_KEY =
  process.env.NEXT_PUBLIC_SCANDIT_LICENSE_KEY || "";

// You can tune this if you self-host the sdc-lib files.
// For now we'll use "library/engine/" as in the docs, which assumes
// those files are reachable at /library/engine/ in your built app.
const SCANDIT_LIBRARY_LOCATION = new URL(
  "library/engine/",
  typeof document !== "undefined" ? document.baseURI : "http://localhost"
).toString();

/**
 * Extract a price-like string ("3.99", "12.49", "0.99") from whatever
 * text the label returns.
 */
function normalizePriceText(text: string): string | null {
  // Strip currency symbols and spaces
  const cleaned = text.replace(/[^0-9.,]/g, "").trim();

  if (!cleaned) return null;

  // Replace comma with dot if needed, then keep at most two decimals
  const normalized = cleaned.replace(",", ".");
  const match = normalized.match(/\d+(\.\d{1,2})?/);
  return match ? match[0] : null;
}

/**
 * ScanditLabelPriceEngine
 *
 * Uses Smart Label Capture to detect shelf price on a price tag
 * and emits ScanResult with kind: "price".
 */
export class ScanditLabelPriceEngine implements ScannerEngine {
  private context: DataCaptureContext | null = null;
  private view: DataCaptureView | null = null;
  private camera: Camera | null = null;
  private labelCapture: LabelCapture | null = null;

  private resultCallback: ((result: ScanResult) => void) | null = null;
  private listener: LabelCaptureListener | null = null;
  private containerEl: HTMLElement | null = null;

  onResult(cb: (result: ScanResult) => void): void {
    this.resultCallback = cb;
  }

  offResult(cb: (result: ScanResult) => void): void {
    if (this.resultCallback === cb) {
      this.resultCallback = null;
    }
  }

  async start(options: ScannerStartOptions): Promise<void> {
    const container = options.containerElement;
    if (!container) {
      throw new Error(
        "[ScanditLabelPriceEngine] containerElement is required for Smart Label capture"
      );
    }

    this.containerEl = container;

    if (!SCANDIT_LICENSE_KEY) {
      throw new Error(
        "[ScanditLabelPriceEngine] NEXT_PUBLIC_SCANDIT_LICENSE_KEY is not set"
      );
    }

    // 1) Create context if needed
    if (!this.context) {
      this.context = await DataCaptureContext.forLicenseKey(
        SCANDIT_LICENSE_KEY,
        {
          libraryLocation: SCANDIT_LIBRARY_LOCATION,
          moduleLoaders: [barcodeCaptureLoader()],
        }
      );
    }

    // 2) Create DataCaptureView and attach to container
    if (!this.view) {
      this.view = new DataCaptureView();
      this.view.connectToElement(container);
      await this.view.setContext(this.context);
    }

    // 3) Create camera if needed
    if (!this.camera) {
      this.camera = Camera.pickBestGuess();
      await this.context.setFrameSource(this.camera);

      const cameraSettings =
        await LabelCapture.createRecommendedCameraSettings();
      await this.camera.applySettings(cameraSettings);
    }

    // 4) Configure label definition to include a price text
    const priceLabel = await new LabelDefinitionBuilder()
      .addTotalPriceText(
        await new TotalPriceTextBuilder()
          .isOptional(false)
          .build("Total Price")
      )
      .build("OpenAisle Price Label");

    const settings = await new LabelCaptureSettingsBuilder()
      .addLabel(priceLabel)
      .build();

    // 5) Create LabelCapture mode
    this.labelCapture = await LabelCapture.forContext(this.context, settings);

    // Overlay so user sees what’s happening
    const overlay = await LabelCaptureBasicOverlay.withLabelCapture(
      this.labelCapture
    );
    await this.view.addOverlay(overlay);

    // Simple square viewfinder
    const viewfinder = new RectangularViewfinder(
      RectangularViewfinderStyle.Square
    );
    await overlay.setViewfinder(viewfinder);

    // 6) Listener: convert captured label → ScanResult(kind: "price")
const listener: LabelCaptureListener = {
  didUpdateSession: async (
    labelCapture: LabelCapture,
    session: LabelCaptureSession
  ) => {
    if (!session.capturedLabels.length) return;

    const lastLabel: CapturedLabel =
      session.capturedLabels[session.capturedLabels.length - 1];

    // 🔍 DEBUG: see what Smart Label is actually returning
    console.log("[LabelEngine] capturedLabels:", session.capturedLabels);
    console.log("[LabelEngine] lastLabel fields:", lastLabel.fields);

    const priceField = lastLabel.fields.find(
      (f) => f.name === "Total Price"
    );

    const rawText =
      (priceField as any)?.text?.raw ??
      (priceField as any)?.text?.formatted ??
      (priceField as any)?.text ??
      "";

    if (!rawText) {
      console.log("[LabelEngine] No rawText on price field");
      return;
    }

    const normalized = normalizePriceText(String(rawText));
    console.log("[LabelEngine] rawText:", rawText, "normalized:", normalized);

    if (!normalized) return;

    const result: ScanResult = {
      kind: "price",
      value: normalized,
      raw: {
        label: lastLabel,
        rawText,
      },
      timestamp: Date.now(),
    };

    if (this.resultCallback) {
      this.resultCallback(result);
    }

    await labelCapture.setEnabled(false);
  },
};

    this.listener = listener;
    this.labelCapture.addListener(listener);

    // 7) Turn the camera ON
    await this.camera.switchToDesiredState(FrameSourceState.On);
    await this.labelCapture.setEnabled(true);
  }

  async stop(): Promise<void> {
    // Disable label mode, but we don't necessarily have to kill camera;
    // we leave that decision to the barcode engine / outer flow.
    if (this.labelCapture) {
      if (this.listener) {
        this.labelCapture.removeListener(this.listener);
      }
      await this.labelCapture.setEnabled(false);
      this.labelCapture = null;
      this.listener = null;
    }

    // Optional: if you want to fully stop the camera here too, uncomment:
    // if (this.camera) {
    //   await this.camera.switchToDesiredState(FrameSourceState.Off);
    // }

    // NOTE: we keep context & view alive so re-starts are cheaper
  }
}
