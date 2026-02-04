/**
 * EXACT CODE CHANGES NEEDED
 * 
 * This file shows EXACTLY what to change in your existing files.
 * Copy-paste ready, with line numbers and context.
 */

// ============================================================================
// FILE 1: lib/scanner/tesseractEngine.ts
// ============================================================================

/**
 * CHANGE 1: Add import at the top
 * 
 * Location: Line 1-5 (after existing imports)
 * 
 * ADD THIS:
 */

import {
  preprocessForOCRAdaptive,
  type LightingProfile,
} from "./lowLightOptimizations";

/**
 * CHANGE 2: Replace preprocessForOCR function
 * 
 * Location: Lines 9-44 (the entire function)
 * 
 * DELETE this:
 */

/*
function preprocessForOCR(
  sourceCanvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D
): void {
  // ... entire function ...
}
*/

/**
 * REPLACE WITH THIS:
 */

function preprocessForOCRAdaptiveWrapper(
  sourceCanvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D
): LightingProfile {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;

  // Get image data
  const imageData = ctx.getImageData(0, 0, width, height);

  // Apply adaptive preprocessing based on lighting conditions
  const profile = preprocessForOCRAdaptive(imageData);

  // Write modified image back to canvas
  ctx.putImageData(imageData, 0, 0);

  return profile;
}

/**
 * CHANGE 3: Update scanFrame function
 * 
 * Location: In the scanFrame() function, find where preprocessForOCR is called
 *           (around line 186-210)
 * 
 * DELETE this line:
 *   preprocessForOCR(canvas, ctx);
 * 
 * REPLACE WITH THIS:
 */

const lightingProfile = preprocessForOCRAdaptiveWrapper(canvas, ctx);

// Optionally log for debugging
if (lightingProfile.brightness < 100) {
  console.log(
    `[Tesseract] Low-light mode: ${lightingProfile.category}` +
    ` (brightness: ${Math.round(lightingProfile.brightness)})`
  );
}

/**
 * CHANGE 4: Store lighting profile in result (optional)
 * 
 * Location: In scanFrame() where you create ScanResult
 *           (around line 215-225)
 * 
 * CURRENT:
 */

/*
const scanResult: ScanResult = {
  kind: "price",
  value: priceValue,
  raw: result,
  confidence: result.data.confidence,
  timestamp: Date.now(),
};
*/

/**
 * OPTIONAL: Add this field to include lighting profile
 */

const scanResult: ScanResult = {
  kind: "price",
  value: priceValue,
  raw: result,
  confidence: result.data.confidence,
  timestamp: Date.now(),
  lightingProfile: lightingProfile, // ADD THIS LINE
};

// ============================================================================
// FILE 2: lib/scanner/framePipeline.ts
// ============================================================================

/**
 * CHANGE 1: Update getHighPerformanceConstraints function
 * 
 * Location: Lines 586-621 in the function getHighPerformanceConstraints
 * 
 * CURRENT (for preferNative = true):
 */

/*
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
*/

/**
 * REPLACE WITH THIS:
 */

if (preferNative) {
  return {
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 4096 },
      height: { ideal: 2160 },
      frameRate: { ideal: 60, min: 30 },
      // ADD THESE TWO LINES:
      focusMode: "continuous",
      exposureMode: "continuous",
    },
    audio: false,
  };
}

/**
 * CHANGE 2: Update standard constraints
 * 
 * Location: Lines 622-634 in the function getHighPerformanceConstraints
 * 
 * CURRENT (for preferNative = false):
 */

/*
return {
  video: {
    facingMode: { ideal: "environment" },
    width: { ideal: 1920 },
    height: { ideal: 1080 },
    frameRate: { ideal: 60, min: 30 },
  },
  audio: false,
};
*/

/**
 * REPLACE WITH THIS:
 */

return {
  video: {
    facingMode: { ideal: "environment" },
    width: { ideal: 1920 },
    height: { ideal: 1080 },
    frameRate: { ideal: 60, min: 30 },
    // ADD THESE TWO LINES:
    focusMode: "continuous",
    exposureMode: "continuous",
  },
  audio: false,
};

// ============================================================================
// FILE 3: lib/scanner/types.ts (OPTIONAL)
// ============================================================================

/**
 * If you want to return lighting profile in results, update ScanResult
 * 
 * Location: Lines 58-68 in interface ScanResult
 * 
 * CURRENT:
 */

/*
export interface ScanResult {
  kind: ScanKind;
  value: string;
  raw?: unknown;
  confidence?: number;
  timestamp: number;
}
*/

/**
 * REPLACE WITH THIS:
 */

export interface ScanResult {
  kind: ScanKind;
  value: string;
  raw?: unknown;
  confidence?: number;
  timestamp: number;
  // ADD THIS LINE (optional):
  lightingProfile?: LightingProfile;
}

/**
 * Also add the import for LightingProfile at the top:
 */

import type { LightingProfile } from "./lowLightOptimizations";

// ============================================================================
// FILE 4: app/scan/ScanTab.tsx (OPTIONAL but recommended)
// ============================================================================

/**
 * CHANGE 1: Add imports at the top
 * 
 * Location: Lines 1-50 (with other imports)
 * 
 * ADD THIS:
 */

import {
  enableTorch,
  disableTorch,
  logCameraCapabilities,
} from "@/lib/scanner/lowLightOptimizations";

/**
 * CHANGE 2: Initialize camera capabilities (in useEffect)
 * 
 * Location: Find where you initialize the camera stream
 *           (in the ensureBarcodeScannerRunning function or useEffect)
 * 
 * AFTER: Getting the video stream successfully
 * ADD THIS:
 */

const videoElement = document.querySelector("video");
if (videoElement && videoElement.srcObject) {
  const stream = videoElement.srcObject as MediaStream;
  const videoTrack = stream.getVideoTracks()[0];

  if (videoTrack) {
    // Log camera capabilities for debugging
    logCameraCapabilities(videoTrack);

    // Store track for torch control
    videoTrackRef.current = videoTrack;

    // Check if torch is available
    const caps = videoTrack.getCapabilities() as Record<string, unknown>;
    if (caps.torch) {
      setTorchAvailable(true);
    }
  }
}

/**
 * CHANGE 3: Update toggleTorch function (if you have one)
 * 
 * CURRENT (simple version):
 */

/*
const toggleTorch = async () => {
  // old implementation
};
*/

/**
 * REPLACE WITH THIS:
 */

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
        console.log("Torch not supported on this device");
        setTorchAvailable(false);
      }
    }
  } catch (err) {
    console.error("Torch toggle failed:", err);
    setTorchAvailable(false);
  }
};

/**
 * CHANGE 4: Add low-light feedback (optional, in handlePriceResult)
 * 
 * Location: In the handlePriceResult callback
 * 
 * ADD THIS:
 */

// Show lighting feedback if available
if (result.lightingProfile) {
  if (result.lightingProfile.category === "veryDark") {
    if (torchAvailable && !torchOn) {
      showToast(
        "💡 Low light detected - tap flash button for better results",
        "info"
      );
    }
  }
}

// ============================================================================
// MINIMAL CHANGE SUMMARY (if you want to do JUST the essentials)
// ============================================================================

/**
 * If you want 70% of the benefit with minimum changes:
 * 
 * 1. Copy lowLightOptimizations.ts to lib/scanner/
 * 
 * 2. In tesseractEngine.ts, add at top:
 *    import { preprocessForOCRAdaptive } from "./lowLightOptimizations";
 * 
 * 3. In tesseractEngine.ts, replace:
 *    preprocessForOCR(canvas, ctx);
 *    WITH:
 *    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
 *    preprocessForOCRAdaptive(imageData);
 *    ctx.putImageData(imageData, 0, 0);
 * 
 * 4. In framePipeline.ts, add to both video constraint objects:
 *    focusMode: "continuous",
 *    exposureMode: "continuous",
 * 
 * That's it! 3 simple changes, ~5 minutes, huge improvement.
 */

// ============================================================================
// VERIFICATION CHECKLIST (After making changes)
// ============================================================================

/**
 * 1. Check compilation
 *    npm run build
 *    Should complete without errors
 * 
 * 2. Check no TypeScript errors
 *    npm run lint
 *    Should pass (or only show pre-existing errors)
 * 
 * 3. Test in browser - low light
 *    Open app in dim room
 *    Price recognition should improve
 *    No crashes or warnings
 * 
 * 4. Test in browser - bright light
 *    Open app in bright light
 *    Should work same as before
 *    No visual artifacts
 * 
 * 5. Check console (optional)
 *    Open DevTools
 *    Should see "[LowLight]" log messages
 *    Should see "[Tesseract]" low-light detection
 * 
 * 6. Check camera capabilities (optional)
 *    In console, should see logCameraCapabilities output
 *    Shows what focus/exposure/torch are supported
 * 
 * 7. Test torch (if device has it)
 *    Look for torch/flash button
 *    Toggle should enable/disable LED light
 * 
 * If any step fails, check:
 * - Did you import correctly?
 * - Did you replace the right function?
 * - Do filenames match exactly (case-sensitive)?
 * - Is the syntax correct (check for typos)?
 */

export {};
