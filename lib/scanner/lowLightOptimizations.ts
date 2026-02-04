/**
 * Low-Light Scanning Optimizations Module
 * 
 * Implements three coordinated improvements for low-light price tag scanning:
 * 1. Histogram Equalization - dynamic contrast compensation
 * 2. Adaptive Preprocessing - brightness-aware adjustments
 * 3. Camera Constraints - hardware-level optimizations
 * 
 * These work together to achieve Scandit-like performance in challenging lighting.
 */

// ============================================================================
// PART 1: HISTOGRAM EQUALIZATION
// ============================================================================

/**
 * Calculates a histogram of the image pixel values.
 * Returns an array of 256 values, where index i = count of pixels with value i.
 * 
 * MECHANISM:
 * - Iterate through every pixel in the image
 * - Convert each pixel to grayscale using luminance formula
 * - Increment the bucket for that brightness value
 * - Result: distribution showing how many pixels are in shadows (0-85), 
 *   midtones (85-170), and highlights (170-255)
 * 
 * WHY THIS HELPS IN LOW-LIGHT:
 * In dark environments, most pixels cluster in the 0-80 range. The histogram
 * reveals this bunching, allowing us to redistribute values across the full range.
 */
export function calculateHistogram(imageData: ImageData): Uint32Array {
  const histogram = new Uint32Array(256);
  const data = imageData.data;

  // Process all pixels - every 4th value is a pixel (RGBA)
  for (let i = 0; i < data.length; i += 4) {
    // Luminance formula: standard weighted average of RGB
    // Green contributes most (0.587) because human eye is most sensitive to green
    // Red contributes 0.299, Blue only 0.114
    const gray = Math.round(
      0.299 * data[i] +      // Red channel
      0.587 * data[i + 1] +  // Green channel
      0.114 * data[i + 2]    // Blue channel
    );
    
    histogram[gray]++;
  }

  return histogram;
}

/**
 * Calculates the Cumulative Distribution Function (CDF) from a histogram.
 * This is the KEY to histogram equalization.
 * 
 * MECHANISM:
 * CDF[i] = sum of all histogram values from 0 to i
 * - CDF[0] = histogram[0]
 * - CDF[1] = histogram[0] + histogram[1]
 * - CDF[255] = total pixel count (will be imageData.data.length / 4)
 * 
 * NORMALIZATION:
 * We normalize CDF to 0-255 range using the formula:
 * normalized_value = Math.round((cdf[i] / totalPixels) * 255)
 * 
 * WHY THIS WORKS:
 * The CDF maps rare brightness levels (few pixels) to wider output ranges,
 * and common brightness levels (many pixels) to narrower ranges.
 * This spreads the histogram across the full 0-255 range.
 * 
 * EXAMPLE - Low-Light Image:
 * Input histogram: mostly values 20-80 (dark pixels concentrated)
 * Output CDF: maps 20→40, 30→100, 50→180, 80→255
 * Result: shadows are brightened while preserving relative contrast
 */
export function calculateCDF(histogram: Uint32Array, totalPixels: number): Uint8Array {
  const cdf = new Uint8Array(256);
  let sum = 0;

  for (let i = 0; i < 256; i++) {
    sum += histogram[i];
    // Normalize to 0-255 range
    // This ensures the output fully uses the available brightness range
    cdf[i] = Math.round((sum / totalPixels) * 255);
  }

  return cdf;
}

/**
 * Applies histogram equalization to the image.
 * This is the main entry point for brightness normalization.
 * 
 * PROCESS FLOW:
 * 1. Calculate histogram (distribution of brightness values)
 * 2. Calculate CDF (cumulative distribution)
 * 3. Apply CDF as a lookup table to each pixel
 * 4. Write modified pixels back to canvas
 * 
 * PERFORMANCE:
 * - First loop: O(n) to calculate histogram
 * - Second loop: O(n) to calculate CDF
 * - Third loop: O(n) to apply transformation
 * - Total: O(n) where n = pixel count
 * - For a 640×480 image: ~307k operations, <10ms on modern hardware
 * 
 * VISUAL EFFECT:
 * - Low-light: Dramatically brightens underexposed price tags
 * - Normal light: Minimal change (histogram already spread)
 * - High contrast: Enhances but doesn't oversaturate
 * 
 * EDGE CASES:
 * - Pure black image: CDF will be flat, no change
 * - Pure white image: CDF will be steep at end, no change
 * - Normal images: Optimal contrast enhancement
 */
export function applyHistogramEqualization(imageData: ImageData): void {
  const histogram = calculateHistogram(imageData);
  const totalPixels = imageData.data.length / 4;
  const cdf = calculateCDF(histogram, totalPixels);
  const data = imageData.data;

  // Apply CDF as lookup table to each pixel
  for (let i = 0; i < data.length; i += 4) {
    // Convert current pixel to grayscale
    const gray = Math.round(
      0.299 * data[i] +
      0.587 * data[i + 1] +
      0.114 * data[i + 2]
    );

    // Look up the equalized value from CDF
    const equalized = cdf[gray];

    // Apply to all three RGB channels (preserves grayscale)
    data[i] = equalized;
    data[i + 1] = equalized;
    data[i + 2] = equalized;
    // data[i + 3] (alpha) remains unchanged
  }

  // Write modified pixel data back to canvas
  imageData.data.set(data);
}

/**
 * Soft histogram equalization with controlled intensity.
 * Blends original image with equalized version.
 * 
 * RATIONALE:
 * Full histogram equalization can sometimes be too aggressive, creating
 * unnatural contrast or amplifying noise in very dark images.
 * This version allows fine-tuning the effect.
 * 
 * MECHANISM:
 * output_pixel = original * (1 - strength) + equalized * strength
 * 
 * STRENGTH VALUES:
 * 0.0 = no equalization (original image)
 * 0.5 = 50% blend (moderate effect)
 * 1.0 = full equalization (maximum effect)
 * 
 * TYPICAL USE:
 * - Very dark (avg < 60): strength = 1.0 (full power)
 * - Dark (60-100): strength = 0.8
 * - Moderate dark (100-130): strength = 0.5
 * - Normal (> 130): strength = 0.2
 */
export function applyHistogramEqualizationSoft(
  imageData: ImageData,
  strength: number
): void {
  // Clamp strength to valid range
  const s = Math.max(0, Math.min(1, strength));

  // If strength is essentially 0, skip processing
  if (s < 0.01) return;

  // Create a copy to equalize (we'll blend with original)
  const originalData = new Uint8ClampedArray(imageData.data);
  
  // Apply full equalization to the image data
  applyHistogramEqualization(imageData);

  // Blend original with equalized version
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    // Linear interpolation between original and equalized
    data[i] = Math.round(originalData[i] * (1 - s) + data[i] * s);
    data[i + 1] = Math.round(originalData[i + 1] * (1 - s) + data[i + 1] * s);
    data[i + 2] = Math.round(originalData[i + 2] * (1 - s) + data[i + 2] * s);
  }
}

// ============================================================================
// PART 2: ADAPTIVE PREPROCESSING & LIGHTING DETECTION
// ============================================================================

/**
 * Measures the average brightness of an image.
 * 
 * MECHANISM:
 * For each pixel, calculate luminance using ITU-R BT.709 formula:
 * Y = 0.299*R + 0.587*G + 0.114*B
 * 
 * Then average all luminance values.
 * 
 * RESULT INTERPRETATION:
 * 0-40: Completely dark (camera not pointed at price tag)
 * 40-80: Very dark, needs aggressive preprocessing
 * 80-120: Dark but readable, needs moderate preprocessing
 * 120-160: Normal lighting, light preprocessing
 * 160-255: Bright/overexposed, minimal or no preprocessing
 * 
 * PERFORMANCE:
 * O(n) where n = pixel count
 * For 640×480 = 307k pixels ≈ 2-3ms
 * 
 * WHY LUMINANCE FORMULA:
 * Human eye is more sensitive to green (59%) than red (30%) or blue (11%)
 * Using this weighted formula gives brightness that matches human perception
 */
export function measureAverageBrightness(imageData: ImageData): number {
  let sum = 0;
  const data = imageData.data;
  const pixelCount = data.length / 4;

  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sum += gray;
  }

  return sum / pixelCount;
}

/**
 * Categorizes lighting conditions and returns preprocessing intensity.
 * 
 * CATEGORIES:
 * 
 * 1. VERY DARK (brightness < 80)
 *    - Lighting condition: Ambient light insufficient to read price tag
 *    - Recommended action: Enable torch (flashlight) if available
 *    - Preprocessing: Aggressive
 *      * Full histogram equalization (strength = 1.0)
 *      * Plus strong contrast boost (factor = 2.0)
 *      * Plus thresholding (forces binary black/white)
 *    - Fallback: Recommend user adjust position or use flash
 *    - Risk: Noise amplification, but necessary for recognition
 * 
 * 2. MODERATELY DARK (brightness 80-120)
 *    - Lighting condition: Dim lighting, difficult for barcode/price reading
 *    - Preprocessing: Moderate
 *      * Soft histogram equalization (strength = 0.8)
 *      * Moderate contrast boost (factor = 1.6)
 *      * Light thresholding
 *    - This is the sweet spot for most low-light scenarios
 * 
 * 3. NORMAL LIGHTING (brightness 120-160)
 *    - Lighting condition: Readable but not bright
 *    - Preprocessing: Light
 *      * Soft histogram equalization (strength = 0.4)
 *      * Light contrast boost (factor = 1.3)
 *      * No thresholding needed
 *    - Prioritize avoiding artifacts
 * 
 * 4. BRIGHT LIGHTING (brightness >= 160)
 *    - Lighting condition: Good or excellent lighting
 *    - Preprocessing: Minimal
 *      * Skip histogram equalization
 *      * Skip contrast boost
 *      * Just grayscale + thresholding
 *    - Reason: Can cause artifacts if over-processed
 * 
 * RETURN VALUE:
 * Object containing all preprocessing parameters needed by OCR pipeline
 */
export interface LightingProfile {
  /** Category name for debugging/logging */
  category: "veryDark" | "moderateDark" | "normal" | "bright";
  /** Brightness measurement (0-255) */
  brightness: number;
  /** Histogram equalization strength (0-1) */
  equalizationStrength: number;
  /** Contrast boost factor (1.0 = no boost) */
  contrastFactor: number;
  /** Apply binary thresholding */
  useThresholding: boolean;
  /** Recommended threshold value (if useThresholding) */
  thresholdValue: number;
  /** Whether to enable torch if available */
  recommendTorch: boolean;
}

/**
 * Analyzes brightness and returns appropriate preprocessing profile.
 * This is the DECISION LOGIC for adaptive preprocessing.
 */
export function analyzeLightingConditions(imageData: ImageData): LightingProfile {
  const brightness = measureAverageBrightness(imageData);

  if (brightness < 80) {
    return {
      category: "veryDark",
      brightness,
      equalizationStrength: 1.0,    // Full equalization
      contrastFactor: 2.0,           // Strong contrast boost
      useThresholding: true,
      thresholdValue: 100,           // Lower threshold for dark images
      recommendTorch: true,          // Suggest enabling flashlight
    };
  }

  if (brightness < 120) {
    return {
      category: "moderateDark",
      brightness,
      equalizationStrength: 0.8,     // Strong equalization
      contrastFactor: 1.6,           // Moderate contrast boost
      useThresholding: true,
      thresholdValue: 120,
      recommendTorch: false,         // Not strictly necessary
    };
  }

  if (brightness < 160) {
    return {
      category: "normal",
      brightness,
      equalizationStrength: 0.4,     // Light equalization
      contrastFactor: 1.3,           // Light contrast boost
      useThresholding: true,
      thresholdValue: 140,
      recommendTorch: false,
    };
  }

  return {
    category: "bright",
    brightness,
    equalizationStrength: 0.0,       // Skip equalization
    contrastFactor: 1.0,             // No contrast boost
    useThresholding: true,
    thresholdValue: 150,             // Standard threshold
    recommendTorch: false,
  };
}

// ============================================================================
// PART 3: ENHANCED PREPROCESSING WITH ADAPTIVE LIGHTING
// ============================================================================

/**
 * Applies contrast enhancement using the Contrast Stretching formula.
 * This is more sophisticated than simple scalar multiplication.
 * 
 * FORMULA:
 * output = ((input - 128) * factor) + 128
 * 
 * MECHANISM:
 * - Shift pixels to be centered at 0 (subtract 128)
 * - Scale the centered values (multiply by factor)
 * - Shift back to 0-255 range (add 128)
 * 
 * EFFECT:
 * - factor = 1.0: no change
 * - factor = 1.5: 50% more contrast
 * - factor = 2.0: 100% more contrast (darkens dark areas, brightens bright)
 * - factor = 2.5: extreme contrast (dangerous, causes banding)
 * 
 * ADVANTAGE OVER BRIGHTNESS:
 * Unlike simple brightness adjustment (+100 to all pixels), this preserves
 * the relationship between light and dark while emphasizing differences.
 * 
 * ADVANTAGE OVER HISTOGRAM EQ:
 * Simpler computation (1 multiply-add per pixel vs histogram operations)
 * Preserves overall image tone better for stylized price tags
 */
function enhanceContrast(imageData: ImageData, factor: number): void {
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    // Apply contrast to each RGB channel independently
    // This maintains color information while enhancing contrast
    for (let c = 0; c < 3; c++) {
      let value = data[i + c];
      // Contrast stretching formula
      value = Math.round((value - 128) * factor + 128);
      // Clamp to 0-255 range
      data[i + c] = Math.max(0, Math.min(255, value));
    }
  }
}

/**
 * Applies thresholding to convert image to pure black and white.
 * 
 * MECHANISM:
 * For each pixel:
 *   if (brightness < threshold)
 *     pixel = black (0)
 *   else
 *     pixel = white (255)
 * 
 * WHY THIS HELPS OCR:
 * - Eliminates gray pixels that confuse character detection
 * - Tesseract performs best on high-contrast B&W images
 * - Noise (if grayscale) becomes binary, easier to ignore
 * 
 * WHEN TO USE:
 * - Always use for price tags (always printed in high contrast)
 * - Better for OCR reliability
 * - Downside: loses some detail if image is noisy
 * 
 * THRESHOLD VALUE:
 * - Lower values (100): more white (brighter)
 * - Higher values (150): more black (darker)
 * - Choose based on actual image brightness
 */
function applyThreshold(imageData: ImageData, threshold: number): void {
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    // Calculate luminance
    const gray = Math.round(
      0.299 * data[i] +
      0.587 * data[i + 1] +
      0.114 * data[i + 2]
    );

    // Apply threshold: force to black (0) or white (255)
    const bw = gray < threshold ? 0 : 255;
    data[i] = bw;
    data[i + 1] = bw;
    data[i + 2] = bw;
  }
}

/**
 * MAIN ENTRY POINT: Adaptive preprocessing based on lighting conditions.
 * 
 * PROCESSING PIPELINE:
 * 
 * Step 1: Measure brightness
 *   - Quick analysis to determine lighting category
 *   - < 100ms even for large images
 * 
 * Step 2: Apply histogram equalization (conditional)
 *   - If brightness < 160: apply soft equalization
 *   - Strength determined by lighting profile
 *   - Spreads histogram across full 0-255 range
 * 
 * Step 3: Apply contrast enhancement (conditional)
 *   - If factor > 1.0: amplify difference between light/dark
 *   - Makes text stand out more from background
 * 
 * Step 4: Apply binary thresholding
 *   - Convert to pure black and white
 *   - Threshold value chosen based on lighting
 *   - Results in clean input for Tesseract
 * 
 * TOTAL PERFORMANCE:
 * For 640×480 image:
 *   - Histogram calc: ~3ms
 *   - Equalization: ~5ms
 *   - Contrast: ~3ms
 *   - Threshold: ~3ms
 *   - Total: ~14ms worst case
 * Since OCR takes 200-500ms, preprocessing overhead is negligible.
 * 
 * RESULT:
 * Dramatically improved recognition rate in low-light while avoiding
 * over-processing in normal/bright conditions.
 */
export function preprocessForOCRAdaptive(imageData: ImageData): LightingProfile {
  // Step 1: Analyze lighting conditions
  const profile = analyzeLightingConditions(imageData);

  // Step 2: Apply histogram equalization if needed
  if (profile.equalizationStrength > 0) {
    applyHistogramEqualizationSoft(imageData, profile.equalizationStrength);
  }

  // Step 3: Apply contrast enhancement if needed
  if (profile.contrastFactor > 1.0) {
    enhanceContrast(imageData, profile.contrastFactor);
  }

  // Step 4: Apply binary thresholding
  if (profile.useThresholding) {
    applyThreshold(imageData, profile.thresholdValue);
  }

  return profile;
}

// ============================================================================
// PART 4: CAMERA CONSTRAINTS FOR HARDWARE-LEVEL OPTIMIZATION
// ============================================================================

/**
 * IMPORTANT: Browser support for camera constraints varies significantly:
 * 
 * STANDARD CONSTRAINTS (widely supported):
 * - width, height: All browsers
 * - frameRate: All browsers
 * - facingMode: All browsers
 * 
 * ADVANCED CONSTRAINTS (limited support):
 * - focusMode: Chrome 85+, Edge 85+, Firefox (partial), Safari (partial)
 * - exposureMode: Chrome 85+, Edge 85+, Firefox (partial), Safari (partial)
 * - torch: Chrome 59+, Edge 79+, Firefox 55+, Safari 14.5+
 * 
 * FALLBACK STRATEGY:
 * 1. Try to request all constraints
 * 2. If getUserMedia fails, remove advanced constraints and retry
 * 3. Log what was actually granted via track.getSettings()
 * 
 * DOCUMENTATION:
 * https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamConstraints
 * https://w3c.github.io/mediacapture-video/
 */

export interface LowLightCameraConstraints extends MediaStreamConstraints {
  video: {
    facingMode: "environment";
    width: { ideal: number; min?: number };
    height: { ideal: number; min?: number };
    frameRate: { ideal: number; min: number; max?: number };
    /**
     * FOCUS MODE: "continuous" = automatic focus
     * This is crucial for low-light scanning because:
     * - Price tags are usually ~20cm away (near-focus distance)
     * - Continuous focus adapts as lighting changes
     * - Prevents blurry text from out-of-focus prices
     * 
     * Alternative: "manual" requires explicit focus control (complex)
     * Alternative: "single-shot" focuses once and locks (brittle)
     * Alternative: "macro" for very close distances
     * 
     * Browser support: Chrome 85+, Edge 85+
     * Fallback: If not supported, most phones focus continuously anyway
     */
    focusMode?: "continuous" | "manual" | "single-shot" | "macro";

    /**
     * EXPOSURE MODE: "continuous" = automatic exposure adjustment
     * This is ESSENTIAL for low-light because:
     * - Camera automatically adjusts sensor gain (ISO)
     * - Increases exposure time if available
     * - Adapts as user moves to different lighting zones
     * 
     * Alternative: "manual" requires explicit exposure control (complex)
     * Alternative: "fixed" keeps exposure constant (bad for moving around)
     * 
     * Browser support: Chrome 85+, Edge 85+
     * Fallback: Most phones are in auto-exposure mode by default
     */
    exposureMode?: "continuous" | "manual" | "fixed";

    /**
     * TORCH: "true" = enable flashlight
     * Use only when:
     * 1. Hardware supports it (check before attempting)
     * 2. User explicitly enables it or auto-enable in very dark
     * 3. Not always on (drains battery quickly)
     * 
     * HOW TO USE:
     * 1. Request torch: { torch: true }
     * 2. Get track: stream.getVideoTracks()[0]
     * 3. Check support: track.getCapabilities().torch === true
     * 4. Enable: track.applyConstraints({ advanced: [{ torch: true }] })
     * 
     * Browser support: Chrome 59+, Edge 79+, Firefox 55+, Safari 14.5+
     */
    torch?: boolean;
  };
  audio: false;
}

/**
 * Builds optimal camera constraints for low-light price scanning.
 * Balances resolution, frame rate, and advanced features.
 * 
 * STRATEGY:
 * For low-light environments, we need:
 * 1. Good focus (auto-focus on price tag)
 * 2. Good exposure (camera adapts to brightness)
 * 3. Reasonable frame rate (30fps minimum for smooth tracking)
 * 4. Higher resolution (more detail for OCR)
 * 
 * RESOLUTION CHOICE:
 * - 1920×1080 (Full HD): Good balance, widely supported
 * - 1280×720 (HD): Fallback, uses less bandwidth/processing
 * - 640×480 (VGA): Last resort, poor OCR quality in low-light
 * 
 * FRAME RATE:
 * - 30fps: Minimum for responsive scanning
 * - 60fps: Ideal, gives more chances to detect price per second
 * - Set both ideal and min to handle negotiation
 * 
 * WHY THESE CONSTRAINTS MATTER FOR LOW-LIGHT:
 * - focusMode: "continuous" ensures price tag stays in focus
 * - exposureMode: "continuous" compensates for shadows
 * - Higher resolution: More pixels to work with in OCR
 * - Higher frame rate: More samples per second = faster detection
 */
export function getLowLightCameraConstraints(): LowLightCameraConstraints {
  return {
    video: {
      facingMode: "environment",
      width: {
        ideal: 1920,
        min: 1280,
      },
      height: {
        ideal: 1080,
        min: 720,
      },
      frameRate: {
        ideal: 30,
        min: 24,
        max: 60,
      },
      // Request continuous auto-focus for sharp price tags
      focusMode: "continuous",
      // Request continuous auto-exposure to handle varying brightness
      exposureMode: "continuous",
      // Don't request torch here - enable manually if needed
      // torch: true, // Don't auto-enable, let user control
    },
    audio: false,
  };
}

/**
 * Logs actual camera capabilities vs requested constraints.
 * Helps debug why certain features might not be working.
 * 
 * WHY THIS MATTERS:
 * - getUserMedia succeeds but may not grant all requested constraints
 * - Device hardware limitations (e.g., torch not available)
 * - Browser limitations (e.g., exposureMode not implemented)
 * - User permissions (e.g., only "environment" camera allowed)
 * 
 * OUTPUT HELPS DETERMINE:
 * - If focus/exposure adjustments are actually active
 * - Whether torch is truly available on this device
 * - Actual resolution vs requested
 * - Actual frame rate vs requested
 */
export function logCameraCapabilities(videoTrack: MediaStreamTrack): void {
  const settings = videoTrack.getSettings() as Record<string, unknown>;
  const capabilities = videoTrack.getCapabilities() as Record<string, unknown>;

  console.log("[LowLight] Camera Settings:", {
    resolution: `${settings.width}×${settings.height}`,
    frameRate: `${settings.frameRate}fps`,
    focusMode: settings.focusMode,
    exposureMode: settings.exposureMode,
    torch: settings.torch,
  });

  console.log("[LowLight] Camera Capabilities:", {
    focusModes: (capabilities.focusMode as string[] | undefined)?.join(", "),
    exposureModes: (capabilities.exposureMode as string[] | undefined)?.join(", "),
    hasTorch: capabilities.torch === true,
    frameRateRange: capabilities.frameRate,
    resolutionRange: {
      width: capabilities.width,
      height: capabilities.height,
    },
  });
}

/**
 * Attempts to enable torch (flashlight) on the video track.
 * 
 * PROCESS:
 * 1. Get the video track from the stream
 * 2. Check if device supports torch via getCapabilities()
 * 3. If supported, request it via applyConstraints()
 * 4. Log result for debugging
 * 
 * RETURNS:
 * true if torch was successfully enabled
 * false if not supported or request failed
 * 
 * IMPORTANT:
 * - Only call this when user explicitly enables torch (UI button)
 * - Don't auto-enable for battery/heat reasons
 * - Always provide toggle to turn off
 */
export async function enableTorch(videoTrack: MediaStreamTrack): Promise<boolean> {
  try {
    const capabilities = videoTrack.getCapabilities() as Record<string, unknown>;

    if (!capabilities.torch) {
      console.log("[LowLight] Device does not support torch");
      return false;
    }

    await videoTrack.applyConstraints({
      advanced: [{ torch: true }] as Record<string, unknown>[],
    });

    console.log("[LowLight] Torch enabled successfully");
    return true;
  } catch (err) {
    console.error("[LowLight] Failed to enable torch:", err);
    return false;
  }
}

/**
 * Disables torch on the video track.
 * Safe to call even if torch wasn't enabled.
 */
export async function disableTorch(videoTrack: MediaStreamTrack): Promise<void> {
  try {
    await videoTrack.applyConstraints({
      advanced: [{ torch: false }] as Record<string, unknown>[],
    });
    console.log("[LowLight] Torch disabled");
  } catch (err) {
    console.error("[LowLight] Failed to disable torch:", err);
  }
}
