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

let bootstrapPromise: Promise<ScanditBootstrap> | null = null;

function extractFields(captured: any) {
  const barcodeField = captured.fields?.find((f: any) => f.name === "ProductBarcode");
  const unitField = captured.fields?.find((f: any) => f.name === "UnitPrice");
  const totalField = captured.fields?.find((f: any) => f.name === "TotalPrice");

  return {
    productCode: barcodeField?.barcode?.data ?? null,
    unitPrice: unitField?.text ?? null,
    totalPrice: totalField?.text ?? null,
  };
}

export async function getScanditBootstrap(
  container: HTMLElement,
  { onLabelCaptured }: { onLabelCaptured: (data: ParsedLabelData) => void }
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

    // 3) LabelCapture definitions
    // We keep BOTH definitions, but we do NOT make “price” required.
    // We enforce the step behavior in the listener instead.

    const productBarcodeRequired = await new CustomBarcodeBuilder()
      .setSymbology(Symbology.EAN13UPCA) // UPC-A + EAN-13
      .isOptional(false)
      .build("ProductBarcode");

    const productBarcodeOptional = await new CustomBarcodeBuilder()
      .setSymbology(Symbology.EAN13UPCA)
      .isOptional(true)
      .build("ProductBarcode");

    const unitPriceField = await new UnitPriceTextBuilder()
      .isOptional(true)
      .build("UnitPrice");

    const totalPriceField = await new TotalPriceTextBuilder()
      .isOptional(true) // IMPORTANT: optional here; we'll require it in PRICE_LABEL phase logic
      .build("TotalPrice");

    const productOnlyLabelDef = await new LabelDefinitionBuilder()
      .addCustomBarcode(productBarcodeRequired)
      .build("ProductBarcodeOnly");

    const shelfLabelDef = await new LabelDefinitionBuilder()
      .addCustomBarcode(productBarcodeOptional) // shelf tags may or may not have a readable barcode
      .addTotalPriceText(totalPriceField)
      .addUnitPriceText(unitPriceField)
      .build("ShelfPriceLabel");

    const labelSettings = await new LabelCaptureSettingsBuilder()
      .addLabel(productOnlyLabelDef)
      .addLabel(shelfLabelDef)
      .build();

    const labelCapture = await LabelCapture.forContext(context, labelSettings);

    // Phase enforcement happens here
    let currentPhase: ScanPhase = "PRODUCT_BARCODE";

    const labelListener: LabelCaptureListener = {
      didUpdateSession: (_mode: LabelCapture, session: LabelCaptureSession) => {
        const labels = (session as any).capturedLabels as CapturedLabel[] | undefined;
        if (!labels || labels.length === 0) return;

        // Debug: show all labels & what we extracted
        console.log(
          "[LabelCapture] phase:",
          currentPhase,
          "labels:",
          labels.map((c: any) => {
            const e = extractFields(c);
            return {
              // some SDKs expose labelName/label/name; we log what exists
              labelName: c.labelName ?? c.label?.name ?? c.label?.identifier ?? null,
              ...e,
            };
          })
        );

        if (currentPhase === "PRODUCT_BARCODE") {
          // Pick ANY captured label that contains a product barcode
          const match = labels
            .map((c: any) => ({ c, e: extractFields(c) }))
            .find(({ e }) => !!e.productCode);

          if (!match) return;

          // Enforce: product step emits barcode ONLY
          onLabelCaptured({
            productCode: match.e.productCode,
            unitPrice: null,
            totalPrice: null,
          });
          return;
        }

        if (currentPhase === "PRICE_LABEL") {
          // Pick ANY captured label that contains price text (total preferred; unit okay)
          const match = labels
            .map((c: any) => ({ c, e: extractFields(c) }))
            .find(({ e }) => !!e.totalPrice || !!e.unitPrice);

          if (!match) return;

          // Enforce: shelf step emits price ONLY (ignore barcode by design)
          onLabelCaptured({
            productCode: null,
            unitPrice: match.e.unitPrice,
            totalPrice: match.e.totalPrice,
          });
          return;
        }
      },
    };

    labelCapture.addListener(labelListener);
    await LabelCaptureBasicOverlay.withLabelCaptureForView(labelCapture, view);

    await labelCapture.setEnabled(true);

    async function setPhase(phase: ScanPhase) {
      currentPhase = phase;
      console.log("[ScanditBootstrap] setPhase", phase);
    }

    return { view, camera, labelCapture, setPhase };
  })();

  return bootstrapPromise;
}
