// lib/scanner/scanditBootstrap.ts
"use client";

import {
  DataCaptureView,
  Camera,
  CameraSettings,
  FrameSourceState,
} from "@scandit/web-datacapture-core";
import {
  LabelCapture,
  LabelCaptureBasicOverlay,
  LabelCaptureSettingsBuilder,
  LabelDefinitionBuilder,
  CustomBarcodeBuilder,
  UnitPriceTextBuilder,
  TotalPriceTextBuilder,
  type LabelCaptureSession,
  type LabelCaptureListener,
  type CapturedLabel,
} from "@scandit/web-datacapture-label";

import { getScanditContext } from "./scanditCore";

export type ScanPhase = "PRODUCT_BARCODE" | "PRICE_LABEL";

export interface ParsedLabelData {
  productCode: string | null;
  unitPrice: string | null;
  totalPrice: string | null;
}

export interface ScanditBootstrap {
  view: DataCaptureView;
  camera: Camera;
  labelCapture: LabelCapture;
  setPhase: (phase: ScanPhase) => Promise<void>;
}

let bootstrapPromise: Promise<ScanditBootstrap> | null = null;

export async function getScanditBootstrap(
  container: HTMLElement,
  {
    onLabelCaptured,
  }: {
    onLabelCaptured: (data: ParsedLabelData) => void;
  }
): Promise<ScanditBootstrap> {
  if (bootstrapPromise) {
    const boot = await bootstrapPromise;
    boot.view.connectToElement(container);
    return boot;
  }

  bootstrapPromise = (async () => {
    const context = await getScanditContext();
    console.log("[ScanditBootstrap] got shared context", context);

    // 1) View
    const view = new DataCaptureView();
    view.connectToElement(container);
    await view.setContext(context);
    console.log("[ScanditBootstrap] DataCaptureView attached");

    // 2) Camera
    const camera = Camera.pickBestGuess();
    await context.setFrameSource(camera);

    const cameraSettings = new CameraSettings();
    await camera.applySettings(cameraSettings);

    await camera.switchToDesiredState(FrameSourceState.On);
    console.log("[ScanditBootstrap] camera ON");

    // 3) LabelCapture – one mode for everything (barcode + price text)
    const productBarcodeField = await new CustomBarcodeBuilder()
      .isOptional(true) // allow labels without barcode (e.g., some shelf tags)
      .build("ProductBarcode");

    const unitPriceField = await new UnitPriceTextBuilder()
      .isOptional(true)
      .build("UnitPrice");

    const totalPriceField = await new TotalPriceTextBuilder()
      .isOptional(true)
      .build("TotalPrice");

    const labelDefinition = await new LabelDefinitionBuilder()
      .addCustomBarcode(productBarcodeField)
      .addUnitPriceText(unitPriceField)
      .addTotalPriceText(totalPriceField)
      .build("GroceryLabel");

    const labelSettings = await new LabelCaptureSettingsBuilder()
      .addLabel(labelDefinition)
      .build();

    const labelCapture = await LabelCapture.forContext(context, labelSettings);

    const labelListener: LabelCaptureListener = {
      didUpdateSession: (_mode: LabelCapture, session: LabelCaptureSession) => {
        if (!session.capturedLabels.length) return;

        const captured: CapturedLabel = session.capturedLabels[0];

        const barcodeField = captured.fields.find(
          (f) => f.name === "ProductBarcode"
        );
        const unitField = captured.fields.find(
          (f) => f.name === "UnitPrice"
        );
        const totalField = captured.fields.find(
          (f) => f.name === "TotalPrice"
        );

        const productCode = barcodeField?.barcode?.data ?? null;
        const unitPrice = unitField?.text ?? null;
        const totalPrice = totalField?.text ?? null;

        console.log("[ScanditBootstrap] label captured", {
          productCode,
          unitPrice,
          totalPrice,
        });

        onLabelCaptured({
          productCode,
          unitPrice,
          totalPrice,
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

    // Always enabled – we let the React UI decide "phase"
    await labelCapture.setEnabled(true);

    let currentPhase: ScanPhase = "PRODUCT_BARCODE";

    async function setPhase(phase: ScanPhase) {
      currentPhase = phase;
      console.log("[ScanditBootstrap] setPhase", phase);
      // For now, phase is only used by UI – label settings stay the same.
      // Later, we can vary settings per phase if needed.
      return;
    }

    return {
      view,
      camera,
      labelCapture,
      setPhase,
    };
  })();

  return bootstrapPromise;
}
