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

import { Symbology } from "@scandit/web-datacapture-barcode";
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

// singleton per browser tab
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

    // 3) LabelCapture – two definitions:
    //    A) Product barcode only (UPC/EAN)
    //    B) Shelf label price (TotalPrice required; UnitPrice optional; barcode optional)
    const productBarcodeRequired = await new CustomBarcodeBuilder()
      .setSymbology(Symbology.EAN13UPCA) // UPC-A + EAN-13
      .isOptional(false)
      .build("ProductBarcode");

    const productBarcodeOptional = await new CustomBarcodeBuilder()
      .setSymbology(Symbology.EAN13UPCA)
      .isOptional(true)
      .build("ProductBarcode");

    const totalPriceField = await new TotalPriceTextBuilder()
      .isOptional(false) // we want price text from shelf label; total is the most reliable
      .build("TotalPrice");

    const unitPriceField = await new UnitPriceTextBuilder()
      .isOptional(true) // unit is often missing/format varies
      .build("UnitPrice");

    // A) Product-only (barcode)
    const productOnlyLabelDef = await new LabelDefinitionBuilder()
      .addCustomBarcode(productBarcodeRequired)
      .build("ProductBarcodeOnly");

    // B) Shelf price label (price text; barcode optional)
    const shelfLabelDef = await new LabelDefinitionBuilder()
      .addCustomBarcode(productBarcodeOptional)
      .addTotalPriceText(totalPriceField)
      .addUnitPriceText(unitPriceField)
      .build("ShelfPriceLabel");

    const labelSettings = await new LabelCaptureSettingsBuilder()
      .addLabel(productOnlyLabelDef)
      .addLabel(shelfLabelDef)
      .build();

    const labelCapture = await LabelCapture.forContext(context, labelSettings);

    // Phase is enforced in our listener (not by Scandit)
    let currentPhase: ScanPhase = "PRODUCT_BARCODE";

    const labelListener: LabelCaptureListener = {
      didUpdateSession: (_mode: LabelCapture, session: LabelCaptureSession) => {
        if (!session.capturedLabels.length) return;

        const captured: CapturedLabel = session.capturedLabels[0];

        // Pull fields
        const barcodeField = captured.fields.find(
          (f: any) => f.name === "ProductBarcode"
        );
        const totalField = captured.fields.find(
          (f: any) => f.name === "TotalPrice"
        );
        const unitField = captured.fields.find(
          (f: any) => f.name === "UnitPrice"
        );

        const productCode = (barcodeField as any)?.barcode?.data ?? null;
        const totalPrice = (totalField as any)?.text ?? null;
        const unitPrice = (unitField as any)?.text ?? null;

        // Helpful debug
        console.log("[LabelCapture] phase:", currentPhase);
        console.log(
          "[LabelCapture] fields:",
          captured.fields.map((f: any) => ({
            name: f.name,
            text: f.text ?? null,
            barcode: f.barcode?.data ?? null,
          }))
        );
        console.log("[LabelCapture] parsed:", { productCode, totalPrice, unitPrice });

        // Enforce your desired behavior:
        // 1) PRODUCT_BARCODE phase => ONLY emit productCode (ignore prices)
        if (currentPhase === "PRODUCT_BARCODE") {
          if (!productCode) return; // don't advance unless we got a barcode
          onLabelCaptured({
            productCode,
            unitPrice: null,
            totalPrice: null,
          });
          return;
        }

        // 2) PRICE_LABEL phase => ONLY emit price text (barcode optional; ignore if no total price)
        if (currentPhase === "PRICE_LABEL") {
          if (!totalPrice && !unitPrice) return; // require some price signal; total preferred
          onLabelCaptured({
            productCode: null, // IMPORTANT: ignore barcode here by design
            unitPrice: unitPrice ?? null,
            totalPrice: totalPrice ?? null,
          });
          return;
        }
      },
    };

    labelCapture.addListener(labelListener);

    await LabelCaptureBasicOverlay.withLabelCaptureForView(labelCapture, view);
    console.log("[ScanditBootstrap] label overlay ready");

    await labelCapture.setEnabled(true);

    async function setPhase(phase: ScanPhase) {
      currentPhase = phase;
      console.log("[ScanditBootstrap] setPhase", phase);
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
