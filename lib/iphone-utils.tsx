/**
 * iPhone-specific responsive design utilities and hooks
 * Use these for testing and optimizing the app for iOS devices
 */

import { useEffect, useState } from "react";

// iPhone device specifications
export const iPhoneBreakpoints = {
  // iPhone SE (2020, 2022), iPhone 8
  se: {
    width: 375,
    height: 667,
    name: "iPhone SE",
    safeAreaTop: 20,
    safeAreaBottom: 0,
  },
  // iPhone 12 Mini, 13 Mini
  mini: {
    width: 375,
    height: 812,
    name: "iPhone Mini",
    safeAreaTop: 44,
    safeAreaBottom: 34,
  },
  // iPhone 12, 12 Pro, 13, 13 Pro, 14, 14 Pro
  standard: {
    width: 390,
    height: 844,
    name: "iPhone 12/13/14",
    safeAreaTop: 47,
    safeAreaBottom: 34,
  },
  // iPhone 14 Pro, 15 Pro
  pro: {
    width: 393,
    height: 852,
    name: "iPhone 14/15 Pro",
    safeAreaTop: 59, // Dynamic Island
    safeAreaBottom: 34,
  },
  // iPhone 12 Pro Max, 13 Pro Max, 14 Plus, 14 Pro Max
  max: {
    width: 428,
    height: 926,
    name: "iPhone Pro Max",
    safeAreaTop: 47,
    safeAreaBottom: 34,
  },
  // iPhone 15 Pro Max
  proMax: {
    width: 430,
    height: 932,
    name: "iPhone 15 Pro Max",
    safeAreaTop: 59, // Dynamic Island
    safeAreaBottom: 34,
  },
} as const;

export type iPhoneModel = keyof typeof iPhoneBreakpoints;

/**
 * Hook to detect current iPhone model based on viewport size
 */
export function useIPhoneModel(): iPhoneModel | null {
  const [model, setModel] = useState<iPhoneModel | null>(null);

  useEffect(() => {
    const detectModel = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;

      // Match to closest iPhone model
      if (width === 375 && height === 667) {
        setModel("se");
      } else if (width === 375 && height === 812) {
        setModel("mini");
      } else if (width === 390 && height === 844) {
        setModel("standard");
      } else if (width === 393 && height === 852) {
        setModel("pro");
      } else if (width === 428 && height === 926) {
        setModel("max");
      } else if (width === 430 && height === 932) {
        setModel("proMax");
      } else if (width <= 430) {
        // Default to standard for mobile-sized viewports
        setModel("standard");
      } else {
        setModel(null); // Desktop or tablet
      }
    };

    detectModel();
    window.addEventListener("resize", detectModel);
    return () => window.removeEventListener("resize", detectModel);
  }, []);

  return model;
}

/**
 * Hook to get safe area insets for iOS
 */
export function useIOSSafeArea() {
  const [safeArea, setSafeArea] = useState({
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  });

  useEffect(() => {
    const updateSafeArea = () => {
      // Try to get CSS environment variables (iOS 11.2+)
      const top = parseInt(
        getComputedStyle(document.documentElement)
          .getPropertyValue("env(safe-area-inset-top)")
          .replace("px", "") || "0"
      );
      const bottom = parseInt(
        getComputedStyle(document.documentElement)
          .getPropertyValue("env(safe-area-inset-bottom)")
          .replace("px", "") || "0"
      );
      const left = parseInt(
        getComputedStyle(document.documentElement)
          .getPropertyValue("env(safe-area-inset-left)")
          .replace("px", "") || "0"
      );
      const right = parseInt(
        getComputedStyle(document.documentElement)
          .getPropertyValue("env(safe-area-inset-right)")
          .replace("px", "") || "0"
      );

      setSafeArea({ top, bottom, left, right });
    };

    updateSafeArea();
    window.addEventListener("resize", updateSafeArea);
    window.addEventListener("orientationchange", updateSafeArea);

    return () => {
      window.removeEventListener("resize", updateSafeArea);
      window.removeEventListener("orientationchange", updateSafeArea);
    };
  }, []);

  return safeArea;
}

/**
 * Hook to detect if running in iOS standalone mode (PWA)
 */
export function useIsIOSStandalone(): boolean {
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const standalone =
      ("standalone" in window.navigator &&
        (window.navigator as any).standalone === true) ||
      window.matchMedia("(display-mode: standalone)").matches;

    setIsStandalone(standalone);
  }, []);

  return isStandalone;
}

/**
 * Hook to detect iOS device
 */
export function useIsIOS(): boolean {
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const iOS =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

    setIsIOS(iOS);
  }, []);

  return isIOS;
}

/**
 * Get CSS classes for iPhone-specific styling
 */
export function getIPhoneClasses(model: iPhoneModel | null): string {
  if (!model) return "";

  const classes = ["iphone"];
  classes.push(`iphone-${model}`);

  const device = iPhoneBreakpoints[model];
  if (device.safeAreaBottom > 0) {
    classes.push("iphone-notch"); // Has notch or Dynamic Island
  }

  return classes.join(" ");
}

/**
 * Component to simulate iPhone viewport for development
 */
export function IPhoneSimulator({
  children,
  model = "standard",
  showFrame = true,
}: {
  children: React.ReactNode;
  model?: iPhoneModel;
  showFrame?: boolean;
}) {
  const device = iPhoneBreakpoints[model];

  if (!showFrame) {
    return <>{children}</>;
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-900 p-8">
      <div
        className="relative bg-black rounded-[3rem] shadow-2xl overflow-hidden border-8 border-gray-800"
        style={{
          width: device.width,
          height: device.height,
        }}
      >
        {/* Notch or Dynamic Island */}
        {device.safeAreaTop > 40 && (
          <div className="absolute top-0 left-1/2 transform -translate-x-1/2 bg-black rounded-b-3xl z-50">
            <div className="w-40 h-7 bg-gray-900 rounded-b-2xl" />
          </div>
        )}

        {/* Content */}
        <div className="w-full h-full overflow-auto">{children}</div>

        {/* Home indicator */}
        {device.safeAreaBottom > 0 && (
          <div className="absolute bottom-2 left-1/2 transform -translate-x-1/2 w-32 h-1 bg-white rounded-full opacity-50 z-50" />
        )}
      </div>

      {/* Device info */}
      <div className="absolute bottom-4 text-white text-sm">
        {device.name} ({device.width}×{device.height})
      </div>
    </div>
  );
}
