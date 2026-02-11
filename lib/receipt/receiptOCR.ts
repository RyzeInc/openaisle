// lib/receipt/receiptOCR.ts

/**
 * Receipt OCR Engine
 * 
 * Uses PaddleOCR for text recognition (same as price tag scanning).
 * PaddleOCR uses ONNX locally on Chrome/Firefox, API mode on Safari/iOS.
 */

import { PaddleOCRInference } from "@/lib/ml/paddleOCRInference";
import type { ReceiptLineRaw } from "./types";

interface OCRResult {
  text: string;
  lines: ReceiptLineRaw[];
  confidence: number;
  processingTimeMs: number;
}

/**
 * Extract text from receipt image using PaddleOCR
 */
export async function performReceiptOCR(imageDataUrl: string): Promise<OCRResult> {
  console.log("[Receipt OCR] Starting PaddleOCR recognition");
  const startTime = performance.now();
  
  try {
    // Convert image data URL to ImageData for PaddleOCR
    const imageData = await loadImageData(imageDataUrl);
    
    // Get PaddleOCR instance
    const paddle = PaddleOCRInference.getInstance();
    
    // Load models if needed (no-op for API mode)
    await paddle.loadModels();
    
    // Perform OCR
    console.log("[Receipt OCR] Running PaddleOCR...");
    const result = await paddle.recognize(imageData);
    
    console.log("[Receipt OCR] PaddleOCR result:", {
      text: result.text?.substring(0, 100),
      confidence: result.confidence,
      latency: result.latencyMs
    });
    
    // Parse the text into lines
    const textLines = result.text.split("\n").filter(line => line.trim().length > 0);
    const lines: ReceiptLineRaw[] = textLines.map((text, index) => ({
      lineNumber: index + 1,
      text: text.trim(),
      boundingBox: undefined, // PaddleOCR doesn't provide line-level bboxes in current impl
      ocrConfidence: result.confidence,
    }));
    
    const processingTimeMs = performance.now() - startTime;
    
    console.log("[Receipt OCR] Complete:", {
      linesExtracted: lines.length,
      totalTime: processingTimeMs
    });
    
    return {
      text: result.text,
      lines,
      confidence: result.confidence,
      processingTimeMs,
    };
  } catch (error) {
    console.error("[Receipt OCR] Error:", error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    throw new Error(`Receipt OCR failed: ${errorMessage}`);
  }
}

/**
 * Convert image data URL to ImageData for PaddleOCR
 */
function loadImageData(dataUrl: string): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Could not get canvas context"));
        return;
      }
      
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      resolve(imageData);
    };
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = dataUrl;
  });
}

/**
 * Clean up resources
 */
export async function terminateReceiptOCR(): Promise<void> {
  console.log("[Receipt OCR] Cleanup (PaddleOCR manages its own resources)");
}
