// lib/scanner/barcodeOutline.ts
//
// Works out where a barcode really is in the picture. The decoder reads one
// horizontal line and reports only that line's two ends: no height, no tilt.
// Starting from that line, this follows the bars up and down until they stop
// matching, which gives both.

export interface Pixels {
  data: ArrayLike<number>; // RGBA
  width: number;
  height: number;
}

/** A tilted box. `angle` is in radians, clockwise, as CSS `rotate()` takes it. */
export interface BarcodeOutline {
  cx: number;
  cy: number;
  w: number;
  h: number;
  angle: number;
}

const SAMPLES = 120;
const ROW_STEP = 2;
/** Furthest the bars can shift sideways per step: about a 45 degree tilt. */
const MAX_SHIFT = 2;
const MATCH = 0.6;
/** Rows of glare or dirt to look past before deciding the bars have ended. */
const MAX_MISSES = 3;

export function traceBarcode(img: Pixels, x0: number, x1: number, y: number): BarcodeOutline {
  const span = x1 - x0;

  /** One row's brightness, scaled so rows in shadow compare fairly. */
  const sample = (row: number, shift: number): Float32Array | null => {
    const out = new Float32Array(SAMPLES);
    const base = Math.round(row) * img.width;
    let mean = 0;
    for (let i = 0; i < SAMPLES; i++) {
      const x = Math.round(x0 + shift + (span * i) / (SAMPLES - 1));
      const v = x < 0 || x >= img.width ? 0 : img.data[(base + x) * 4 + 1];
      out[i] = v;
      mean += v / SAMPLES;
    }
    let power = 0;
    for (let i = 0; i < SAMPLES; i++) {
      out[i] -= mean;
      power += out[i] * out[i];
    }
    const size = Math.sqrt(power);
    if (size < SAMPLES * 0.3) return null; // Blank row.
    for (let i = 0; i < SAMPLES; i++) out[i] /= size;
    return out;
  };

  const flat = { cx: (x0 + x1) / 2, cy: y, w: span, h: span * 0.4, angle: 0 };
  const line = sample(Math.min(img.height - 1, Math.max(0, y)), 0);
  if (!line || span < 10) return flat;

  const follow = (dir: 1 | -1) => {
    let shift = 0;
    let end = { rows: 0, shift: 0 };
    let misses = 0;
    for (let rows = ROW_STEP; misses <= MAX_MISSES; rows += ROW_STEP) {
      const row = y + dir * rows;
      if (row < 0 || row > img.height - 1) break;
      let best = -1;
      let bestShift = shift;
      for (const d of [0, 1, -1, MAX_SHIFT, -MAX_SHIFT]) {
        const other = sample(row, shift + d);
        if (!other) continue;
        let score = 0;
        for (let i = 0; i < SAMPLES; i++) score += line[i] * other[i];
        if (score > best) {
          best = score;
          bestShift = shift + d;
        }
      }
      if (best >= MATCH) {
        shift = bestShift;
        end = { rows, shift };
        misses = 0;
      } else {
        misses++;
      }
    }
    return end;
  };

  const up = follow(-1);
  const down = follow(1);
  const rows = up.rows + down.rows;
  if (rows < span * 0.08) return flat;

  const angle = Math.atan2(up.shift - down.shift, rows);
  return {
    cx: (x0 + x1) / 2 + (up.shift + down.shift) / 2,
    cy: y + (down.rows - up.rows) / 2,
    w: span * Math.cos(angle),
    h: rows / Math.cos(angle),
    angle,
  };
}
