// lib/ml/visionPipeline.ts
//
// Complete local vision inference pipeline
// Combines YOLO (detection) + PaddleOCR (extraction) + Groq LLM (understanding)
// All runs locally in-browser except LLM API call

import { Tensor } from "onnxruntime-web";
import { modelManager } from "./modelManager";
import { paddleOCR } from "./paddleOCRInference";

/**
 * Price extraction result
 */
export interface PriceExtractionResult {
  totalPrice: string;
  unitPrice: string | null;
  unitBasis: string | null;
  confidence: number;
  detectionBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  rawText?: string;
  metrics: {
    yoloLatency: number;
    ocrLatency: number;
    llavaLatency: number;
    totalLatency: number;
  };
}

/**
 * Local vision pipeline for price tag analysis
 */
export class VisionPipeline {
  private static instance: VisionPipeline;

  private constructor() {}

  static getInstance(): VisionPipeline {
    if (!VisionPipeline.instance) {
      VisionPipeline.instance = new VisionPipeline();
    }
    return VisionPipeline.instance;
  }

  /**
   * Main pipeline: Image → Detection → OCR → Understanding → Structured Price
   */
  async analyzePriceTag(imageData: ImageData | HTMLCanvasElement): Promise<PriceExtractionResult> {
    const pipelineStart = performance.now();
    const metrics = {
      yoloLatency: 0,
      ocrLatency: 0,
      llavaLatency: 0,
      totalLatency: 0,
    };

    try {
      // Step 1: Detect price tag region with YOLO
      console.log("[VisionPipeline] Step 1: Detecting price tag region...");
      const { priceTagRegion, detectionBox, yoloLatency } = await this.detectPriceTagRegion(imageData);
      metrics.yoloLatency = yoloLatency;

      if (!priceTagRegion) {
        console.warn("[VisionPipeline] No price tag detected");
        return {
          totalPrice: "",
          unitPrice: null,
          unitBasis: null,
          confidence: 0,
          metrics,
        };
      }

      // Step 2: Extract text with PaddleOCR
      console.log("[VisionPipeline] Step 2: Extracting text with OCR...");
      const { extractedText, ocrLatency, rawText } = await this.extractTextFromRegion(priceTagRegion);
      metrics.ocrLatency = ocrLatency;

      if (!extractedText) {
        console.warn("[VisionPipeline] No text extracted");
        return {
          totalPrice: "",
          unitPrice: null,
          unitBasis: null,
          confidence: 0.3,
          detectionBox,
          rawText,
          metrics,
        };
      }

      // Step 3: Understand context and extract structured data with LLaVA
      console.log("[VisionPipeline] Step 3: Understanding context with vision model...");
      const { priceData, llavaLatency } = await this.extractPriceDataWithLLaVA(
        priceTagRegion,
        extractedText
      );
      metrics.llavaLatency = llavaLatency;

      metrics.totalLatency = performance.now() - pipelineStart;

      return {
        ...priceData,
        detectionBox,
        rawText,
        metrics,
      };
    } catch (err) {
      console.error("[VisionPipeline] Pipeline error:", err);
      throw err;
    }
  }

  /**
   * Step 1: Detect price tag region using YOLO v8 (or full frame fallback)
   */
  private async detectPriceTagRegion(
    imageData: ImageData | HTMLCanvasElement
  ): Promise<{
    priceTagRegion: ImageData | null;
    detectionBox: PriceExtractionResult["detectionBox"];
    yoloLatency: number;
  }> {
    const startTime = performance.now();

    // Ensure imageData is ImageData type for consistent handling
    let imageDataParam: ImageData;
    if (imageData instanceof HTMLCanvasElement) {
      const ctx = imageData.getContext("2d");
      if (!ctx) throw new Error("Could not get canvas context");
      imageDataParam = ctx.getImageData(0, 0, imageData.width, imageData.height);
    } else {
      imageDataParam = imageData;
    }

    try {
      // Check if YOLO model is available
      const yoloAvailable = await modelManager.isModelAvailable("yolo");
      
      if (!yoloAvailable) {
        console.log("[VisionPipeline] YOLO model not available, using full frame");
        // Fallback: Use full frame as detection region
        return {
          priceTagRegion: imageDataParam,
          detectionBox: {
            x: 0,
            y: 0,
            width: imageDataParam.width,
            height: imageDataParam.height,
          },
          yoloLatency: performance.now() - startTime,
        };
      }

      // Preprocess image to tensor
      const tensor = this.imageToTensor(imageData);

      // Run YOLO inference
      const result = await modelManager.runInference("yolo", tensor);
      // Note: Tensor doesn't expose a dispose() method in onnxruntime-web types,
      // memory is managed automatically by the runtime
      
      if (!result) {
        console.warn("[VisionPipeline] YOLO inference returned null, using full frame");
        return {
          priceTagRegion: imageDataParam,
          detectionBox: {
            x: 0,
            y: 0,
            width: imageDataParam.width,
            height: imageDataParam.height,
          },
          yoloLatency: performance.now() - startTime,
        };
      }

      const { output, metrics } = result;

      // Parse YOLO output: detect price tag bounding boxes
      const detections = this.parseYOLOOutput(output, imageData);

      if (detections.length === 0) {
        // No detections - use center crop as likely price area
        const centerCrop = {
          x: Math.floor(imageDataParam.width * 0.15),
          y: Math.floor(imageDataParam.height * 0.15),
          width: Math.floor(imageDataParam.width * 0.7),
          height: Math.floor(imageDataParam.height * 0.7),
        };
        const regionImageData = this.extractRegionFromImage(imageDataParam, centerCrop);
        
        return {
          priceTagRegion: regionImageData,
          detectionBox: centerCrop,
          yoloLatency: metrics.latencyMs,
        };
      }

      // Get best detection (highest confidence)
      const bestDetection = detections.reduce((prev, curr) =>
        (curr.confidence || 0) > (prev.confidence || 0) ? curr : prev
      );

      // Extract region from original image
      const regionImageData = this.extractRegionFromImage(imageDataParam, bestDetection.box);

      return {
        priceTagRegion: regionImageData,
        detectionBox: bestDetection.box,
        yoloLatency: metrics.latencyMs,
      };
    } catch (err) {
      console.error("[VisionPipeline] YOLO detection error:", err);
      // Fallback to full frame on error
      return {
        priceTagRegion: imageDataParam,
        detectionBox: {
          x: 0,
          y: 0,
          width: imageDataParam.width,
          height: imageDataParam.height,
        },
        yoloLatency: performance.now() - startTime,
      };
    }
  }

  /**
   * Step 2: Extract text from detected region using PaddleOCR or Tesseract fallback
   */
  private async extractTextFromRegion(
    regionImageData: ImageData
  ): Promise<{
    extractedText: string;
    ocrLatency: number;
    rawText: string;
  }> {
    const startTime = performance.now();

    try {
      // Check if PaddleOCR ONNX model is available
      const ocrAvailable = await paddleOCR.isAvailable();
      
      if (ocrAvailable) {
        console.log("[VisionPipeline] Using PaddleOCR ONNX model");
        
        // Run PaddleOCR inference
        const result = await paddleOCR.recognize(regionImageData);
        
        if (result.text) {
          const cleanedText = this.cleanOCRText(result.text);
          return {
            extractedText: cleanedText,
            ocrLatency: result.latencyMs,
            rawText: result.text,
          };
        }
        
        console.warn("[VisionPipeline] PaddleOCR returned empty, trying Tesseract");
      } else {
        console.log("[VisionPipeline] PaddleOCR not available, using Tesseract fallback");
      }

      // Fallback to Tesseract
      return this.extractTextWithTesseract(regionImageData, startTime);
    } catch (err) {
      console.error("[VisionPipeline] OCR error:", err);
      // Fallback to Tesseract
      return this.extractTextWithTesseract(regionImageData, startTime);
    }
  }

  /**
   * Fallback OCR using Tesseract.js
   */
  private async extractTextWithTesseract(
    regionImageData: ImageData,
    startTime: number
  ): Promise<{
    extractedText: string;
    ocrLatency: number;
    rawText: string;
  }> {
    try {
      // Dynamically import Tesseract to avoid bundling if not needed
      const { createWorker } = await import("tesseract.js");
      
      // Create a canvas to convert ImageData to data URL
      const canvas = document.createElement("canvas");
      canvas.width = regionImageData.width;
      canvas.height = regionImageData.height;
      const ctx = canvas.getContext("2d")!;
      ctx.putImageData(regionImageData, 0, 0);
      const dataUrl = canvas.toDataURL("image/png");
      
      // Create and initialize Tesseract worker
      const worker = await createWorker("eng");
      
      // Recognize text
      const { data } = await worker.recognize(dataUrl);
      await worker.terminate();
      
      const rawText = data.text;
      const cleanedText = this.cleanOCRText(rawText);
      
      console.log("[VisionPipeline] Tesseract OCR result:", cleanedText.substring(0, 100));
      
      return {
        extractedText: cleanedText,
        ocrLatency: performance.now() - startTime,
        rawText,
      };
    } catch (err) {
      console.error("[VisionPipeline] Tesseract fallback failed:", err);
      return {
        extractedText: "",
        ocrLatency: performance.now() - startTime,
        rawText: "",
      };
    }
  }

  /**
   * Step 3: Extract structured price data using Groq LLM
   */
  private async extractPriceDataWithLLaVA(
    regionImageData: ImageData,
    extractedText: string
  ): Promise<{
    priceData: Omit<PriceExtractionResult, "detectionBox" | "rawText" | "metrics">;
    llavaLatency: number;
  }> {
    const startTime = performance.now();

    try {
      // Try to use Groq LLM for price parsing (server-side)
      const response = await fetch("/api/ml/parse-price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ocrText: extractedText }),
      });

      if (response.ok) {
        const result = await response.json();
        if (result.success && result.data) {
          console.log("[VisionPipeline] Groq LLM parsed price:", result.data);
          return {
            priceData: {
              totalPrice: result.data.totalPrice || "",
              unitPrice: result.data.unitPrice || null,
              unitBasis: result.data.unitBasis || null,
              confidence: result.data.confidence || 0.8,
            },
            llavaLatency: performance.now() - startTime,
          };
        }
      }

      // Fallback to regex if API fails
      console.log("[VisionPipeline] LLM API unavailable, using regex fallback");
      const priceData = this.extractPriceDataWithRegex(extractedText);

      return {
        priceData,
        llavaLatency: performance.now() - startTime,
      };
    } catch (err) {
      console.error("[VisionPipeline] LLM error:", err);
      // Fallback to regex extraction
      return {
        priceData: this.extractPriceDataWithRegex(extractedText),
        llavaLatency: performance.now() - startTime,
      };
    }
  }

  /**
   * Fallback: Extract price using regex patterns
   */
  private extractPriceDataWithRegex(text: string): Omit<PriceExtractionResult, "detectionBox" | "rawText" | "metrics"> {
    const patterns = {
      // Main price: $X.XX or X.XX
      totalPrice: /\$?\s*(\d+[\.,]\d{2})/,
      // Unit price: $X.XX PER OZ, $X/oz, X.XX/OZ
      unitPrice: /\$?\s*(\d+[\.,]\d{2,4})\s*(?:per|\/)\s*(\w+)/i,
      // Promotional text
      promo: /(\d)\s*(?:for|\/)\s*\$?\s*(\d+)/i,
    };

    const lines = text.split(/\n/);

    let totalPrice = "";
    let unitPrice: string | null = null;
    let unitBasis: string | null = null;

    for (const line of lines) {
      if (!totalPrice) {
        const match = line.match(patterns.totalPrice);
        if (match) {
          totalPrice = match[1].replace(",", ".");
        }
      }

      if (!unitPrice) {
        const match = line.match(patterns.unitPrice);
        if (match) {
          unitPrice = match[1].replace(",", ".");
          const basis = match[2].toLowerCase();
          if (basis.includes("oz")) unitBasis = "oz";
          else if (basis.includes("lb")) unitBasis = "lb";
          else if (basis.includes("ea")) unitBasis = "ea";
          else unitBasis = basis;
        }
      }

      if (totalPrice && unitPrice) break;
    }

    return {
      totalPrice,
      unitPrice,
      unitBasis,
      confidence: totalPrice ? 0.85 : 0.3,
    };
  }

  /**
   * Convert ImageData or Canvas to ONNX Tensor
   */
  private imageToTensor(imageData: ImageData | HTMLCanvasElement): Tensor {
    let width: number, height: number, data: Uint8ClampedArray;

    if (imageData instanceof HTMLCanvasElement) {
      width = imageData.width;
      height = imageData.height;
      const ctx = imageData.getContext("2d")!;
      const imgData = ctx.getImageData(0, 0, width, height);
      data = imgData.data;
    } else {
      width = imageData.width;
      height = imageData.height;
      data = imageData.data;
    }

    // Normalize to [0, 1] range
    const normalizedData = new Float32Array(data.length);
    for (let i = 0; i < data.length; i += 4) {
      normalizedData[i] = data[i] / 255; // R
      normalizedData[i + 1] = data[i + 1] / 255; // G
      normalizedData[i + 2] = data[i + 2] / 255; // B
      // Skip alpha
    }

    // YOLO expects: 1 x 3 x height x width (NCHW format)
    return new Tensor("float32", normalizedData, [1, 3, height, width]);
  }

  /**
   * Parse YOLO output and extract bounding boxes
   */
  private parseYOLOOutput(
    output: Record<string, Tensor>,
    originalImage: ImageData | HTMLCanvasElement
  ): Array<{
    box: PriceExtractionResult["detectionBox"];
    confidence: number;
  }> {
    // YOLO output format: [1, num_detections, 6] where each detection is [x, y, w, h, conf, class]
    const detections: Array<{ box: PriceExtractionResult["detectionBox"]; confidence: number }> = [];

    try {
      // Get output tensor (usually named 'output' or 'output0')
      const outputTensor = output.output || output.output0;
      if (!outputTensor) return detections;

      const data = outputTensor.data as Float32Array;
      const width = originalImage instanceof HTMLCanvasElement ? originalImage.width : originalImage.width;
      const height = originalImage instanceof HTMLCanvasElement ? originalImage.height : originalImage.height;

      // Parse detections (stride depends on YOLO output format)
      for (let i = 0; i < data.length; i += 6) {
        const x = data[i];
        const y = data[i + 1];
        const w = data[i + 2];
        const h = data[i + 3];
        const conf = data[i + 4];
        // classId is captured for potential future use in filtering/classification
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const _classId = data[i + 5];

        if (conf > 0.5) {
          // Only keep high confidence detections
          detections.push({
            box: {
              x: x / width,
              y: y / height,
              width: w / width,
              height: h / height,
            },
            confidence: conf,
          });
        }
      }
    } catch (err) {
      console.error("[VisionPipeline] Error parsing YOLO output:", err);
    }

    return detections;
  }

  /**
   * Parse PaddleOCR output
   */
  private parseOCROutput(output: Record<string, Tensor>): string {
    try {
      // PaddleOCR output contains recognized text
      // Format depends on the specific ONNX export
      // For now, return placeholder - actual format depends on model
      const textOutput = output.text_output || output.output;
      if (!textOutput) return "";

      // Convert tensor to string (this is simplified - actual implementation depends on model)
      return "";
    } catch (err) {
      console.error("[VisionPipeline] Error parsing OCR output:", err);
      return "";
    }
  }

  /**
   * Clean and normalize OCR text
   */
  private cleanOCRText(text: string): string {
    return text
      .replace(/\s+/g, " ") // Normalize whitespace
      .replace(/[oO]/g, "0") // Common OCR mistakes
      .replace(/[lI|]/g, "1")
      .trim();
  }

  /**
   * Preprocess image for OCR
   */
  private preprocessForOCR(imageData: ImageData): ImageData {
    const data = imageData.data;
    const processed = new ImageData(imageData.width, imageData.height);
    const pData = processed.data;

    for (let i = 0; i < data.length; i += 4) {
      // Convert to grayscale
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];

      // Increase contrast
      const contrast = 1.5;
      const factor = (259 * (contrast * 100 + 255)) / (255 * (259 - contrast * 100));
      let enhanced = factor * (gray - 128) + 128;
      enhanced = Math.max(0, Math.min(255, enhanced));

      // Apply threshold
      const threshold = 140;
      const final = enhanced < threshold ? 0 : 255;

      pData[i] = final; // R
      pData[i + 1] = final; // G
      pData[i + 2] = final; // B
      pData[i + 3] = 255; // A
    }

    return processed;
  }

  /**
   * Extract image region by bounding box
   */
  private extractRegionFromImage(
    imageData: ImageData,
    box: PriceExtractionResult["detectionBox"]
  ): ImageData {
    const width = imageData.width;
    const height = imageData.height;

    const x = Math.floor(box!.x * width);
    const y = Math.floor(box!.y * height);
    const w = Math.floor(box!.width * width);
    const h = Math.floor(box!.height * height);

    const regionImageData = new ImageData(w, h);
    const srcData = imageData.data;
    const dstData = regionImageData.data;

    for (let i = 0; i < h; i++) {
      for (let j = 0; j < w; j++) {
        const srcIdx = ((y + i) * width + (x + j)) * 4;
        const dstIdx = (i * w + j) * 4;
        dstData[dstIdx] = srcData[srcIdx];
        dstData[dstIdx + 1] = srcData[srcIdx + 1];
        dstData[dstIdx + 2] = srcData[srcIdx + 2];
        dstData[dstIdx + 3] = srcData[srcIdx + 3];
      }
    }

    return regionImageData;
  }

  /**
   * Cleanup
   */
  dispose(): void {
    modelManager.releaseAll();
  }
}

export const visionPipeline = VisionPipeline.getInstance();
