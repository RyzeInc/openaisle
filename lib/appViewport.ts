import type { Viewport } from "next";

/**
 * Viewport for the camera and app screens, where an accidental pinch or
 * double-tap zoom gets in the way. Public pages use the root layout's, which
 * leaves zoom on for readers who need it.
 */
export const appViewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};
