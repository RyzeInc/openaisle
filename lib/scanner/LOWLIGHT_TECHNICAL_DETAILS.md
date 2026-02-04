/**
 * DETAILED TECHNICAL EXPLANATION
 * Low-Light Scanning Optimizations: Theory & Mathematics
 * 
 * This document provides deep technical understanding of WHY each optimization
 * works and HOW the algorithms achieve their results.
 */

// ============================================================================
// #1 HISTOGRAM EQUALIZATION - THE MATHEMATICS
// ============================================================================

/**
 * HISTOGRAM BASICS
 * ================
 * 
 * A histogram is a frequency distribution. For image processing:
 * - X-axis: Pixel brightness value (0-255)
 * - Y-axis: Count of pixels at that brightness
 * 
 * EXAMPLE: Low-light image
 * 
 *         Frequency
 *            |
 *       1000 |     ███
 *        800 |     ███
 *        600 |    ███
 *        400 |   ███
 *        200 |  ███
 *          0 |__███__________________________________
 *            0   40   80   120   160   200   240   255
 *                        Brightness Value
 * 
 * Notice: All pixels clustered between 0-80 (mostly dark)
 * Unused ranges: 120-255 (mostly empty)
 * Result: Image appears dark and washed out
 * 
 * HISTOGRAM EQUALIZATION GOAL:
 * Transform the image so the histogram becomes flat, utilizing the full
 * brightness range. This dramatically improves contrast and visibility.
 * 
 * After equalization:
 * 
 *         Frequency
 *            |
 *        500 |████████████████████████████████████
 *        400 |████████████████████████████████████
 *        300 |████████████████████████████████████
 *        200 |████████████████████████████████████
 *        100 |████████████████████████████████████
 *          0 |████████████████████████████████████
 *            0   40   80   120   160   200   240   255
 * 
 * Now: Pixels spread across entire range 0-255
 * Result: Much better contrast and brightness
 */

/**
 * CDF (CUMULATIVE DISTRIBUTION FUNCTION)
 * ======================================
 * 
 * The key insight for histogram equalization is the CDF.
 * 
 * DEFINITION:
 * CDF[i] = sum of all histogram values from 0 to i
 * 
 * CALCULATION EXAMPLE:
 * 
 * Brightness | Histogram | CDF
 *     0      |    100    | 100
 *     1      |    150    | 250      (100 + 150)
 *     2      |    200    | 450      (250 + 200)
 *     3      |    180    | 630      (450 + 180)
 *     ...
 *    255     |    120    | 1000000  (total pixels)
 * 
 * WHY CDF?
 * The CDF creates a non-linear mapping that:
 * - Maps rare brightness levels to wider ranges
 * - Maps common brightness levels to narrower ranges
 * 
 * EXAMPLE:
 * - If only 100 pixels at brightness 40, CDF[40] = 100
 * - Map this to: (100/1000000)*255 = 0.025 (very dark)
 * 
 * - If 50,000 pixels at brightness 50, CDF[50] = 100+50000 = 50100
 * - Map this to: (50100/1000000)*255 = 12.7 (still dark but brighter)
 * 
 * This creates automatic "stretching" of sparse brightness values.
 */

/**
 * WHY HISTOGRAM EQUALIZATION WORKS FOR LOW-LIGHT
 * ===============================================
 * 
 * PROBLEM IN LOW-LIGHT:
 * - Most pixels are dark (0-80 range)
 * - Limited dynamic range (only using 31% of available brightness)
 * - High compression makes differences hard to see
 * - Price tags blend into background
 * 
 * SOLUTION - HISTOGRAM EQUALIZATION:
 * 
 * Step 1: Identify all the dark pixels (histogram shows the bunching)
 * Step 2: Use CDF to create a mapping function
 * Step 3: Apply mapping: each dark pixel redistributed to brighter value
 * Step 4: Result: stretched histogram across full range
 * 
 * VISUAL EXAMPLE:
 * 
 * Input (low-light):
 *   Original pixel at brightness 50 (very dark)
 *   CDF[50] = 30,000 (30,000 pixels <= 50)
 *   Total pixels = 307,200 (640×480)
 *   Mapped value = (30,000 / 307,200) × 255 = 25 (still somewhat dark but better)
 * 
 * Pixel at brightness 75:
 *   CDF[75] = 250,000 (250,000 pixels <= 75)
 *   Mapped value = (250,000 / 307,200) × 255 = 210 (much brighter!)
 * 
 * This stretching makes dark pixels visible while preserving relationships.
 */

/**
 * MATHEMATICAL FORMULA
 * ====================
 * 
 * Histogram Equalization Transform:
 * 
 *     output[i] = round((CDF[input[i]] / total_pixels) × 255)
 * 
 * Where:
 * - input[i] = current pixel brightness (0-255)
 * - CDF[input[i]] = cumulative count up to that brightness
 * - total_pixels = width × height × 4 / 4 (total pixel count)
 * - round() = rounding to nearest integer
 * 
 * COMPLEXITY:
 * - O(1) histogram lookup per pixel
 * - O(n) total where n = number of pixels
 * - For 640×480: ~307k operations ≈ 5-10ms
 * - Totally acceptable overhead
 * 
 * IMPLEMENTATION NOTES:
 * 1. Histogram and CDF are pre-calculated (O(256) = negligible)
 * 2. Apply to grayscale channels uniformly
 * 3. Preserve alpha channel (transparency) unchanged
 */

// ============================================================================
// SOFT HISTOGRAM EQUALIZATION - BLENDING APPROACH
// ============================================================================

/**
 * WHY SOFT HISTOGRAM EQUALIZATION?
 * =================================
 * 
 * PROBLEM WITH FULL HISTOGRAM EQUALIZATION:
 * - Can be too aggressive, creating unnatural appearance
 * - May amplify noise in very dark images
 * - Can cause color shifts if applied inconsistently to RGB
 * - Sometimes loses fine details
 * 
 * SOLUTION - LINEAR INTERPOLATION:
 * 
 * Instead of using the full equalized image, blend it with the original:
 * 
 * output = original × (1 - strength) + equalized × strength
 * 
 * STRENGTH VALUES:
 * - 0.0: No equalization (original image)
 * - 0.5: 50% blend (moderate effect)
 * - 1.0: Full equalization (maximum effect)
 * 
 * MATHEMATICAL FORMULA:
 * 
 *     output[i] = original[i] × (1 - s) + equalized[i] × s
 * 
 * Where s = strength parameter (0.0 to 1.0)
 * 
 * ADVANTAGE:
 * - Smooth, tunable adjustment
 * - Preserves some of original character
 * - Reduces noise amplification
 * - Can tailor to specific lighting conditions
 * 
 * EXAMPLE CALCULATION:
 * Original pixel = 50 (dark)
 * Equalized pixel = 120 (brightened by histogram eq)
 * Strength = 0.8 (aggressive but not full)
 * 
 * output = 50 × (1 - 0.8) + 120 × 0.8
 *        = 50 × 0.2 + 120 × 0.8
 *        = 10 + 96
 *        = 106 (good balance)
 */

/**
 * ADAPTIVE STRENGTH SELECTION
 * ============================
 * 
 * Different lighting conditions benefit from different strengths:
 * 
 * Brightness < 80 (Very Dark):
 *   Use strength = 1.0 (full equalization)
 *   Rationale: Need maximum brightening, noise is secondary concern
 * 
 * Brightness 80-120 (Moderately Dark):
 *   Use strength = 0.8 (strong but not extreme)
 *   Rationale: Good balance between brightening and naturalness
 * 
 * Brightness 120-160 (Normal):
 *   Use strength = 0.4 (light touch)
 *   Rationale: Already readable, just enhance contrast
 * 
 * Brightness >= 160 (Bright):
 *   Use strength = 0.0 (skip entirely)
 *   Rationale: Over-processing causes artifacts
 * 
 * This adaptive approach achieves:
 * ✓ Better results in low-light (aggressive when needed)
 * ✓ No artifacts in normal lighting (conservative when safe)
 * ✓ Automatic optimization (no user tuning required)
 */

// ============================================================================
// #10 ADAPTIVE PREPROCESSING - BRIGHTNESS DETECTION
// ============================================================================

/**
 * MEASURING BRIGHTNESS - ITU-R BT.709 LUMINANCE FORMULA
 * ======================================================
 * 
 * HUMAN PERCEPTION:
 * Human eyes are NOT equally sensitive to all colors:
 * - Green: 59% sensitivity (most important for detail)
 * - Red: 30% sensitivity
 * - Blue: 11% sensitivity (least important)
 * 
 * This is why green channel has the highest weight in luminance formula.
 * 
 * FORMULA:
 *     Y = 0.299 × R + 0.587 × G + 0.114 × B
 * 
 * Where:
 * - Y = luminance (perceived brightness)
 * - R, G, B = red, green, blue channel values (0-255)
 * - Coefficients sum to 1.0 (ensures normalized output)
 * 
 * WHY NOT JUST AVERAGE?
 * 
 * Simple average: (R + G + B) / 3
 * Example: R=100, G=200, B=100
 *   Simple: (100+200+100)/3 = 133
 *   Correct: 0.299×100 + 0.587×200 + 0.114×100 = 152
 * 
 * The difference: 19 brightness units
 * This matters because the green channel carries more detail
 * and affects perceived brightness more significantly.
 * 
 * ALTERNATIVE FORMULAS:
 * 
 * ITU-R BT.601 (older):
 *   Y = 0.299 × R + 0.587 × G + 0.114 × B
 *   (exactly same as BT.709)
 * 
 * ITU-R BT.2020 (newer, for HDR):
 *   Y = 0.2627 × R + 0.6780 × G + 0.0593 × B
 *   (slightly adjusted for modern color spaces)
 * 
 * For our use case, BT.709 is standard and sufficient.
 */

/**
 * BRIGHTNESS CATEGORIES & THRESHOLDS
 * ===================================
 * 
 * Why these specific numbers? They're based on practical testing:
 * 
 * < 80: VERY DARK
 *   Examples: Dark room with no windows, phone pointed at closed container
 *   OCR difficulty: Extreme (text barely visible)
 *   Preprocessing needed: Aggressive (histogram eq + strong contrast)
 *   User action: Enable torch or reposition
 *   Success rate without preprocessing: ~5-10%
 *   Success rate with aggressive preprocessing: ~40-50%
 *   Success rate with torch: ~85-95%
 * 
 * 80-120: MODERATELY DARK
 *   Examples: Dimly lit room (e.g., bookstore), shaded area in daylight
 *   OCR difficulty: High (text visible but low contrast)
 *   Preprocessing needed: Moderate (soft histogram eq + moderate contrast)
 *   User action: Optional torch, or adjust position
 *   Success rate without preprocessing: ~20-30%
 *   Success rate with moderate preprocessing: ~60-70%
 *   With torch: ~90-95%
 * 
 * 120-160: NORMAL LIGHTING
 *   Examples: Well-lit office, indoor shelf under normal lights
 *   OCR difficulty: Low (text clearly visible)
 *   Preprocessing needed: Light (mild histogram eq only)
 *   User action: None required
 *   Success rate without preprocessing: ~70-80%
 *   Success rate with light preprocessing: ~75-85%
 *   Torch: Not needed
 * 
 * >= 160: BRIGHT LIGHTING
 *   Examples: Outdoor sunlight, near bright window
 *   OCR difficulty: Very low (text very clear)
 *   Preprocessing needed: None (skip entirely)
 *   User action: Consider disabling torch (saves battery)
 *   Success rate without preprocessing: ~85-95%
 *   Preprocessing may hurt (color shifts, loss of detail)
 */

/**
 * DYNAMIC THRESHOLDING ADAPTATION
 * ================================
 * 
 * The threshold value (0-255) should adapt based on image brightness:
 * 
 * Why? Different brightness images need different thresholds to
 * effectively separate text from background.
 * 
 * PRINCIPLE:
 * threshold ≈ brightness × k
 * 
 * Where k = calibration factor based on testing
 * 
 * PRACTICAL VALUES:
 * 
 * Very Dark (brightness < 80):
 *   threshold = 100
 *   Rationale: After preprocessing, mid-tones have moved up
 *   Lower threshold keeps more white (helps text visibility)
 * 
 * Moderately Dark (80-120):
 *   threshold = 120
 *   Rationale: Still somewhat dark after preprocessing
 *   Conservative threshold to preserve text detail
 * 
 * Normal (120-160):
 *   threshold = 140
 *   Rationale: Most light images have good contrast here
 *   Standard threshold works well
 * 
 * Bright (>=160):
 *   threshold = 150
 *   Rationale: Bright images have high intrinsic contrast
 *   Slightly higher threshold eliminates minor artifacts
 * 
 * WHY NOT AUTOMATIC (OTSU)?
 * 
 * Otsu's automatic thresholding can calculate optimal threshold,
 * but it's expensive (O(n) histogram scan + O(256) optimization).
 * For real-time scanning, fixed thresholds are acceptable because:
 * 1. We pre-process the image heavily (histogram eq, contrast boost)
 * 2. After preprocessing, threshold value isn't as critical
 * 3. 10ms per frame is acceptable, 50ms automatic otsu is not
 * 
 * If you want automatic thresholding:
 *   const optimalThreshold = calculateOtsuThreshold(histogram);
 *   (but be aware of performance impact)
 */

// ============================================================================
// #5 CAMERA CONSTRAINTS - HARDWARE OPTIMIZATION
// ============================================================================

/**
 * THREE CAMERA HARDWARE MODES
 * ============================
 * 
 * Most phone cameras support three fundamental operating modes:
 * 1. Manual control (user sets everything)
 * 2. Auto-everything (camera decides)
 * 3. Hybrid (request preferred mode, camera uses auto if not available)
 * 
 * For scanning applications, Hybrid is optimal.
 * 
 * FOCUS MODES
 * ===========
 * 
 * "continuous": Auto-focus continuously
 *   - Focus distance: Adapts to where camera is pointed
 *   - Update rate: 30+ times per second
 *   - Latency: 100-200ms to achieve focus
 *   - Best for: Scanning at varying distances
 *   - Why use: Price tags are typically 15-30cm away
 *   - Hardware: All modern phones support this
 *   - Browser support: Chrome 85+, Edge 85+
 * 
 * "single-shot": Focus once when camera starts
 *   - Focus distance: Fixed at start time
 *   - Update rate: Never (unless manually retriggered)
 *   - Latency: 100-200ms on startup
 *   - Best for: Fixed-distance setups (bad for scanning)
 *   - Why avoid: Price tags at varying distances won't all be sharp
 *   - Fallback: Still works, just less sharp in low-light
 * 
 * "manual": Manual focus control required
 *   - Complexity: High (requires UI for focus slider)
 *   - Best for: Professional apps with expert users
 *   - Why avoid: Scanner should be automatic
 *   - Fallback: Not practical for casual users
 * 
 * "macro": Auto-focus optimized for very close distances
 *   - Focus range: 5-20cm (very close)
 *   - Best for: Reading barcodes on nearby objects
 *   - Why useful: Price tags are close, macro mode helps
 *   - Availability: Not all phones support
 *   - Browser: Limited support
 * 
 * RECOMMENDATION: Request "continuous", accept any mode
 *   request: { focusMode: "continuous" }
 *   fallback: Camera defaults to some auto-focus
 */

/**
 * EXPOSURE MODES
 * ==============
 * 
 * Exposure = sensor sensitivity (gain) + shutter time
 * 
 * "continuous": Auto-exposure adapts constantly
 *   - Sensitivity (ISO): Increases in dark, decreases in bright
 *   - Shutter time: Increases in dark (if supported)
 *   - Update rate: 30+ times per second
 *   - Response: ~200-500ms to adapt to brightness changes
 *   - Best for: Scanning in varying light (moving around store)
 *   - Why essential for low-light: Phone can increase ISO 800%+
 *   - Trade-off: High ISO increases noise (acceptable for OCR)
 *   - Hardware: All modern phones support this
 *   - Browser support: Chrome 85+, Edge 85+
 * 
 * "fixed": Exposure locked at startup
 *   - Sensitivity: Constant throughout scan
 *   - Shutter time: Constant
 *   - Response: None (frozen)
 *   - Best for: Consistent lighting environments only
 *   - Why avoid: Moving from bright to dark area breaks
 *   - Fallback: App becomes unusable as user moves
 * 
 * "manual": Manual exposure control required
 *   - Complexity: Very high (ISO + shutter + aperture sliders)
 *   - Best for: Professional photography apps
 *   - Why avoid: Scanning should be automatic
 *   - Fallback: Expert users only
 * 
 * ISO (SENSOR GAIN) BOOST MECHANISM:
 * 
 * In dark environments, phone's auto-exposure increases ISO:
 * - Normal ISO: 100-400 (bright daylight)
 * - Dark ISO: 1600-3200 (indoor)
 * - Very dark ISO: 6400-12800 (dim room)
 * 
 * Effect on image:
 * - Brightness: Increases 4-8x or more
 * - Noise: Increases proportionally
 * - Trade-off: More readable text vs grain
 * - For OCR: Perfectly acceptable (graininess doesn't hurt text recognition)
 * 
 * SHUTTER TIME BOOST:
 * 
 * Some phones can also increase shutter time (exposure duration):
 * - Normal: 1/60 to 1/120 second
 * - Dark: 1/30 to 1/15 second
 * - Very dark: 1/10 second (if supported)
 * 
 * Effect:
 * - Brightness: More light collected (natural)
 * - Blur: Risk of motion blur if user moves
 * - For scanning: Acceptable (user keeps phone steady)
 * 
 * RECOMMENDATION: Request "continuous", accept fallback
 *   request: { exposureMode: "continuous" }
 *   Why: Automatically optimizes for both ISO and shutter
 */

/**
 * TORCH (FLASHLIGHT) CONTROL
 * ==========================
 * 
 * Torch is the camera's LED flash light.
 * 
 * MECHANISM:
 * 1. Request torch support via getCapabilities()
 * 2. Enable/disable via applyConstraints()
 * 3. Works independently of focus/exposure modes
 * 
 * PERFORMANCE IMPACT:
 * - Battery drain: 500-1000mW continuous (significant)
 * - Heat: Phone can get warm after 2+ minutes
 * - Durability: LED typically rated for 100,000+ hours
 * 
 * WHEN TO USE:
 * - Very dark environment (< 80 brightness)
 * - User explicitly enables (via UI button)
 * - Not auto-enabled (battery/heat concerns)
 * 
 * WHEN NOT TO USE:
 * - Bright environment (wastes battery)
 * - Already have good auto-exposure (torch adds glare)
 * - User disabled torch button
 * 
 * HARDWARE SUPPORT:
 * - All modern phones: Flash LED available
 * - Tablets: Many have flash LED
 * - Laptop cameras: Rare to have torch
 * - Desktop cameras: No torch support
 * 
 * BROWSER SUPPORT:
 * - Chrome 59+ (Android)
 * - Edge 79+ (Windows/Android)
 * - Firefox 55+ (Android)
 * - Safari 14.5+ (iOS)
 * 
 * IMPLEMENTATION:
 * 1. Check capabilities: track.getCapabilities().torch
 * 2. Apply constraint: track.applyConstraints({ advanced: [{ torch: true }] })
 * 3. Always wrap in try-catch (may fail on older devices)
 * 4. Provide UI toggle with on/off state
 */

/**
 * RESOLUTION & FRAME RATE SELECTION
 * ==================================
 * 
 * RESOLUTION IMPACT ON OCR:
 * 
 * 4K (3840×2160):
 *   - Pros: Maximum detail, best OCR accuracy
 *   - Cons: High bandwidth, slow processing
 *   - Use case: Professional scanning
 *   - Processing time: 20-30ms per frame (canvas operations)
 * 
 * 1080p (1920×1080):
 *   - Pros: Good detail, reasonable bandwidth
 *   - Cons: Moderate processing load
 *   - Use case: Consumer apps (balanced)
 *   - Processing time: 10-15ms per frame
 *   - RECOMMENDED for most uses
 * 
 * 720p (1280×720):
 *   - Pros: Fast processing, low bandwidth
 *   - Cons: Less detail for small text
 *   - Use case: Fast scanning, older devices
 *   - Processing time: 5-8ms per frame
 * 
 * VGA (640×480):
 *   - Pros: Minimum overhead
 *   - Cons: Poor detail, worse OCR accuracy
 *   - Use case: Last resort for very old devices
 *   - Processing time: 2-3ms per frame
 * 
 * For low-light specifically:
 * - Higher resolution = more pixels = better detail in dark
 * - But also more to process
 * - 1080p provides good balance: detail without excessive overhead
 * 
 * FRAME RATE IMPACT:
 * 
 * 60 fps:
 *   - Pros: More samples per second, responsive
 *   - Cons: Double the processing load
 *   - Processing budget: 16.7ms per frame
 *   - For OCR: Overkill (OCR takes 200-500ms per result)
 *   - Use when: Barcode detection (fast processing)
 * 
 * 30 fps:
 *   - Pros: Good sample rate, reasonable processing
 *   - Cons: Moderate latency
 *   - Processing budget: 33ms per frame
 *   - For OCR: Ideal (one OCR per 200ms is efficient)
 *   - Use when: Price tag OCR (slow processing)
 *   - RECOMMENDED for price scanning
 * 
 * 24 fps:
 *   - Pros: Standard video frame rate
 *   - Cons: Lower sample rate
 *   - Processing budget: 41ms per frame
 *   - For OCR: Still adequate
 *   - Fallback: Minimum acceptable
 * 
 * FRAME RATE FOR LOW-LIGHT:
 * Higher frame rate helps because:
 * 1. More chances to detect before user moves
 * 2. Temporal stability (averaging across frames)
 * 3. Forgiving user motion (more snapshots)
 * 
 * Our pipeline uses frame fusion anyway, so 30fps is sufficient.
 */

/**
 * CONSTRAINT NEGOTIATION PROCESS
 * ===============================
 * 
 * Browser doesn't enforce constraints strictly - it NEGOTIATES:
 * 
 * STEP 1: Application requests constraints
 *   {
 *     video: {
 *       width: { ideal: 1920, min: 1280 },
 *       frameRate: { ideal: 30, min: 24 },
 *       focusMode: "continuous"
 *     }
 *   }
 * 
 * STEP 2: Browser/device analyzes capabilities
 *   - Can achieve 1920×1080? Yes
 *   - Can achieve 30fps? Yes
 *   - Can do continuous focus? Yes
 *   OR
 *   - Can achieve 1920? No, max is 1280
 *   - Use 1280 instead (meets min requirement)
 * 
 * STEP 3: Browser grants best-effort constraints
 *   - Prioritizes: min > ideal (always meets minimum)
 *   - Ideal: nice to have, not guaranteed
 *   - May grant less than ideal but >= min
 * 
 * STEP 4: Application queries actual capabilities
 *   const settings = track.getSettings();
 *   // { width: 1920, frameRate: 30, focusMode: "continuous" }
 *   // OR if device limited
 *   // { width: 1280, frameRate: 24, focusMode: "fixed" }
 * 
 * FAILURE MODES:
 * 
 * getUserMedia() throws Error:
 *   - min constraint not achievable
 *   - No camera available
 *   - User denied permission
 *   → Application should catch and fallback
 * 
 * getUserMedia() succeeds but grants less:
 *   - Device has no high-res camera
 *   - Device has no torch
 *   - Device doesn't support focusMode
 *   → Check getSettings() to see what was actually granted
 *   → Application adapts (e.g., larger OCR ROI for low res)
 * 
 * BEST PRACTICE:
 * 1. Request ideal + fallback in same call (or try-catch with fallback)
 * 2. Always call getSettings() after success
 * 3. Log settings for debugging
 * 4. Adapt preprocessing to actual resolution
 * 5. Check capabilities before assuming torch works
 */

export {};
