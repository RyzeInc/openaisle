// lib/scanner/scanditBootstrap.ts
"use client";

import {
  DataCaptureView,
  Camera,
  FrameSourceState,
} from "@scandit/web-datacapture-core";
import {
  BarcodeCapture,
  BarcodeCaptureSettings,
  BarcodeCaptureOverlay,
  Symbology,
  type BarcodeCaptureListener,
  type BarcodeCaptureSession,
  type Barcode,
} from "@scandit/web-datacapture-barcode";
import {
  LabelCapture,
  LabelCaptureBasicOverlay,
  LabelCaptureSettingsBuilder,
  LabelDefinitionBuilder,
  UnitPriceTextBuilder,
  type LabelCaptureSession,
  type LabelCaptureListener,
  type CapturedLabel,
} from "@scandit/web-datacapture-label";

import { getScanditContext } from "./scanditCore";

export type ScanPhase = "PRODUCT_BARCODE" | "PRICE_LABEL";

export interface ScanditBootstrap {
  view: DataCaptureView;
  camera: Camera;
  barcodeCapture: BarcodeCapture;
  labelCapture: LabelCapture;
  setPhase: (phase: ScanPhase) => Promise<void>;
}

// singleton per browser tab
let bootstrapPromise: Promise<ScanditBootstrap> | null = null;

export async function getScanditBootstrap(
  container: HTMLElement,
  {
    onProductBarcodeScanned,
    onPriceLabelScanned,
  }: {
    onProductBarcodeScanned: (code: string) => void;
    onPriceLabelScanned: (data: {
      productCode: string | null;
      unitPrice: string | null;
      totalPrice: string | null;
    }) => void;
  }
): Promise<ScanditBootstrap> {
  if (bootstrapPromise) {
    const boot = await bootstrapPromise;
    // make sure view is attached to the latest container
    boot.view.connectToElement(container);
    return boot;
  }

  bootstrapPromise = (async () => {
    const context = await getScanditContext();
    console.log("[ScanditBootstrap] got shared context", context);

    // 1) View (Web SDK: construct, then setContext)
    const view = new DataCaptureView();
    view.connectToElement(container);
    await view.setContext(context);
    console.log("[ScanditBootstrap] DataCaptureView attached");

    // 2) Camera
    const camera = Camera.pickBestGuess();
    const barcodeCameraSettings = BarcodeCapture.recommendedCameraSettings;
    await camera.applySettings(barcodeCameraSettings);
    await context.setFrameSource(camera);
    await camera.switchToDesiredState(FrameSourceState.On);
    console.log("[ScanditBootstrap] camera ON");

    // 3) BarcodeCapture mode
    const barcodeSettings = new BarcodeCaptureSettings();
    barcodeSettings.enableSymbologies([
      Symbology.EAN13UPCA,
      Symbology.Code128,
      Symbology.Code39,
      Symbology.QR,
    ]);

    const barcodeCapture = await BarcodeCapture.forContext(
      context,
      barcodeSettings
    );

    const barcodeListener: BarcodeCaptureListener = {
      didScan: (_mode, session: BarcodeCaptureSession) => {
        const newlyRecognized: Barcode | null = session.newlyRecognizedBarcode;
        if (!newlyRecognized) return;

        const code = newlyRecognized.data ?? "";
        if (!code) return;

        console.log("[ScanditBootstrap] barcode scanned", code);
        onProductBarcodeScanned(code);
      },
    };
    barcodeCapture.addListener(barcodeListener);

    const barcodeOverlay = await BarcodeCaptureOverlay.withBarcodeCaptureForView(
      barcodeCapture,
      view
    );
    console.log("[ScanditBootstrap] barcode overlay", barcodeOverlay);

    // 4) LabelCapture (price labels)
    const unitPrice = await new UnitPriceTextBuilder()
      .isOptional(false)
      .build("UnitPrice");

    const labelDefinition = await new LabelDefinitionBuilder()
      .addUnitPriceText(unitPrice)
      .build("PriceLabel");

    const labelSettings = await new LabelCaptureSettingsBuilder()
      .addLabel(labelDefinition)
      .build();

    const labelCapture = await LabelCapture.forContext(context, labelSettings);

    const labelListener: LabelCaptureListener = {
      didUpdateSession: (_mode: LabelCapture, session: LabelCaptureSession) => {
        if (!session.capturedLabels.length) return;
        const captured: CapturedLabel = session.capturedLabels[0];

        const unitField = captured.fields.find(
          (f) => f.name === "UnitPrice"
        );

        const unitPriceText = unitField?.text ?? null;

        console.log("[ScanditBootstrap] label captured", captured);

        onPriceLabelScanned({
          productCode: null, // extend later when you add label barcodes
          unitPrice: unitPriceText,
          totalPrice: null,
        });
      },
    };

    labelCapture.addListener(labelListener);

    const labelOverlay =
      await LabelCaptureBasicOverlay.withLabelCaptureForView(
        labelCapture,
        view
      );
    console.log("[ScanditBootstrap] label overlay", labelOverlay);

    // Initial state: only barcode enabled
    await barcodeCapture.setEnabled(true);
    await labelCapture.setEnabled(false);

    let currentPhase: ScanPhase = "PRODUCT_BARCODE";

    async function setPhase(phase: ScanPhase) {
      currentPhase = phase;
      console.log("[ScanditBootstrap] setPhase", phase);

      await barcodeCapture.setEnabled(phase === "PRODUCT_BARCODE");
      await labelCapture.setEnabled(phase === "PRICE_LABEL");
    }

    return {
      view,
      camera,
      barcodeCapture,
      labelCapture,
      setPhase,
    };
  })();

  return bootstrapPromise;
}
