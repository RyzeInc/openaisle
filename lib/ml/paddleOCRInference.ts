// lib/ml/paddleOCRInference.ts
//
// PaddleOCR inference - uses ONNX on Chrome/Firefox, API on Safari/iOS
// Safari WebGL has reliability issues with large models

// We'll dynamically load ort to support WASM backend (Chrome/Firefox only)
let ort: typeof import("onnxruntime-web") | null = null;

// PP-OCR character set (for ONNX decoding)
const PP_OCR_CHARS = " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~";

/**
 * Detect if we're on Safari/iOS
 */
function isSafariOrIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const isSafari = /^((?!chrome|android).)*safari/i.test(ua);
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return isSafari || isIOS;
}

/**
 * Load ONNX Runtime - only for Chrome/Firefox (WASM backend)
 */
async function loadOnnxRuntime(): Promise<typeof import("onnxruntime-web")> {
  if (ort) return ort;
  
  // Only load ONNX for non-Safari browsers
  console.log("[PaddleOCR] Loading bundled ONNX Runtime (WASM)...");
  const ortModule = await import("onnxruntime-web");
  ort = ortModule;
  console.log("[PaddleOCR] Bundled ONNX Runtime loaded");
  return ort;
}

export interface OCRResult {
  text: string;
  confidence: number;
  boxes: Array<{
    x: number;
    y: number;
    width: number;
    height: number;
    text: string;
    confidence: number;
  }>;
  latencyMs: number;
}

// Type for InferenceSession (works with both bundled and CDN versions)
interface OrtSession {
  inputNames: string[];
  outputNames: string[];
  run(feeds: Record<string, unknown>): Promise<Record<string, { data: ArrayLike<number>; dims: readonly number[] }>>;
  release(): Promise<void>;
}

/**
 * PaddleOCR inference - uses ONNX for Chrome/Firefox, API for Safari/iOS
 */
export class PaddleOCRInference {
  private static instance: PaddleOCRInference;
  private detSession: OrtSession | null = null;
  private recSession: OrtSession | null = null;
  private loading: Promise<void> | null = null;
  private loadFailed = false;
  private useApiMode = false;

  private constructor() {
    // Safari/iOS uses API mode (server-side OCR)
    this.useApiMode = isSafariOrIOS();
    if (this.useApiMode) {
      console.log("[PaddleOCR] Safari/iOS detected - using API mode");
    }
  }

  static getInstance(): PaddleOCRInference {
    if (!PaddleOCRInference.instance) {
      PaddleOCRInference.instance = new PaddleOCRInference();
    }
    return PaddleOCRInference.instance;
  }

  /**
   * Load recognition models (skipped for Safari/iOS which uses API mode)
   */
  async loadModels(): Promise<void> {
    // Safari/iOS uses API mode - no local model needed
    if (this.useApiMode) {
      console.log("[PaddleOCR] API mode - skipping local model loading");
      return;
    }
    
    if (this.loadFailed) {
      throw new Error("Model loading previously failed");
    }
    if (this.recSession) return;
    if (this.loading) return this.loading;

    this.loading = (async () => {
      console.log("[PaddleOCR] Loading ONNX models (WASM)...");
      const startTime = performance.now();

      try {
        // Load ONNX Runtime (WASM backend for Chrome/Firefox)
        const ortRuntime = await loadOnnxRuntime();
        
        // Configure WASM settings
        ortRuntime.env.wasm.wasmPaths = "/";
        ortRuntime.env.wasm.numThreads = 1;
        ortRuntime.env.wasm.simd = true;

        // Load recognition model
        const session = await ortRuntime.InferenceSession.create("/models/paddleocr-rec.onnx", {
          executionProviders: ["wasm"],
          graphOptimizationLevel: "all",
        });
        
        this.recSession = session as unknown as OrtSession;

        const loadTime = performance.now() - startTime;
        console.log(`[PaddleOCR] Models loaded in ${loadTime.toFixed(0)}ms`);
        console.log(`[PaddleOCR] Recognition input names:`, this.recSession.inputNames);
        console.log(`[PaddleOCR] Recognition output names:`, this.recSession.outputNames);
      } catch (err) {
        // Mark as failed to prevent repeated attempts
        this.loadFailed = true;
        this.loading = null;
        
        // Better error logging for debugging
        const errorMessage = err instanceof Error ? err.message : String(err);
        const errorStack = err instanceof Error ? err.stack : undefined;
        console.error("[PaddleOCR] Failed to load models:", errorMessage);
        if (errorStack) console.error("[PaddleOCR] Stack:", errorStack);
        
        // Check if it's a network error (model file not found)
        try {
          const modelPath = isSafariOrIOS() ? "/models/paddleocr-rec-webgl.onnx" : "/models/paddleocr-rec.onnx";
          const modelCheck = await fetch(modelPath, { method: "HEAD" });
          console.log("[PaddleOCR] Model file check:", modelCheck.status, modelCheck.ok ? "OK" : "FAILED");
        } catch (fetchErr) {
          console.error("[PaddleOCR] Model file not accessible:", fetchErr);
        }
        
        throw new Error(`PaddleOCR model loading failed: ${errorMessage}`);
      }
    })();

    return this.loading;
  }

  /**
   * Check if models are loaded and available
   */
  async isAvailable(): Promise<boolean> {
    try {
      // Check if model file exists
      const response = await fetch("/models/paddleocr-rec.onnx", { method: "HEAD" });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Run OCR on an image - uses API for Safari, ONNX for others
   */
  async recognize(imageData: ImageData): Promise<OCRResult> {
    const startTime = performance.now();

    // Safari/iOS uses server-side API
    if (this.useApiMode) {
      return this.recognizeViaApi(imageData, startTime);
    }

    try {
      await this.loadModels();

      if (!this.recSession) {
        throw new Error("Recognition model not loaded");
      }

      // Preprocess image for PP-OCRv4 recognition
      // Expected input: [1, 3, 48, W] where W is dynamic based on aspect ratio
      const { tensor, width } = await this.preprocessForRecognition(imageData);

      console.log(`[PaddleOCR] Input tensor shape: [1, 3, 48, ${width}]`);

      // Run inference
      const feeds: Record<string, unknown> = {};
      const inputName = this.recSession.inputNames[0];
      feeds[inputName] = tensor;

      const results = await this.recSession.run(feeds);
      const outputName = this.recSession.outputNames[0];
      const output = results[outputName];

      // Parse output - PP-OCRv4 outputs [1, seq_len, num_classes]
      const text = this.decodeRecognitionOutput(output);

      const latencyMs = performance.now() - startTime;
      console.log(`[PaddleOCR] Recognition complete in ${latencyMs.toFixed(0)}ms: "${text}"`);

      return {
        text,
        confidence: 0.85, // TODO: Extract from output
        boxes: [],
        latencyMs,
      };
    } catch (err) {
      console.error("[PaddleOCR] Recognition failed:", err);
      return {
        text: "",
        confidence: 0,
        boxes: [],
        latencyMs: performance.now() - startTime,
      };
    }
  }

  /**
   * Recognize text via server API (used for Safari/iOS)
   */
  private async recognizeViaApi(imageData: ImageData, startTime: number): Promise<OCRResult> {
    try {
      // Convert ImageData to base64
      const canvas = document.createElement("canvas");
      canvas.width = imageData.width;
      canvas.height = imageData.height;
      const ctx = canvas.getContext("2d")!;
      ctx.putImageData(imageData, 0, 0);
      
      // Get base64 (remove data:image/png;base64, prefix)
      const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
      const base64 = dataUrl.split(",")[1];

      console.log("[PaddleOCR] Sending image to OCR API...");

      const response = await fetch("/api/ml/ocr-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64 }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const result = await response.json();
      const latencyMs = performance.now() - startTime;

      console.log(`[PaddleOCR] API OCR complete in ${latencyMs.toFixed(0)}ms: "${result.text}"`);

      return {
        text: result.text || "",
        confidence: result.confidence || 0,
        boxes: [],
        latencyMs,
      };
    } catch (err) {
      console.error("[PaddleOCR] API recognition failed:", err);
      return {
        text: "",
        confidence: 0,
        boxes: [],
        latencyMs: performance.now() - startTime,
      };
    }
  }

  /**
   * Preprocess image for PP-OCRv4 recognition model
   * Input shape: [1, 3, 48, 320] - fixed width for WebGL compatibility
   */
  private async preprocessForRecognition(imageData: ImageData): Promise<{ tensor: unknown; width: number }> {
    const ortRuntime = await loadOnnxRuntime();
    
    const targetHeight = 48;
    // Use fixed width of 320 for WebGL compatibility (model expects concrete shape)
    const targetWidth = 320;

    // Create canvas for resizing
    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d")!;
    
    // Fill with white background first (for padding)
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, targetWidth, targetHeight);

    // Draw resized image preserving aspect ratio
    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = imageData.width;
    tempCanvas.height = imageData.height;
    const tempCtx = tempCanvas.getContext("2d")!;
    tempCtx.putImageData(imageData, 0, 0);
    
    // Calculate scaling to fit in targetWidth while preserving aspect ratio
    const aspectRatio = imageData.width / imageData.height;
    const scaledWidth = Math.min(targetWidth, Math.round(targetHeight * aspectRatio));
    
    // Draw centered/left-aligned
    ctx.drawImage(tempCanvas, 0, 0, scaledWidth, targetHeight);
    const resizedData = ctx.getImageData(0, 0, targetWidth, targetHeight);

    // Convert to CHW format and normalize
    const float32Data = new Float32Array(3 * targetHeight * targetWidth);
    const pixels = resizedData.data;

    for (let y = 0; y < targetHeight; y++) {
      for (let x = 0; x < targetWidth; x++) {
        const srcIdx = (y * targetWidth + x) * 4;
        const dstIdx = y * targetWidth + x;

        // Normalize to [-1, 1] range (PP-OCR uses this normalization)
        // Channel order: RGB
        float32Data[0 * targetHeight * targetWidth + dstIdx] = (pixels[srcIdx] / 255.0 - 0.5) / 0.5;     // R
        float32Data[1 * targetHeight * targetWidth + dstIdx] = (pixels[srcIdx + 1] / 255.0 - 0.5) / 0.5; // G
        float32Data[2 * targetHeight * targetWidth + dstIdx] = (pixels[srcIdx + 2] / 255.0 - 0.5) / 0.5; // B
      }
    }

    const tensor = new ortRuntime.Tensor("float32", float32Data, [1, 3, targetHeight, targetWidth]);
    return { tensor, width: targetWidth };
  }

  /**
   * Decode PP-OCRv4 recognition output to text
   * Output shape: [1, seq_len, num_classes] -> CTC decode
   */
  private decodeRecognitionOutput(output: { data: ArrayLike<number>; dims: readonly number[] }): string {
    const data = output.data as Float32Array;
    const dims = output.dims as number[];

    // dims = [1, seq_len, num_classes]
    const seqLen = dims[1];
    const numClasses = dims[2];

    console.log(`[PaddleOCR] Output dims: [${dims.join(", ")}]`);

    // CTC greedy decode
    const chars: string[] = [];
    let prevIdx = -1;

    for (let t = 0; t < seqLen; t++) {
      // Find argmax for this timestep
      let maxVal = -Infinity;
      let maxIdx = 0;

      for (let c = 0; c < numClasses; c++) {
        const val = data[t * numClasses + c];
        if (val > maxVal) {
          maxVal = val;
          maxIdx = c;
        }
      }

      // Skip blank token (usually index 0) and repeated chars
      if (maxIdx !== 0 && maxIdx !== prevIdx) {
        // Map index to character
        const charIdx = maxIdx - 1; // Offset by 1 for blank token
        if (charIdx >= 0 && charIdx < PP_OCR_CHARS.length) {
          chars.push(PP_OCR_CHARS[charIdx]);
        }
      }

      prevIdx = maxIdx;
    }

    return chars.join("");
  }

  /**
   * Release models from memory
   */
  async release(): Promise<void> {
    if (this.detSession) {
      await this.detSession.release();
      this.detSession = null;
    }
    if (this.recSession) {
      await this.recSession.release();
      this.recSession = null;
    }
    this.loading = null;
  }
}

export const paddleOCR = PaddleOCRInference.getInstance();
