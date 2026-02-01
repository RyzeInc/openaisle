/**
 * Camera Troubleshooting Utilities
 * 
 * Provides device-specific guidance when camera access fails.
 */

// ============================================
// TYPES
// ============================================

export interface CameraTroubleshootingInfo {
  title: string;
  message: string;
  steps: string[];
  canRetry: boolean;
  showSettings: boolean;
}

export type CameraErrorType = 
  | "NotAllowedError"      // Permission denied
  | "NotFoundError"        // No camera device
  | "NotReadableError"     // Camera in use by another app
  | "OverconstrainedError" // Constraints cannot be satisfied
  | "SecurityError"        // Insecure context (HTTP instead of HTTPS)
  | "AbortError"           // User aborted
  | "TypeError"            // Invalid constraints
  | "Unknown";

// ============================================
// DEVICE DETECTION
// ============================================

interface DeviceInfo {
  os: "ios" | "android" | "macos" | "windows" | "linux" | "unknown";
  browser: "safari" | "chrome" | "firefox" | "edge" | "samsung" | "unknown";
  isMobile: boolean;
}

export function detectDevice(): DeviceInfo {
  if (typeof navigator === "undefined") {
    return { os: "unknown", browser: "unknown", isMobile: false };
  }
  
  const ua = navigator.userAgent.toLowerCase();
  
  // Detect OS
  let os: DeviceInfo["os"] = "unknown";
  if (/iphone|ipad|ipod/.test(ua)) {
    os = "ios";
  } else if (/android/.test(ua)) {
    os = "android";
  } else if (/macintosh|mac os x/.test(ua)) {
    os = "macos";
  } else if (/windows/.test(ua)) {
    os = "windows";
  } else if (/linux/.test(ua)) {
    os = "linux";
  }
  
  // Detect browser
  let browser: DeviceInfo["browser"] = "unknown";
  if (/samsungbrowser/.test(ua)) {
    browser = "samsung";
  } else if (/edg/.test(ua)) {
    browser = "edge";
  } else if (/firefox/.test(ua)) {
    browser = "firefox";
  } else if (/chrome|chromium|crios/.test(ua)) {
    browser = "chrome";
  } else if (/safari/.test(ua)) {
    browser = "safari";
  }
  
  // Detect mobile
  const isMobile = /mobile|tablet|android|iphone|ipad|ipod/.test(ua);
  
  return { os, browser, isMobile };
}

// ============================================
// ERROR CLASSIFICATION
// ============================================

export function classifyError(error: unknown): CameraErrorType {
  if (!error) return "Unknown";
  
  if (error instanceof DOMException) {
    switch (error.name) {
      case "NotAllowedError":
        return "NotAllowedError";
      case "NotFoundError":
        return "NotFoundError";
      case "NotReadableError":
        return "NotReadableError";
      case "OverconstrainedError":
        return "OverconstrainedError";
      case "SecurityError":
        return "SecurityError";
      case "AbortError":
        return "AbortError";
      case "TypeError":
        return "TypeError";
      default:
        return "Unknown";
    }
  }
  
  if (error instanceof TypeError) {
    return "TypeError";
  }
  
  // Check error message for clues
  const message = String(error).toLowerCase();
  if (message.includes("permission") || message.includes("denied")) {
    return "NotAllowedError";
  }
  if (message.includes("not found") || message.includes("no video")) {
    return "NotFoundError";
  }
  if (message.includes("in use") || message.includes("busy")) {
    return "NotReadableError";
  }
  if (message.includes("https") || message.includes("secure")) {
    return "SecurityError";
  }
  
  return "Unknown";
}

// ============================================
// TROUBLESHOOTING GUIDANCE
// ============================================

export function getTroubleshootingInfo(
  errorType: CameraErrorType,
  device: DeviceInfo
): CameraTroubleshootingInfo {
  const { os, browser, isMobile } = device;
  
  switch (errorType) {
    case "NotAllowedError":
      return getPermissionDeniedInfo(os, browser, isMobile);
      
    case "NotFoundError":
      return {
        title: "No Camera Found",
        message: "We couldn't find a camera on this device.",
        steps: isMobile 
          ? [
              "Make sure your device has a working camera",
              "Try closing other apps that might be using the camera",
              "Restart your device and try again",
            ]
          : [
              "Connect a webcam to your computer",
              "Make sure the webcam is properly plugged in",
              "Try a different USB port",
              "Check if the camera works in other apps",
            ],
        canRetry: true,
        showSettings: false,
      };
      
    case "NotReadableError":
      return {
        title: "Camera In Use",
        message: "Another app is currently using your camera.",
        steps: [
          "Close other apps that might be using the camera",
          "Check for video calls or other camera apps running",
          "On some devices, only one app can use the camera at a time",
          "Try closing and reopening OpenAisle",
        ],
        canRetry: true,
        showSettings: false,
      };
      
    case "OverconstrainedError":
      return {
        title: "Camera Not Compatible",
        message: "Your camera doesn't support the required features.",
        steps: [
          "Try using a different camera if available",
          "Update your browser to the latest version",
          "Some older cameras may not work with barcode scanning",
        ],
        canRetry: true,
        showSettings: false,
      };
      
    case "SecurityError":
      return {
        title: "Secure Connection Required",
        message: "Camera access requires a secure (HTTPS) connection.",
        steps: [
          "Make sure you're accessing OpenAisle via HTTPS",
          "Check that the URL starts with 'https://'",
          "If testing locally, use localhost instead of IP address",
        ],
        canRetry: false,
        showSettings: false,
      };
      
    case "AbortError":
      return {
        title: "Camera Access Cancelled",
        message: "Camera access was cancelled. Please try again.",
        steps: [
          "Tap 'Try Again' to request camera access",
          "Make sure to allow camera access when prompted",
        ],
        canRetry: true,
        showSettings: false,
      };
      
    default:
      return {
        title: "Camera Error",
        message: "Something went wrong with camera access.",
        steps: [
          "Try refreshing the page",
          "Make sure camera permissions are enabled",
          "Try using a different browser",
          "Restart your device if the problem persists",
        ],
        canRetry: true,
        showSettings: true,
      };
  }
}

function getPermissionDeniedInfo(
  os: DeviceInfo["os"],
  browser: DeviceInfo["browser"],
  isMobile: boolean
): CameraTroubleshootingInfo {
  // iOS Safari
  if (os === "ios" && browser === "safari") {
    return {
      title: "Camera Permission Needed",
      message: "OpenAisle needs camera access to scan barcodes.",
      steps: [
        "Open Settings on your iPhone",
        "Scroll down and tap Safari",
        "Tap 'Camera' under 'Settings for Websites'",
        "Select 'Allow' or 'Ask'",
        "Return to OpenAisle and refresh the page",
      ],
      canRetry: true,
      showSettings: true,
    };
  }
  
  // iOS Chrome
  if (os === "ios" && browser === "chrome") {
    return {
      title: "Camera Permission Needed",
      message: "OpenAisle needs camera access to scan barcodes.",
      steps: [
        "Open Settings on your iPhone",
        "Scroll down and tap Chrome",
        "Enable 'Camera' toggle",
        "Return to OpenAisle and refresh the page",
      ],
      canRetry: true,
      showSettings: true,
    };
  }
  
  // Android Chrome
  if (os === "android" && browser === "chrome") {
    return {
      title: "Camera Permission Needed",
      message: "OpenAisle needs camera access to scan barcodes.",
      steps: [
        "Tap the lock icon (🔒) in the address bar",
        "Tap 'Site settings' or 'Permissions'",
        "Find 'Camera' and set it to 'Allow'",
        "Refresh the page",
      ],
      canRetry: true,
      showSettings: true,
    };
  }
  
  // Android Samsung Browser
  if (os === "android" && browser === "samsung") {
    return {
      title: "Camera Permission Needed",
      message: "OpenAisle needs camera access to scan barcodes.",
      steps: [
        "Tap the menu icon (three lines) in the browser",
        "Go to Settings → Sites and downloads → Site permissions",
        "Find this site and allow Camera access",
        "Alternatively, tap the lock icon in the address bar",
      ],
      canRetry: true,
      showSettings: true,
    };
  }
  
  // Desktop Chrome
  if (!isMobile && browser === "chrome") {
    return {
      title: "Camera Permission Needed",
      message: "OpenAisle needs camera access to scan barcodes.",
      steps: [
        "Click the lock icon (🔒) in the address bar",
        "Find 'Camera' in the permissions list",
        "Change it from 'Block' to 'Allow'",
        "Refresh the page",
      ],
      canRetry: true,
      showSettings: true,
    };
  }
  
  // Desktop Safari (macOS)
  if (os === "macos" && browser === "safari") {
    return {
      title: "Camera Permission Needed",
      message: "OpenAisle needs camera access to scan barcodes.",
      steps: [
        "Click Safari in the menu bar",
        "Select 'Settings for This Website...'",
        "Find Camera and select 'Allow'",
        "Refresh the page",
      ],
      canRetry: true,
      showSettings: true,
    };
  }
  
  // Firefox
  if (browser === "firefox") {
    return {
      title: "Camera Permission Needed",
      message: "OpenAisle needs camera access to scan barcodes.",
      steps: [
        "Click the lock icon in the address bar",
        "Click the X next to 'Blocked Camera'",
        "Or go to Settings → Privacy & Security → Permissions",
        "Click 'Settings' next to Camera and allow this site",
        "Refresh the page",
      ],
      canRetry: true,
      showSettings: true,
    };
  }
  
  // Edge
  if (browser === "edge") {
    return {
      title: "Camera Permission Needed",
      message: "OpenAisle needs camera access to scan barcodes.",
      steps: [
        "Click the lock icon in the address bar",
        "Find 'Camera' and select 'Allow'",
        "Or go to Settings → Cookies and site permissions → Camera",
        "Refresh the page",
      ],
      canRetry: true,
      showSettings: true,
    };
  }
  
  // Generic fallback
  return {
    title: "Camera Permission Needed",
    message: "OpenAisle needs camera access to scan barcodes.",
    steps: [
      "Check your browser settings for camera permissions",
      "Look for a camera or permissions icon in the address bar",
      "Allow camera access for this website",
      "Refresh the page after changing settings",
    ],
    canRetry: true,
    showSettings: true,
  };
}

// ============================================
// HELPER TO GET FULL TROUBLESHOOTING
// ============================================

/**
 * Get troubleshooting information for a camera error
 */
export function getCameraTroubleshooting(error: unknown): CameraTroubleshootingInfo {
  const errorType = classifyError(error);
  const device = detectDevice();
  return getTroubleshootingInfo(errorType, device);
}
