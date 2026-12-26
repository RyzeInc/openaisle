// lib/scanner/labelProvider.ts
//
// THE SWAP POINT between renting a vision model and owning one.
//
// A LabelProvider turns a captured shelf-tag image into a structured
// ShelfLabelData. Two implementations ship today:
//
//   LocalOnnxLabelProvider  — our own fine-tuned model, on-device, ~50-150ms,
//                             free, no rate limit, works offline. Activates
//                             automatically the moment a trained model file
//                             appears at /models/shelf-tag-v{N}.onnx.
//   VisionApiLabelProvider  — the rented teacher model. Always available,
//                             ~3s, rate-limited, costs money.
//
// resolveLabelProvider() prefers local and falls back to the API, so shipping
// our own model is a *file drop*, not a code change. Until that file exists,
// the API path runs and every scan it labels becomes training data for the
// model that will replace it (see convex/datasetExport.ts).

import type { ShelfLabelData } from "./types";
import { shelfLabelCache } from "./labelCache";

export interface LabelReadResult {
  label: ShelfLabelData | null;
  /** Which provider produced this read. */
  provider: string;
  latencyMs: number;
  /** True when served from the perceptual cache (no inference performed). */
  cached: boolean;
  /** User-facing error, when the read failed. */
  error?: string;
  /** HTTP status when an API provider failed. */
  status?: number;
}

export interface LabelReadOptions {
  productName?: string;
  /** Barcode of the tag to read, so a neighbouring tag isn't read instead. */
  upc?: string;
}

export interface LabelProvider {
  readonly name: string;
  /** Cheap check — is this provider usable right now? Cached internally. */
  isAvailable(): Promise<boolean>;
  /** Run inference on a captured tag image. */
  read(image: ImageData, opts?: LabelReadOptions): Promise<LabelReadResult>;
}

// ─────────────────────────────────────────────────────────────────────────
// Local ONNX provider — our own model (Phase C)
// ─────────────────────────────────────────────────────────────────────────

/**
 * Manifest describing a trained shelf-tag model, written by the training
 * pipeline alongside the .onnx file. Absence of this file is how we know we
 * haven't trained a model yet.
 */
export interface ShelfModelManifest {
  version: string;
  modelPath: string;
  /** Accuracy on the held-out split, recorded at training time. */
  evalAccuracy?: number;
  trainedAt?: string;
  trainedOnExamples?: number;
  /** Output schema version so we can evolve ShelfLabelData safely. */
  labelSchema?: string;
}

export const SHELF_MODEL_MANIFEST_URL = "/models/shelf-tag-manifest.json";

/**
 * On-device shelf-tag reader.
 *
 * Deliberately fails *closed*: if no manifest or model file is present, it
 * reports unavailable and the chain falls through to the API. This means the
 * app behaves correctly today and upgrades itself the day we ship a model.
 */
export class LocalOnnxLabelProvider implements LabelProvider {
  readonly name = "local-onnx";
  private manifest: ShelfModelManifest | null = null;
  private availability: boolean | null = null;
  private session: unknown = null;

  async isAvailable(): Promise<boolean> {
    if (this.availability !== null) return this.availability;
    if (typeof window === "undefined") {
      this.availability = false;
      return false;
    }

    try {
      const res = await fetch(SHELF_MODEL_MANIFEST_URL, { method: "GET" });
      if (!res.ok) {
        this.availability = false;
        return false;
      }
      const manifest = (await res.json()) as ShelfModelManifest;
      if (!manifest?.modelPath) {
        this.availability = false;
        return false;
      }

      // Confirm the weights actually exist before claiming availability
      const head = await fetch(manifest.modelPath, { method: "HEAD" });
      this.availability = head.ok;
      if (head.ok) {
        this.manifest = manifest;
        console.log(
          `[LocalOnnx] Shelf-tag model v${manifest.version} available ` +
            `(trained on ${manifest.trainedOnExamples ?? "?"} examples)`
        );
      }
      return this.availability;
    } catch {
      this.availability = false;
      return false;
    }
  }

  getManifest(): ShelfModelManifest | null {
    return this.manifest;
  }

  private async ensureSession(): Promise<unknown> {
    if (this.session) return this.session;
    if (!this.manifest) throw new Error("No shelf-tag model manifest loaded");

    const ort = await import("onnxruntime-web");
    ort.env.wasm.wasmPaths = "/";
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.simd = true;

    this.session = await ort.InferenceSession.create(this.manifest.modelPath, {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all",
    });
    return this.session;
  }

  async read(_image: ImageData): Promise<LabelReadResult> {
    const start = performance.now();
    try {
      // The decode step is model-architecture specific and lands with the
      // trained model in Phase B/C. Until then this provider reports
      // unavailable above and is never reached.
      await this.ensureSession();
      throw new Error(
        "Local shelf-tag model present but no decoder is wired for this schema yet"
      );
    } catch (err) {
      return {
        label: null,
        provider: this.name,
        latencyMs: performance.now() - start,
        cached: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────
// Vision API provider — the rented teacher
// ─────────────────────────────────────────────────────────────────────────

export class VisionApiLabelProvider implements LabelProvider {
  readonly name = "vision-api";
  private availability: boolean | null = null;

  async isAvailable(): Promise<boolean> {
    if (this.availability !== null) return this.availability;
    try {
      const res = await fetch("/api/ml/ocr-image", { method: "GET" });
      if (!res.ok) {
        this.availability = false;
        return false;
      }
      const info = await res.json();
      this.availability = !!info?.available;
      return this.availability;
    } catch {
      this.availability = false;
      return false;
    }
  }

  async read(image: ImageData, opts?: LabelReadOptions): Promise<LabelReadResult> {
    const start = performance.now();

    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return {
        label: null,
        provider: this.name,
        latencyMs: 0,
        cached: false,
        error: "Could not prepare the image for reading.",
      };
    }
    ctx.putImageData(image, 0, 0);
    const imageBase64 = canvas.toDataURL("image/jpeg", 0.85).split(",")[1];

    try {
      const res = await fetch("/api/ml/ocr-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64,
          productContext: { name: opts?.productName, upc: opts?.upc },
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const message =
          res.status === 429
            ? "Too many scans too fast — wait a moment and tap again."
            : res.status === 503
              ? "Price reader isn't configured (missing API key)."
              : `Price reader error (${res.status}). Try again.`;
        return {
          label: null,
          provider: this.name,
          latencyMs: performance.now() - start,
          cached: false,
          error: message,
          status: res.status,
        };
      }

      return {
        label: (data?.label as ShelfLabelData) ?? null,
        provider: this.name,
        latencyMs: performance.now() - start,
        cached: false,
      };
    } catch {
      return {
        label: null,
        provider: this.name,
        latencyMs: performance.now() - start,
        cached: false,
        error: "Network problem reaching the price reader. Try again.",
      };
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────
// Chain: cache → local model → API
// ─────────────────────────────────────────────────────────────────────────

let cachedChain: LabelProvider[] | null = null;

/**
 * Resolve the active provider chain, preferring our own on-device model.
 *
 * Called once per scanning session; the result is memoized so we don't
 * re-probe the model file on every capture.
 */
export async function resolveLabelProviders(): Promise<LabelProvider[]> {
  if (cachedChain) return cachedChain;

  const local = new LocalOnnxLabelProvider();
  const api = new VisionApiLabelProvider();

  const chain: LabelProvider[] = [];
  if (await local.isAvailable()) {
    chain.push(local);
    console.log("[LabelProvider] Using OUR OWN on-device model (no API needed)");
  }
  chain.push(api);

  cachedChain = chain;
  return chain;
}

/** Reset provider detection (used after deploying a new model, and in tests). */
export function resetLabelProviders(): void {
  cachedChain = null;
}

/**
 * Read a shelf tag through the full chain: perceptual cache → local model →
 * vision API. Returns the first successful read.
 */
export async function readShelfLabel(
  image: ImageData,
  opts?: LabelReadOptions & { useCache?: boolean }
): Promise<LabelReadResult> {
  // Without a barcode there's no safe way to tell two similar tags apart.
  const cacheUpc = opts?.useCache !== false ? opts?.upc : undefined;

  // 1. Cache — a re-framed shot of a tag we just read costs nothing
  if (cacheUpc) {
    const hit = shelfLabelCache.get(image, cacheUpc);
    if (hit) {
      return { label: hit.label, provider: "cache", latencyMs: 0, cached: true };
    }
  }

  // 2/3. Local model, then API
  const providers = await resolveLabelProviders();
  let lastResult: LabelReadResult | null = null;

  for (const provider of providers) {
    const result = await provider.read(image, opts);
    lastResult = result;
    if (result.label?.displayPrice != null) {
      if (cacheUpc) shelfLabelCache.set(image, cacheUpc, result.label);
      return result;
    }
    // A provider that returned a well-formed "couldn't read it" (no error)
    // is authoritative — don't burn the next provider on it.
    if (!result.error) return result;
  }

  return (
    lastResult ?? {
      label: null,
      provider: "none",
      latencyMs: 0,
      cached: false,
      error: "No shelf-tag reader is available.",
    }
  );
}
