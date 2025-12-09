// lib/scanner/scanditLabelEngine.ts

import {
  DataCaptureContext,
  DataCaptureView,
  Camera,
  FrameSourceState,
  RectangularViewfinder,
  RectangularViewfinderStyle,
} from "@scandit/web-datacapture-core";

import {
  labelCaptureLoader,
  LabelCapture,
  LabelCaptureSettingsBuilder,
  LabelDefinitionBuilder,
  TotalPriceTextBuilder,
  LabelCaptureBasicOverlay,
  type LabelCaptureListener,
  type LabelCaptureSession,
  type CapturedLabel,
} from "@scandit/web-datacapture-label";

import type {
  ScannerEngine,
  ScannerStartOptions,
  ScanResult,
} from "./types";

const SCANDIT_LICENSE_KEY =
  process.env.NEXT_PUBLIC_SCANDIT_LICENSE_KEY || "";

// Where Scandit’s WASM/engine files live.
// You should have this folder available under /public/library/engine in your Next app.
const SCANDIT_LIBRARY_LOCATION = new URL(
  "library/engine/",
  typeof document !== "undefined" ? document.baseURI : "http://localhost"
).toString();

/** Extract a price-like string ("3.99", "12.49") from arbitrary text. */
function normalizePriceText(text: string): string | null {
  const cleaned = text.replace(/[^0-9.,]/g, "").trim();
  if (!cleaned) return null;

  const normalized = cleaned.replace(",", ".");
  const match = normalized.match(/\d+(\.\d{1,2})?/);
  return match ? match[0] : null;
}

/**
 * ScanditLabelPriceEngine
 *
 * Uses Scandit Smart Label Capture to detect a "Total Price" field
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

    if (!SCANDIT_LICENSE_KEY) {
      throw new Error(
        "[ScanditLabelPriceEngine] NEXT_PUBLIC_SCANDIT_LICENSE_KEY is not set"
      );
    }

    this.containerEl = container;

    // 1) Create context – THIS is where the DataCaptureWorker is created.
    //    We pass labelCaptureLoader so the label module (incl. TotalPriceTextBuilder)
    //    has its worker correctly initialized.
    if (!this.context) {
      this.context = await DataCaptureContext.forLicenseKey(
        SCANDIT_LICENSE_KEY,
        {
          libraryLocation: SCANDIT_LIBRARY_LOCATION,
          moduleLoaders: [labelCaptureLoader()],
        }
      );
    }

    // 2) DataCaptureView attached to our container
    if (!this.view) {
      this.view = new DataCaptureView();
      this.view.connectToElement(container);
      await this.view.setContext(this.context);
    }

    // 3) Camera setup
    if (!this.camera) {
      this.camera = Camera.pickBestGuess();
      await this.context.setFrameSource(this.camera);

      const cameraSettings =
        LabelCapture.createRecommendedCameraSettings();
      await this.camera.applySettings(cameraSettings);
    }

    // 4) Build label definition with a "Total Price" field
    const totalPriceText = await new TotalPriceTextBuilder()
      .isOptional(false)
      .build("Total Price");

    const labelDefinition = await new LabelDefinitionBuilder()
      .addTotalPriceText(totalPriceText)
      .build("OpenAisle Price Label");

    const settings = await new LabelCaptureSettingsBuilder()
      .addLabel(labelDefinition)
      .build();

    // 5) Create LabelCapture mode
    this.labelCapture = await LabelCapture.forContext(this.context, settings);

    // 6) Basic overlay + viewfinder so user sees what Smart Label is doing
    const overlay = await LabelCaptureBasicOverlay.withLabelCapture(
      this.labelCapture
    );
    await this.view.addOverlay(overlay);

    const viewfinder = new RectangularViewfinder(
      RectangularViewfinderStyle.Square
    );
    await overlay.setViewfinder(viewfinder);

    // 7) Listener → emit ScanResult(kind: "price")
    const self = this;

    const listener: LabelCaptureListener = {
      async didUpdateSession(
        labelCapture: LabelCapture,
        session: LabelCaptureSession
      ) {
        if (!session.capturedLabels.length) return;

        const lastLabel: CapturedLabel =
          session.capturedLabels[session.capturedLabels.length - 1];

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
        console.log(
          "[LabelEngine] raw price text:",
          rawText,
          "normalized:",
          normalized
        );

        if (!normalized) return;

        const result: ScanResult = {
          kind: "price",
          value: normalized,
          raw: { label: lastLabel, rawText },
          timestamp: Date.now(),
        };

        if (self.resultCallback) {
          self.resultCallback(result);
        }

        // Stop Smart Label until the outer state machine restarts us
        await labelCapture.setEnabled(false);
      },
    };

    this.listener = listener;
    this.labelCapture.addListener(listener);

    // 8) Start camera + Smart Label mode
    await this.camera.switchToDesiredState(FrameSourceState.On);
    await this.labelCapture.setEnabled(true);
  }

  async stop(): Promise<void> {
    if (this.labelCapture && this.listener) {
      this.labelCapture.removeListener(this.listener);
    }
    if (this.labelCapture) {
      await this.labelCapture.setEnabled(false);
    }

    this.labelCapture = null;
    this.listener = null;
    // we intentionally keep context/view/camera alive
  }
}
