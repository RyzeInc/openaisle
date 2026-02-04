// lib/scanner/tesseractEngine.ts

import type { ScanResult, ScannerEngine, ScannerStartOptions, ExtractedPriceData } from "./types";

type TesseractModule = typeof import("tesseract.js");

/**
 * Adaptive preprocessing for OCR - works across different tag styles:
 * - High contrast shelf tags (standard retail)
 * - Digital/ecommerce displays (Amazon, Whole Foods digital)
 * - Handwritten-style fonts (Whole Foods chalkboard style)
 * 
 * Key insight: DON'T threshold - Tesseract handles grayscale well.
 * Just enhance contrast to make text stand out.
 */
function preprocessForOCR(
  sourceCanvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D
): void {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;
  
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  
  // First pass: analyze image to determine preprocessing strategy
  let minGray = 255, maxGray = 0;
  const grayValues: number[] = [];
  
  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    grayValues.push(gray);
    minGray = Math.min(minGray, gray);
    maxGray = Math.max(maxGray, gray);
  }
  
  const range = maxGray - minGray;
  
  // Second pass: adaptive enhancement
  for (let i = 0; i < data.length; i += 4) {
    const gray = grayValues[i / 4];
    let final: number;
    
    if (range < 50) {
      // Low contrast image (e.g., washed out tag) - aggressive enhancement
      const normalized = range > 0 ? (gray - minGray) / range : 0.5;
      final = normalized < 0.5 ? 0 : 255;
    } else if (range > 200) {
      // High contrast image (standard shelf tag) - light enhancement only
      // Keep grayscale, just stretch contrast
      final = ((gray - minGray) / range) * 255;
    } else {
      // Medium contrast (handwritten, stylized fonts) - moderate enhancement
      // Use softer approach to preserve character shapes
      const contrast = 1.3;
      const factor = (259 * (contrast * 100 + 255)) / (255 * (259 - contrast * 100));
      final = factor * (gray - 128) + 128;
      final = Math.max(0, Math.min(255, final));
    }
    
    data[i] = final;     // R
    data[i + 1] = final; // G
    data[i + 2] = final; // B
  }
  
  ctx.putImageData(imageData, 0, 0);
}

/**
 * Fix common OCR character misreads
 */
function normalizeOCRText(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/[oO]/g, "0")  // Common OCR mistake: O -> 0
    .replace(/[lI|]/g, "1") // Common OCR mistake: l, I, | -> 1
    .replace(/[sS]/g, "5")  // Sometimes S -> 5
    .replace(/[Bb]/g, "8")  // Sometimes B -> 8
    .trim();
}

/**
 * Extract a single price value from text - SMART VERSION
 * Prioritizes larger prices (main prices are usually $X.XX not $0.XX unit prices)
 * Filters out unit prices marked with ¢ or "per oz" etc.
 */
function extractSinglePrice(text: string): string | null {
  // Normalize first to fix common OCR errors
  const normalized = normalizeOCRText(text);
  
  // Find ALL prices in the text, then pick the best one
  const allPrices: { value: number; text: string; isUnitPrice: boolean }[] = [];
  
  // First, identify unit price patterns to exclude
  // "9.16¢" or "9.16 ¢" or "9.16c" - these are per-unit prices
  const unitPriceIndicators = /(\d{1,3})[\.,](\d{2})\s*[¢c]/gi;
  const unitPriceValues = new Set<string>();
  let unitMatch;
  while ((unitMatch = unitPriceIndicators.exec(normalized)) !== null) {
    unitPriceValues.add(`${unitMatch[1]}.${unitMatch[2]}`);
  }
  
  // Also check for "per oz", "per lb" patterns
  const perUnitPattern = /(\d{1,3})[\.,](\d{2})\s*(?:per|\/)\s*(?:oz|lb|ounce|pound)/gi;
  while ((unitMatch = perUnitPattern.exec(normalized)) !== null) {
    unitPriceValues.add(`${unitMatch[1]}.${unitMatch[2]}`);
  }
  
  // Pattern for all prices: $X.XX or X.XX
  const priceRegex = /\$?\s*(\d{1,3})[\.,](\d{2})\b/g;
  let match;
  
  while ((match = priceRegex.exec(normalized)) !== null) {
    const dollars = match[1];
    const cents = match[2];
    const priceText = `${dollars}.${cents}`;
    const value = parseFloat(priceText);
    
    // Check if this is a unit price
    const isUnitPrice = unitPriceValues.has(priceText);
    
    // Filter out tiny prices (likely cents-only misreads) and huge prices
    if (value >= 0.50 && value < 1000) {
      allPrices.push({ value, text: priceText, isUnitPrice });
    }
  }
  
  if (allPrices.length === 0) return null;
  
  // Filter out unit prices first
  const mainPrices = allPrices.filter(p => !p.isUnitPrice);
  
  // If we have non-unit prices, prefer those
  if (mainPrices.length > 0) {
    // Sort by value descending - main price is usually the largest
    mainPrices.sort((a, b) => b.value - a.value);
    return mainPrices[0].text;
  }
  
  // Fallback to all prices if everything looked like unit prices
  allPrices.sort((a, b) => b.value - a.value);
  return allPrices[0].text;
}

/**
 * Extract all price data from OCR text.
 * Handles Whole Foods style tags with:
 * - Main display price (e.g., $3.99 in large stylized font)
 * - Unit price (e.g., "UNIT PRICE $0.2494 PER OUNCE")
 * - Promotional prices (e.g., "2 for $5")
 */
function extractAllPrices(rawText: string): ExtractedPriceData {
  const normalized = normalizeOCRText(rawText);
  
  const result: ExtractedPriceData = {
    displayPrice: null,
    unitPrice: null,
    unitBasis: null,
    promoText: null,
  };
  
  // --- Extract unit price and basis first (more specific pattern) ---
  // Patterns: "UNIT PRICE $0.2494 PER OUNCE", "unit price: $0.50/oz", "$0.25 per lb"
  const unitPricePatterns = [
    // "UNIT PRICE $0.2494 PER OUNCE"
    /unit\s*price[:\s]*\$?\s*(\d+[\.,]\d{2,4})\s*(?:per\s*)?(ounce|oz|pound|lb|each|ea|ct|count|fl\s*oz)/i,
    // "$0.25/oz", "$1.99/lb"
    /\$\s*(\d+[\.,]\d{2,4})\s*[\/\\]\s*(oz|lb|ea|ct|fl\s*oz)/i,
    // "$0.25 per oz"
    /\$\s*(\d+[\.,]\d{2,4})\s*per\s*(ounce|oz|pound|lb|each|ea|ct|count|fl\s*oz)/i,
    // "0.2494 PER OUNCE" (without $)
    /(\d+[\.,]\d{2,4})\s*per\s*(ounce|oz|pound|lb|each|ea)/i,
  ];
  
  for (const pattern of unitPricePatterns) {
    const match = normalized.match(pattern) || rawText.match(pattern);
    if (match) {
      result.unitPrice = match[1].replace(",", ".");
      // Normalize unit basis
      const basis = match[2].toLowerCase();
      if (basis.includes("ounce") || basis === "oz" || basis === "fl oz") {
        result.unitBasis = "oz";
      } else if (basis.includes("pound") || basis === "lb") {
        result.unitBasis = "lb";
      } else if (basis.includes("each") || basis === "ea" || basis === "ct" || basis.includes("count")) {
        result.unitBasis = "ea";
      } else {
        result.unitBasis = basis;
      }
      break;
    }
  }
  
  // --- Extract promotional text ---
  const promoPatterns = [
    // "2 for $5", "3/$10"
    /(\d)\s*(?:for|\/)\s*\$?\s*(\d+(?:[\.,]\d{2})?)/i,
    // "Buy 2 Get 1 Free"
    /(buy\s*\d+\s*get\s*\d+\s*(?:free)?)/i,
    // "Save $1.00"
    /(save\s*\$?\s*\d+(?:[\.,]\d{2})?)/i,
  ];
  
  for (const pattern of promoPatterns) {
    const match = rawText.match(pattern);
    if (match) {
      result.promoText = match[0];
      break;
    }
  }
  
  // --- Extract main display price ---
  // First, try to find prices that are NOT the unit price
  // Split text into lines and look for the "main" price (usually first/largest)
  const lines = rawText.split(/[\n\r]+/);
  
  for (const line of lines) {
    // Skip lines that look like unit price lines
    if (/unit\s*price/i.test(line) || /per\s*(oz|lb|ounce|pound)/i.test(line)) {
      continue;
    }
    
    const normalizedLine = normalizeOCRText(line);
    const price = extractSinglePrice(normalizedLine);
    
    if (price) {
      // Make sure it's not the same as unit price
      if (result.unitPrice && price === result.unitPrice) {
        continue;
      }
      result.displayPrice = price;
      break;
    }
  }
  
  // Fallback: if no display price found but we have some price in text
  if (!result.displayPrice) {
    // Try the whole normalized text, excluding unit price portion
    let searchText = normalized;
    if (result.unitPrice) {
      // Remove the unit price portion
      searchText = normalized.replace(new RegExp(result.unitPrice.replace(".", "\\."), "g"), "XXXX");
    }
    result.displayPrice = extractSinglePrice(searchText);
  }
  
  return result;
}

/**
 * Fast extraction - just get the main price quickly
 * Uses simple pattern matching without the heavier extractAllPrices logic
 */
function extractPrice(text: string): string | null {
  // Try direct pattern match first (fastest path)
  return extractSinglePrice(text);
}

export class TesseractPriceEngine implements ScannerEngine {
  private tesseract: TesseractModule | null = null;
  private worker: Awaited<ReturnType<TesseractModule["createWorker"]>> | null = null;
  private workerReady = false;
  private resultHandlers = new Set<(result: ScanResult) => void>();
  private running = false;
  private intervalId: number | null = null;

  private inFlight = false;

  private async ensureWorkerReady(): Promise<Awaited<ReturnType<TesseractModule["createWorker"]>>> {
    if (this.worker && this.workerReady) {
      return this.worker;
    }
    
    if (!this.tesseract) {
      this.tesseract = await import("tesseract.js");
    }
    
    // Create a persistent worker - MUCH faster than creating one per recognize()
    if (!this.worker) {
      console.log("[Tesseract] Creating worker...");
      this.worker = await this.tesseract.createWorker("eng", 1, {
        // Minimal logging for speed
        logger: () => {},
      });
      
      // Set parameters once - use PSM 6 for block of text (handles multiple price formats)
      await this.worker.setParameters({
        tessedit_char_whitelist: "0123456789$.,¢ ",
        tessedit_pageseg_mode: 6, // Uniform block of text - better for varied layouts
      } as Record<string, unknown>);
      
      this.workerReady = true;
      console.log("[Tesseract] Worker ready!");
    }
    
    return this.worker;
  }

  async start(options: ScannerStartOptions): Promise<void> {
    const { kind, videoElement } = options;
    if (kind !== "price") return;
    if (this.running) return;
    this.running = true;

    // Pre-warm the worker while setting up
    const workerPromise = this.ensureWorkerReady();

    // Create two canvases: one for capture, one for preprocessing
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Unable to get 2D context for OCR canvas");

    const scanFrame = async () => {
      if (!this.running) return;
      if (this.inFlight) return;

      if (videoElement.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;

      const vw = videoElement.videoWidth;
      const vh = videoElement.videoHeight;
      if (!vw || !vh) return;

      const dw = videoElement.clientWidth;
      const dh = videoElement.clientHeight;
      if (!dw || !dh) return;

      // ----- ROI for price tag capture -----
      // Capture a generous area to handle different tag formats:
      // - Standard shelf tags: main price + unit price vertically stacked
      // - Amazon/digital: large centered price
      // - Whole Foods handwritten: varied positions
      // We'll capture more and let price extraction logic pick the right one
      const roiDisplayW = Math.min(dw * 0.8, 350);  // Wider for full tag
      const roiDisplayH = 120; // Taller to capture main price line
      const roiDisplayX = (dw - roiDisplayW) / 2;
      const roiDisplayY = (dh - roiDisplayH) / 2;

      // ----- Map display ROI -> source video coords (because video is object-cover) -----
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
      if (srcX < 0) {
        srcW += srcX;
        srcX = 0;
      }
      if (srcY < 0) {
        srcH += srcY;
        srcY = 0;
      }
      if (srcX + srcW > vw) srcW = vw - srcX;
      if (srcY + srcH > vh) srcH = vh - srcY;

      if (srcW <= 0 || srcH <= 0) return;

      // NO upscaling - faster OCR, modern phones have enough resolution
      canvas.width = Math.max(1, Math.floor(srcW));
      canvas.height = Math.max(1, Math.floor(srcH));

      ctx.drawImage(
        videoElement,
        srcX,
        srcY,
        srcW,
        srcH,
        0,
        0,
        canvas.width,
        canvas.height,
      );
      
      // Apply preprocessing for better OCR
      preprocessForOCR(canvas, ctx);

      // Wait for worker if not ready yet
      const worker = await workerPromise;
      if (!this.running) return; // Check if stopped while waiting

      this.inFlight = true;
      const ocrStart = performance.now();
      try {
        // Use the persistent worker - much faster than tesseract.recognize()
        const result = await worker.recognize(canvas);
        const ocrTime = performance.now() - ocrStart;
        
        // Log OCR timing for debugging (only occasionally to not spam)
        if (Math.random() < 0.1) {
          console.log(`[Tesseract] OCR took ${ocrTime.toFixed(0)}ms`);
        }

        const text = (result.data.text ?? "").trim();
        
        // Skip if OCR returned empty text
        if (!text || text.length === 0) return;
        
        // Extract price - try simple extraction first for robustness
        const priceValue = extractPrice(text);

        if (priceValue) {
          // Also try to extract additional price data (unit price, promo)
          const priceData = extractAllPrices(text);
          
          const scanResult: ScanResult = {
            kind: "price",
            value: priceValue,
            raw: result,
            confidence: result.data.confidence,
            timestamp: Date.now(),
            priceData: priceData, // Include full price data if available
          };

          this.resultHandlers.forEach((handler) => handler(scanResult));
        }
      } catch (err) {
        console.error("Tesseract OCR error:", err);
      } finally {
        this.inFlight = false;
      }
    };

    // Scan at ~6 reads/second for fast response to hand movement
    this.intervalId = window.setInterval(scanFrame, 150);
  }

  stop(): void {
    this.running = false;

    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }

    this.inFlight = false;
    
    // Don't terminate worker - keep it warm for next scan session
    // Worker will be reused, making subsequent scans faster
  }

  onResult(handler: (result: ScanResult) => void): void {
    this.resultHandlers.add(handler);
  }

  offResult(handler: (result: ScanResult) => void): void {
    this.resultHandlers.delete(handler);
  }
}
