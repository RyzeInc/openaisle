// lib/scanner/labelCache.ts
//
// SPEED LAYER — an in-session cache for shelf-label reads.
//
// Real shopping produces repeat reads constantly: the user re-frames the same
// tag, taps capture twice, or scans the same product at a second store. A
// cached read returns in <1ms instead of ~3s and costs nothing — which also
// keeps us under rate limits.
//
// Keyed by barcode plus a cheap perceptual hash of the captured pixels, so a
// slightly re-framed shot of the SAME tag still hits. The hash alone is too
// coarse: two white tags framed alike can match, which would hand one product
// another product's price.

import type { ShelfLabelData } from "./types";

interface CacheEntry {
  upc: string;
  hash: string;
  label: ShelfLabelData;
  storedAt: number;
  hits: number;
}

const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes — a shopping trip's worth
const DEFAULT_MAX_ENTRIES = 60;
/** Max differing bits for two hashes to be considered the same tag. */
const HAMMING_THRESHOLD = 6;

/**
 * 64-bit average-hash (aHash) of an image.
 *
 * Downsamples to 8×8 grayscale and thresholds each pixel against the mean.
 * Robust to small shifts in framing, exposure, and scale — exactly the
 * variation you get when someone re-aims a phone at the same tag.
 */
export function perceptualHash(image: ImageData): string {
  const { data, width, height } = image;
  const S = 8;
  const cells = new Float64Array(S * S);
  const counts = new Uint32Array(S * S);

  for (let y = 0; y < height; y++) {
    const cy = Math.min(S - 1, Math.floor((y / height) * S));
    for (let x = 0; x < width; x++) {
      const cx = Math.min(S - 1, Math.floor((x / width) * S));
      const i = (y * width + x) * 4;
      // Rec. 601 luma
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const idx = cy * S + cx;
      cells[idx] += lum;
      counts[idx]++;
    }
  }

  let sum = 0;
  for (let i = 0; i < cells.length; i++) {
    cells[i] = counts[i] > 0 ? cells[i] / counts[i] : 0;
    sum += cells[i];
  }
  const mean = sum / cells.length;

  // Build a 64-bit string as 16 hex chars
  let bits = "";
  for (let i = 0; i < cells.length; i++) {
    bits += cells[i] >= mean ? "1" : "0";
  }
  let hex = "";
  for (let i = 0; i < 64; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  }
  return hex;
}

/** Number of differing bits between two hex hashes. */
export function hammingDistance(a: string, b: string): number {
  if (a.length !== b.length) return Number.MAX_SAFE_INTEGER;
  let dist = 0;
  for (let i = 0; i < a.length; i++) {
    const xor = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    // popcount of a nibble
    dist += ((xor >> 3) & 1) + ((xor >> 2) & 1) + ((xor >> 1) & 1) + (xor & 1);
  }
  return dist;
}

export class ShelfLabelCache {
  private entries: CacheEntry[] = [];
  private hitCount = 0;
  private missCount = 0;

  constructor(
    private readonly ttlMs = DEFAULT_TTL_MS,
    private readonly maxEntries = DEFAULT_MAX_ENTRIES
  ) {}

  /** Look for a label from a visually-identical recent capture. */
  get(image: ImageData, upc: string): { label: ShelfLabelData; hash: string } | null {
    const hash = perceptualHash(image);
    this.evictExpired();

    let best: CacheEntry | null = null;
    let bestDist = Number.MAX_SAFE_INTEGER;

    for (const entry of this.entries) {
      if (entry.upc !== upc) continue;
      const dist = hammingDistance(hash, entry.hash);
      if (dist < bestDist) {
        bestDist = dist;
        best = entry;
      }
    }

    if (best && bestDist <= HAMMING_THRESHOLD) {
      best.hits++;
      this.hitCount++;
      return { label: best.label, hash };
    }

    this.missCount++;
    return null;
  }

  /** Store a successful read. Only cache confident, priced labels. */
  set(image: ImageData, upc: string, label: ShelfLabelData): void {
    if (label.displayPrice == null) return; // never cache a failed read
    const hash = perceptualHash(image);
    this.setByHash(hash, upc, label);
  }

  setByHash(hash: string, upc: string, label: ShelfLabelData): void {
    const existing = this.entries.find((e) => e.upc === upc && e.hash === hash);
    if (existing) {
      existing.label = label;
      existing.storedAt = Date.now();
      return;
    }

    this.entries.push({ upc, hash, label, storedAt: Date.now(), hits: 0 });

    // Evict oldest beyond capacity
    if (this.entries.length > this.maxEntries) {
      this.entries.sort((a, b) => a.storedAt - b.storedAt);
      this.entries = this.entries.slice(this.entries.length - this.maxEntries);
    }
  }

  private evictExpired(): void {
    const cutoff = Date.now() - this.ttlMs;
    if (this.entries.some((e) => e.storedAt < cutoff)) {
      this.entries = this.entries.filter((e) => e.storedAt >= cutoff);
    }
  }

  getStats() {
    const total = this.hitCount + this.missCount;
    return {
      entries: this.entries.length,
      hits: this.hitCount,
      misses: this.missCount,
      hitRate: total > 0 ? this.hitCount / total : 0,
    };
  }

  clear(): void {
    this.entries = [];
    this.hitCount = 0;
    this.missCount = 0;
  }
}

/** Shared cache for the app's scan session. */
export const shelfLabelCache = new ShelfLabelCache();
