// lib/ml/modelAvailability.ts
//
// Checks if ONNX models are available and ready for inference
// Provides fallback to Tesseract when models aren't ready

export interface ModelStatus {
  yolo: boolean;
  paddleocr: boolean;
  llava: boolean;
  anyAvailable: boolean;
  allAvailable: boolean;
  fallbackMode: "tesseract" | "none";
  message: string;
}

/**
 * Check which models are available
 * Returns status object indicating what can be used
 */
export async function checkModelAvailability(): Promise<ModelStatus> {
  const status: ModelStatus = {
    yolo: false,
    paddleocr: false,
    llava: false,
    anyAvailable: false,
    allAvailable: false,
    fallbackMode: "tesseract",
    message: "",
  };

  try {
    // Try to fetch metadata
    const response = await fetch("/models/metadata.json");
    if (!response.ok) {
      status.message = "Models not initialized. Using Tesseract fallback.";
      return status;
    }

    const metadata = await response.json();

    // Check each model's availability
    if (metadata.yolo?.status !== "pending") {
      // Try to actually fetch the model
      const yoloResponse = await fetch(metadata.yolo?.modelPath || "/models/yolo-v8-nano.onnx", {
        method: "HEAD",
      });
      status.yolo = yoloResponse.ok;
    }

    if (metadata.paddleocr?.status !== "pending") {
      const ocrResponse = await fetch(metadata.paddleocr?.modelPath || "/models/paddleocr-mobile.onnx", {
        method: "HEAD",
      });
      status.paddleocr = ocrResponse.ok;
    }

    // LLaVA is optional (heavyweight)
    if (metadata.llava?.status !== "pending") {
      const llavaResponse = await fetch(metadata.llava?.modelPath || "/models/llava-quantized.onnx", {
        method: "HEAD",
      });
      status.llava = llavaResponse.ok;
    }

    status.anyAvailable = status.yolo || status.paddleocr;
    status.allAvailable = status.yolo && status.paddleocr;

    if (status.allAvailable) {
      status.fallbackMode = "none";
      status.message = "All models ready. Using YOLO + PaddleOCR pipeline.";
    } else if (status.anyAvailable) {
      status.message = "Partial models available. Using hybrid mode.";
    } else {
      status.message = "Models not yet trained. Using Tesseract fallback.";
    }

    return status;
  } catch (err) {
    console.warn("[ModelAvailability] Error checking models:", err);
    status.message = "Could not check models. Using Tesseract fallback.";
    return status;
  }
}

/**
 * Get a user-friendly status message
 */
export function getModelStatusMessage(status: ModelStatus): string {
  if (status.allAvailable) {
    return "🤖 AI models active";
  } else if (status.anyAvailable) {
    return "🔄 AI models partial";
  } else {
    return "📷 OCR mode (collect data to train AI)";
  }
}

/**
 * Check if we should use the ML pipeline or fall back to Tesseract
 */
export function shouldUseMLPipeline(status: ModelStatus): boolean {
  // Only use ML pipeline if both YOLO and PaddleOCR are available
  return status.yolo && status.paddleocr;
}
