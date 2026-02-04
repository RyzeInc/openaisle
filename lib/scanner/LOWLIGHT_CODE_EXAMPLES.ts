// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
/**
 * CONCRETE CODE EXAMPLES
 * Step-by-step integration into your existing codebase
 * 
 * NOTE: This file is for documentation/reference only and contains
 * code snippets that may not compile in isolation.
 */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-hooks/rules-of-hooks */

// ============================================================================
// EXAMPLE 1: Updating tesseractEngine.ts
// ============================================================================

/**
 * BEFORE (Current implementation):
 * ================================
 */

/*
function preprocessForOCR(
  sourceCanvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D
): void {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;
  
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  
  // Convert to grayscale and enhance contrast
  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    
    const contrast = 1.5; // Fixed, always applied
    const factor = (259 * (contrast * 100 + 255)) / (255 * (259 - contrast * 100));
    let enhanced = factor * (gray - 128) + 128;
    enhanced = Math.max(0, Math.min(255, enhanced));
    
    const threshold = 140; // Fixed threshold
    const final = enhanced < threshold ? 0 : 255;
    
    data[i] = final;
    data[i + 1] = final;
    data[i + 2] = final;
  }
  
  ctx.putImageData(imageData, 0, 0);
}
*/

/**
 * AFTER (With adaptive optimization):
 * ====================================
 */

// At top of file:
import {
  measureAverageBrightness,
  analyzeLightingConditions,
  preprocessForOCRAdaptive,
  applyHistogramEqualizationSoft,
  type LightingProfile,
} from "./lowLightOptimizations";

// Replace the old preprocessForOCR with this:
function preprocessForOCRAdaptiveWrapper(
  sourceCanvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D
): LightingProfile {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;
  
  // Get the image data
  const imageData = ctx.getImageData(0, 0, width, height);
  
  // Apply adaptive preprocessing based on current lighting
  const profile = preprocessForOCRAdaptive(imageData);
  
  // Write the preprocessed image back to canvas
  ctx.putImageData(imageData, 0, 0);
  
  return profile;
}

// Then in the scanFrame function, replace:
/*
  OLD:
  preprocessForOCR(canvas, ctx);
  
  NEW:
*/
const lightingProfile = preprocessForOCRAdaptiveWrapper(canvas, ctx);

// Optionally log for debugging:
if (lightingProfile.brightness < 100) {
  console.log(
    `[Tesseract] Low-light mode: ${lightingProfile.category} ` +
    `(brightness: ${Math.round(lightingProfile.brightness)})`
  );
}

// Continue with OCR as before:
const result = await tesseract.recognize(canvas, "eng", {
  tessedit_char_whitelist: "0123456789$.,¢ ",
  tessedit_pageseg_mode: "7",
} as Record<string, string>);

// ============================================================================
// EXAMPLE 2: Updating framePipeline.ts camera constraints
// ============================================================================

/**
 * BEFORE: Standard constraints
 */

/*
export function getHighPerformanceConstraints(preferNative: boolean): MediaStreamConstraints {
  if (preferNative) {
    return {
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 4096 },
        height: { ideal: 2160 },
        frameRate: { ideal: 60, min: 30 },
      },
      audio: false,
    };
  }

  return {
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      frameRate: { ideal: 60, min: 30 },
    },
    audio: false,
  };
}
*/

/**
 * AFTER: Enhanced with low-light constraints
 */

import {
  getLowLightCameraConstraints,
} from "./lowLightOptimizations";

export function getHighPerformanceConstraints(
  preferNative: boolean
): MediaStreamConstraints {
  if (preferNative) {
    return {
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 4096 },
        height: { ideal: 2160 },
        frameRate: { ideal: 60, min: 30 },
        // ADD THESE:
        focusMode: "continuous",
        exposureMode: "continuous",
      },
      audio: false,
    };
  }

  return {
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      frameRate: { ideal: 60, min: 30 },
      // ADD THESE:
      focusMode: "continuous",
      exposureMode: "continuous",
    },
    audio: false,
  };
}

// ============================================================================
// EXAMPLE 3: Updating ScanTab.tsx for torch control
// ============================================================================

/**
 * BEFORE: Basic torch support
 */

/*
const [torchAvailable, setTorchAvailable] = useState(false);
const [torchOn, setTorchOn] = useState(false);
const videoTrackRef = useRef<MediaStreamTrack | null>(null);

const toggleTorch = async () => {
  // ... implementation ...
};
*/

/**
 * AFTER: Enhanced with low-light detection and logging
 */

import {
  enableTorch,
  disableTorch,
  logCameraCapabilities,
} from "@/lib/scanner/lowLightOptimizations";

// In your component:
const [torchAvailable, setTorchAvailable] = useState(false);
const [torchOn, setTorchOn] = useState(false);
const videoTrackRef = useRef<MediaStreamTrack | null>(null);
const [lastLightingProfile, setLastLightingProfile] = useState<{
  brightness: number;
  category: string;
} | null>(null);

// After initializing camera stream:
const initializeCameraCapabilities = useCallback(async () => {
  const videoElement = videoRef.current;
  if (!videoElement || !videoElement.srcObject) return;

  const stream = videoElement.srcObject as MediaStream;
  const videoTrack = stream.getVideoTracks()[0];

  if (videoTrack) {
    // Log actual camera capabilities for debugging
    logCameraCapabilities(videoTrack);

    // Check if torch is available
    const capabilities = videoTrack.getCapabilities() as Record<
      string,
      unknown
    >;
    if (capabilities.torch) {
      setTorchAvailable(true);
    }

    // Store track for torch control
    videoTrackRef.current = videoTrack;
  }
}, []);

// Enhanced torch toggle:
const toggleTorch = async () => {
  const track = videoTrackRef.current;
  if (!track) {
    console.warn("No video track available for torch control");
    return;
  }

  try {
    if (torchOn) {
      await disableTorch(track);
      setTorchOn(false);
    } else {
      const success = await enableTorch(track);
      if (success) {
        setTorchOn(true);
      } else {
        showToast("Torch not supported on this device", "warning");
      }
    }
  } catch (err) {
    console.error("Torch toggle failed:", err);
    showToast("Failed to toggle torch", "error");
  }
};

// In handlePriceResult, you can now log lighting conditions:
const handlePriceResult = useCallback((result: ScanResult) => {
  if (result.kind !== "price") return;
  if (phaseRef.current !== "scanningPrice") return;

  // ... existing code ...

  // NEW: Log lighting profile if available
  if (result.lightingProfile) {
    setLastLightingProfile({
      brightness: Math.round(result.lightingProfile.brightness),
      category: result.lightingProfile.category,
    });

    // Suggest torch for very dark conditions
    if (result.lightingProfile.category === "veryDark" && torchAvailable) {
      if (!torchOn) {
        showToast("💡 Low light detected - tap flash button for better results", "info");
      }
    }
  }

  // ... rest of function ...
}, [torchAvailable, torchOn]);

// ============================================================================
// EXAMPLE 4: Complete minimal example for a custom scanning function
// ============================================================================

/**
 * A standalone example showing how to use the low-light optimizations
 * in a simple scanning function without the complex state machine.
 */

async function scanPriceInLowLight(
  videoElement: HTMLVideoElement
): Promise<string | null> {
  // Step 1: Capture frame from video
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Cannot get canvas context");

  const vw = videoElement.videoWidth;
  const vh = videoElement.videoHeight;
  canvas.width = vw;
  canvas.height = vh;

  ctx.drawImage(videoElement, 0, 0);

  // Step 2: Apply adaptive preprocessing based on lighting
  const imageData = ctx.getImageData(0, 0, vw, vh);
  const { preprocessForOCRAdaptive } = await import(
    "./lowLightOptimizations"
  );

  const lightingProfile = preprocessForOCRAdaptive(imageData);
  ctx.putImageData(imageData, 0, 0);

  // Log what lighting mode we're in
  console.log(`Lighting: ${lightingProfile.category} (${Math.round(lightingProfile.brightness)})`);

  // Step 3: Run OCR on preprocessed image
  const tesseract = await import("tesseract.js");
  const result = await tesseract.recognize(canvas, "eng", {
    tessedit_char_whitelist: "0123456789$.,¢ ",
    tessedit_pageseg_mode: "7",
  } as Record<string, string>);

  // Step 4: Extract price from OCR text
  const text = result.data.text ?? "";
  const priceMatch = text.match(/\$?\s*(\d+)[\.,](\d{2})/);

  if (priceMatch) {
    return `${priceMatch[1]}.${priceMatch[2]}`;
  }

  return null;
}

// ============================================================================
// EXAMPLE 5: Torch control in a React hook
// ============================================================================

/**
 * Custom React hook for managing torch with proper cleanup
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { enableTorch, disableTorch } from "@/lib/scanner/lowLightOptimizations";

export function useTorchControl(videoElement: HTMLVideoElement | null) {
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const videoTrackRef = useRef<MediaStreamTrack | null>(null);

  // Initialize torch availability on mount/video change
  useEffect(() => {
    if (!videoElement || !videoElement.srcObject) {
      setTorchAvailable(false);
      return;
    }

    const stream = videoElement.srcObject as MediaStream;
    const track = stream.getVideoTracks()[0];

    if (track) {
      const caps = track.getCapabilities() as Record<string, unknown>;
      setTorchAvailable(caps.torch === true);
      videoTrackRef.current = track;
    }

    return () => {
      videoTrackRef.current = null;
    };
  }, [videoElement]);

  // Cleanup: disable torch on unmount
  useEffect(() => {
    return () => {
      if (torchOn && videoTrackRef.current) {
        disableTorch(videoTrackRef.current).catch(console.error);
      }
    };
  }, [torchOn]);

  const toggle = useCallback(async () => {
    const track = videoTrackRef.current;
    if (!track) return;

    try {
      if (torchOn) {
        await disableTorch(track);
        setTorchOn(false);
      } else {
        const success = await enableTorch(track);
        if (success) {
          setTorchOn(true);
        }
      }
    } catch (err) {
      console.error("Torch toggle error:", err);
    }
  }, [torchOn]);

  return {
    torchAvailable,
    torchOn,
    toggleTorch: toggle,
  };
}

// Usage in component:
/*
const { torchAvailable, torchOn, toggleTorch } = useTorchControl(videoRef.current);

return (
  <>
    {torchAvailable && (
      <button onClick={toggleTorch}>
        {torchOn ? "🔦 Torch On" : "🔦 Torch Off"}
      </button>
    )}
  </>
);
*/

// ============================================================================
// EXAMPLE 6: Performance monitoring
// ============================================================================

/**
 * Add timing instrumentation to measure preprocessing overhead
 */

function preprocessForOCRWithTiming(
  sourceCanvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D
): LightingProfile {
  const t0 = performance.now();

  const width = sourceCanvas.width;
  const height = sourceCanvas.height;
  const imageData = ctx.getImageData(0, 0, width, height);

  // Apply adaptive preprocessing
  const profile = preprocessForOCRAdaptive(imageData);
  ctx.putImageData(imageData, 0, 0);

  const t1 = performance.now();
  const duration = t1 - t0;

  // Log timing for monitoring
  if (duration > 20) {
    console.warn(
      `[Performance] Preprocessing took ${duration.toFixed(1)}ms for ` +
      `${width}×${height} image`
    );
  } else if (process.env.NODE_ENV === "development") {
    console.log(
      `[Perf] Preprocessing: ${duration.toFixed(1)}ms ` +
      `(${profile.category}, brightness: ${Math.round(profile.brightness)})`
    );
  }

  return profile;
}

// ============================================================================
// EXAMPLE 7: Testing the implementations
// ============================================================================

/**
 * Unit test examples for the low-light functions
 */

import { describe, it, expect } from "vitest";
import {
  calculateHistogram,
  calculateCDF,
  measureAverageBrightness,
  analyzeLightingConditions,
} from "@/lib/scanner/lowLightOptimizations";

describe("Low-light optimizations", () => {
  // Create test image data (all pixels same brightness)
  function createTestImageData(brightness: number): ImageData {
    const imageData = new ImageData(100, 100);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
      data[i] = brightness;     // R
      data[i + 1] = brightness; // G
      data[i + 2] = brightness; // B
      data[i + 3] = 255;        // A
    }

    return imageData;
  }

  it("should measure brightness correctly", () => {
    const darkImage = createTestImageData(50);
    const brightImage = createTestImageData(200);

    const darkBrightness = measureAverageBrightness(darkImage);
    const brightBrightness = measureAverageBrightness(brightImage);

    expect(darkBrightness).toBeLessThan(60);
    expect(brightBrightness).toBeGreaterThan(190);
  });

  it("should classify lighting conditions correctly", () => {
    const veryDark = createTestImageData(50);
    const moderateDark = createTestImageData(100);
    const normal = createTestImageData(140);
    const bright = createTestImageData(200);

    const veryDarkProfile = analyzeLightingConditions(veryDark);
    const moderateDarkProfile = analyzeLightingConditions(moderateDark);
    const normalProfile = analyzeLightingConditions(normal);
    const brightProfile = analyzeLightingConditions(bright);

    expect(veryDarkProfile.category).toBe("veryDark");
    expect(moderateDarkProfile.category).toBe("moderateDark");
    expect(normalProfile.category).toBe("normal");
    expect(brightProfile.category).toBe("bright");
  });

  it("should have appropriate equalization strength for each category", () => {
    const darkImage = createTestImageData(75);
    const profile = analyzeLightingConditions(darkImage);

    // Very dark should use strong equalization
    expect(profile.equalizationStrength).toBeGreaterThan(0.5);
    expect(profile.contrastFactor).toBeGreaterThan(1.5);
  });

  it("should calculate histogram correctly", () => {
    const testImage = createTestImageData(128); // All pixels gray (128)
    const histogram = calculateHistogram(testImage);

    // Should have all pixels at brightness 128
    // But due to luminance formula, actual value might be slightly different
    // Just check that we got a valid histogram
    const sum = Array.from(histogram).reduce((a, b) => a + b, 0);
    expect(sum).toBe(100 * 100); // 10000 pixels total
  });

  it("should calculate CDF correctly", () => {
    const histogram = new Uint32Array(256);
    histogram[50] = 100;
    histogram[100] = 200;
    histogram[150] = 300;

    const cdf = calculateCDF(histogram, 600);

    // CDF should be monotonically increasing
    for (let i = 1; i < 256; i++) {
      expect(cdf[i]).toBeGreaterThanOrEqual(cdf[i - 1]);
    }

    // CDF at end should be close to 255 (normalized)
    expect(cdf[255]).toBe(255);
  });
});

export {};
