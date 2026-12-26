// lib/scanner/focusBox.ts
//
// Geometry between what the shopper sees and what the camera captured.
//
// The preview is `object-cover`, so the screen shows only part of each frame.
// Everything here converts between the two, so the box drawn on screen is
// exactly the area that gets scanned.

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Size {
  w: number;
  h: number;
}

function cover(display: Size, video: Size) {
  const scale = Math.max(display.w / video.w, display.h / video.h);
  return {
    scale,
    offX: (display.w - video.w * scale) / 2,
    offY: (display.h - video.h * scale) / 2,
  };
}

/** Trim a rect to the part that lies inside `bounds`. */
export function clampRect(r: Rect, bounds: Size): Rect {
  const x = Math.min(Math.max(0, r.x), bounds.w);
  const y = Math.min(Math.max(0, r.y), bounds.h);
  return {
    x,
    y,
    w: Math.max(0, Math.min(bounds.w, r.x + r.w) - x),
    h: Math.max(0, Math.min(bounds.h, r.y + r.h) - y),
  };
}

/** On-screen rect (relative to the video element) to camera-frame pixels. */
export function displayRectToVideo(r: Rect, display: Size, video: Size): Rect {
  const { scale, offX, offY } = cover(display, video);
  return clampRect(
    { x: (r.x - offX) / scale, y: (r.y - offY) / scale, w: r.w / scale, h: r.h / scale },
    video,
  );
}

/** Camera-frame pixels to an on-screen rect (relative to the video element). */
export function videoRectToDisplay(r: Rect, display: Size, video: Size): Rect {
  const { scale, offX, offY } = cover(display, video);
  return { x: r.x * scale + offX, y: r.y * scale + offY, w: r.w * scale, h: r.h * scale };
}

/** Grow a rect by a fraction of its own size on each side. */
export function padRect(r: Rect, fx: number, fy: number, bounds: Size): Rect {
  return clampRect(
    { x: r.x - r.w * fx, y: r.y - r.h * fy, w: r.w * (1 + 2 * fx), h: r.h * (1 + 2 * fy) },
    bounds,
  );
}

/**
 * From a barcode on a shelf tag, the area holding the whole tag plus the
 * product sitting on the shelf above it.
 *
 * Measured in barcode widths only. The decoder reads a barcode along a single
 * line, so the height it reports is close to zero and can't be used. The
 * barcode may sit at either end of the tag, so both sides get the same room.
 */
export function shelfCropFromBarcode(barcode: Rect, video: Size): Rect {
  const w = barcode.w;
  const midY = barcode.y + barcode.h / 2;
  return clampRect({ x: barcode.x - 2 * w, y: midY - 3.5 * w, w: 5 * w, h: 5 * w }, video);
}

function sizeOf(video: HTMLVideoElement): Size {
  return { w: video.videoWidth, h: video.videoHeight };
}

/** The camera pixels currently under an on-screen element. */
export function elementRectInVideo(el: Element, video: HTMLVideoElement): Rect | null {
  const size = sizeOf(video);
  const v = video.getBoundingClientRect();
  const e = el.getBoundingClientRect();
  if (!size.w || !size.h || !v.width || !v.height || !e.width || !e.height) return null;
  const rect = displayRectToVideo(
    { x: e.left - v.left, y: e.top - v.top, w: e.width, h: e.height },
    { w: v.width, h: v.height },
    size,
  );
  return rect.w > 0 && rect.h > 0 ? rect : null;
}

/** Copy part of the current frame, shrunk so its longest edge fits `maxEdge`. */
export function grabFrame(
  video: HTMLVideoElement,
  rect: Rect,
  maxEdge: number,
  canvas: HTMLCanvasElement = document.createElement("canvas"),
): CanvasRenderingContext2D | null {
  const scale = Math.min(1, maxEdge / Math.max(rect.w, rect.h));
  canvas.width = Math.max(1, Math.round(rect.w * scale));
  canvas.height = Math.max(1, Math.round(rect.h * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, rect.x, rect.y, rect.w, rect.h, 0, 0, canvas.width, canvas.height);
  return ctx;
}
