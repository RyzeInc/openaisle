/**
 * lib/training/cropImageToROI.ts
 * 
 * Crop captured video frame to the price tag region of interest (ROI)
 * Uses the same ROI calculation as the scanner engine for consistency
 */

export interface ROIBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Calculate the ROI bounds for a price tag based on video/display dimensions
 * Matches the logic in lib/scanner/tesseractEngine.ts
 */
export function calculatePriceTagROI(
  videoElement: HTMLVideoElement
): ROIBounds | null {
  const vw = videoElement.videoWidth;
  const vh = videoElement.videoHeight;
  if (!vw || !vh) return null;

  const dw = videoElement.clientWidth;
  const dh = videoElement.clientHeight;
  if (!dw || !dh) return null;

  // ----- ROI for price tag capture -----
  // Tight crop around just the price area (not the whole tag)
  // Most price tags: main price is centered, ~200-250px wide, ~60-80px tall
  const roiDisplayW = Math.min(dw * 0.5, 250); // Tighter width (50% instead of 80%)
  const roiDisplayH = 80;  // Just the price line (reduced from 120)
  const roiDisplayX = (dw - roiDisplayW) / 2;
  const roiDisplayY = (dh - roiDisplayH) / 2;

  // ----- Map display ROI -> source video coords -----
  const scale = Math.max(dw / vw, dh / vh);
  const drawW = vw * scale;
  const drawH = vh * scale;
  const offsetX = (dw - drawW) / 2;
  const offsetY = (dh - drawH) / 2;

  let srcX = (roiDisplayX - offsetX) / scale;
  let srcY = (roiDisplayY - offsetY) / scale;
  let srcW = roiDisplayW / scale;
  let srcH = roiDisplayH / scale;

  // Clamp to video bounds
  srcX = Math.max(0, Math.min(srcX, vw - srcW));
  srcY = Math.max(0, Math.min(srcY, vh - srcH));
  srcW = Math.min(srcW, vw - srcX);
  srcH = Math.min(srcH, vh - srcY);

  return {
    x: srcX,
    y: srcY,
    width: srcW,
    height: srcH,
  };
}

/**
 * Crop a canvas to the specified ROI bounds
 */
export function cropCanvasToROI(
  sourceCanvas: HTMLCanvasElement,
  roi: ROIBounds
): HTMLCanvasElement {
  const croppedCanvas = document.createElement("canvas");
  croppedCanvas.width = roi.width;
  croppedCanvas.height = roi.height;

  const ctx = croppedCanvas.getContext("2d");
  if (!ctx) {
    console.warn("[cropImageToROI] Could not get canvas context, returning original");
    return sourceCanvas;
  }

  // Draw the cropped region
  ctx.drawImage(
    sourceCanvas,
    roi.x,
    roi.y,
    roi.width,
    roi.height,
    0,
    0,
    roi.width,
    roi.height
  );

  return croppedCanvas;
}

/**
 * Crop a full video frame to just the price tag ROI
 * Returns a cropped canvas or null if ROI cannot be calculated
 */
export function cropVideoFrameToPrice(
  videoElement: HTMLVideoElement,
  sourceCanvas: HTMLCanvasElement
): HTMLCanvasElement | null {
  const roi = calculatePriceTagROI(videoElement);
  if (!roi) return null;

  try {
    return cropCanvasToROI(sourceCanvas, roi);
  } catch (err) {
    console.error("[cropVideoFrameToPrice] Error cropping canvas:", err);
    return null;
  }
}
