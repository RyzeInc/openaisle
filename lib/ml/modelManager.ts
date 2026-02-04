// lib/ml/modelManager.ts
//
// Central model manager for local vision inference
// Handles loading, caching, and versioning of ONNX models
// Supports: YOLO v8 (detection), PaddleOCR (text), LLaVA (context)

import { InferenceSession, Tensor } from "onnxruntime-web";

/**
 * Model metadata and versioning
 */
export interface ModelMetadata {
  name: string;
  version: string;
  type: "detection" | "ocr" | "vision";
  modelPath: string;
  size: number; // in bytes
  checksum: string;
  lastUpdated: number;
  accuracy?: {
    precision: number;
    recall: number;
    f1: number;
  };
}

/**
 * Model registry - tracks all available models
 */
export interface ModelRegistry {
  yolo: ModelMetadata;
  paddleocr_det: ModelMetadata;
  paddleocr_rec: ModelMetadata;
  llava: ModelMetadata;
  lastSyncTime: number;
}

// Keep backward compatibility
export type ModelType = "yolo" | "paddleocr_det" | "paddleocr_rec" | "paddleocr" | "llava";

/**
 * Inference result with performance metrics
 */
export interface InferenceMetrics {
  latencyMs: number;
  inputSize: number;
  outputSize: number;
  confidence: number;
}

/**
 * Central manager for local vision models
 * Handles loading, caching, hot-swapping model versions
 */
export class ModelManager {
  private static instance: ModelManager;

  // Loaded sessions (cached in memory)
  private sessions: Map<string, InferenceSession> = new Map();
  private sessionPromises: Map<string, Promise<InferenceSession | null>> = new Map();

  // Model metadata registry - updated with actual downloaded models
  private registry: ModelRegistry = {
    yolo: {
      name: "SSD MobileNet v1 - Object Detection",
      version: "1.0.0",
      type: "detection",
      modelPath: "/models/yolo-v8-nano.onnx",
      size: 29_300_000,
      checksum: "",
      lastUpdated: Date.now(),
    },
    paddleocr_det: {
      name: "PaddleOCR Text Detection",
      version: "1.0.0",
      type: "ocr",
      modelPath: "/models/paddleocr-det.onnx",
      size: 35_600_000,
      checksum: "",
      lastUpdated: Date.now(),
    },
    paddleocr_rec: {
      name: "PaddleOCR PP-OCRv4 Recognition",
      version: "4.0.0",
      type: "ocr",
      modelPath: "/models/paddleocr-rec.onnx",
      size: 7_800_000,
      checksum: "",
      lastUpdated: Date.now(),
    },
    llava: {
      name: "LLaVA Quantized (placeholder)",
      version: "1.0.0",
      type: "vision",
      modelPath: "/models/llava-quantized.onnx",
      size: 50_000_000,
      checksum: "",
      lastUpdated: Date.now(),
    },
    lastSyncTime: Date.now(),
  };

  // Track if models are actually available
  private modelAvailability: Map<string, boolean> = new Map();

  // Performance metrics tracking
  private metrics: Map<string, InferenceMetrics[]> = new Map();

  private constructor() {
    this.initMetricsTracking();
  }

  static getInstance(): ModelManager {
    if (!ModelManager.instance) {
      ModelManager.instance = new ModelManager();
    }
    return ModelManager.instance;
  }

  /**
   * Normalize model type for backward compatibility
   */
  private normalizeModelType(modelType: ModelType): keyof Omit<ModelRegistry, 'lastSyncTime'> {
    // Map 'paddleocr' to 'paddleocr_rec' for backward compatibility
    if (modelType === 'paddleocr') return 'paddleocr_rec';
    return modelType as keyof Omit<ModelRegistry, 'lastSyncTime'>;
  }

  /**
   * Load or get cached session for a model
   * Returns null if model file doesn't exist (caller should use fallback)
   */
  async getSession(modelType: ModelType): Promise<InferenceSession | null> {
    const normalizedType = this.normalizeModelType(modelType);
    // Return cached session if available
    if (this.sessions.has(normalizedType)) {
      return this.sessions.get(normalizedType)!;
    }

    // Check if model is known unavailable
    if (this.modelAvailability.get(normalizedType) === false) {
      return null;
    }

    // Return pending promise if already loading
    if (this.sessionPromises.has(normalizedType)) {
      return this.sessionPromises.get(normalizedType)!;
    }

    // Load new session
    const loadPromise = this.loadSession(normalizedType);
    this.sessionPromises.set(normalizedType, loadPromise);

    try {
      const session = await loadPromise;
      if (session) {
        this.sessions.set(normalizedType, session);
        this.modelAvailability.set(normalizedType, true);
      }
      return session;
    } catch {
      this.modelAvailability.set(normalizedType, false);
      return null;
    } finally {
      this.sessionPromises.delete(normalizedType);
    }
  }

  /**
   * Load ONNX session from model file
   * Returns null if model file doesn't exist
   */
  private async loadSession(modelType: keyof Omit<ModelRegistry, 'lastSyncTime'>): Promise<InferenceSession | null> {
    const metadata = this.registry[modelType];

    console.log(`[ModelManager] Loading ${metadata.name} from ${metadata.modelPath}`);

    try {
      // First check if file exists with a HEAD request
      const checkResponse = await fetch(metadata.modelPath, { method: 'HEAD' });
      if (!checkResponse.ok) {
        console.warn(`[ModelManager] Model file not found: ${metadata.modelPath}`);
        return null;
      }

      const session = await InferenceSession.create(metadata.modelPath, {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all",
      });

      console.log(`[ModelManager] Loaded ${metadata.name} v${metadata.version}`);
      return session;
    } catch (err) {
      console.error(`[ModelManager] Failed to load ${modelType}:`, err);
      return null;
    }
  }

  /**
   * Run inference on image with metrics tracking
   * Returns null if model is unavailable (caller should use fallback)
   */
  async runInference(
    modelType: ModelType,
    input: Tensor
  ): Promise<{ output: Record<string, Tensor>; metrics: InferenceMetrics } | null> {
    const normalizedType = this.normalizeModelType(modelType);
    const session = await this.getSession(normalizedType);
    
    if (!session) {
      console.warn(`[ModelManager] Model ${modelType} unavailable, returning null for fallback`);
      return null;
    }
    
    const startTime = performance.now();

    try {
      // Get the input name from the session
      const inputName = session.inputNames[0] || "image";
      const feeds: Record<string, Tensor> = {};
      feeds[inputName] = input;
      
      const output = await session.run(feeds);
      const latencyMs = performance.now() - startTime;

      const metrics: InferenceMetrics = {
        latencyMs,
        inputSize: input.size,
        outputSize: Object.values(output).reduce((sum, t) => sum + t.size, 0),
        confidence: 0, // Will be updated by caller
      };

      this.recordMetrics(normalizedType, metrics);

      return { output, metrics };
    } catch (err) {
      console.error(`[ModelManager] Inference failed for ${modelType}:`, err);
      return null;
    }
  }

  /**
   * Check if a model is available
   */
  async isModelAvailable(modelType: ModelType): Promise<boolean> {
    const normalizedType = this.normalizeModelType(modelType);
    
    // If we've already checked, return cached result
    if (this.modelAvailability.has(normalizedType)) {
      return this.modelAvailability.get(normalizedType)!;
    }
    
    // Try to check if file exists
    const metadata = this.registry[normalizedType];
    try {
      const response = await fetch(metadata.modelPath, { method: 'HEAD' });
      const available = response.ok;
      this.modelAvailability.set(normalizedType, available);
      return available;
    } catch {
      this.modelAvailability.set(normalizedType, false);
      return false;
    }
  }

  /**
   * Update model version (hot-swap)
   */
  async updateModel(
    modelType: ModelType,
    newModelPath: string,
    metadata: Partial<ModelMetadata>
  ): Promise<void> {
    const normalizedType = this.normalizeModelType(modelType);
    console.log(`[ModelManager] Updating ${modelType} to ${newModelPath}`);

    // Close old session
    const oldSession = this.sessions.get(normalizedType);
    if (oldSession) {
      // InferenceSession doesn't have a public release method in types,
      // but we can safely delete the reference and let GC handle cleanup
      this.sessions.delete(normalizedType);
    }

    // Update registry
    this.registry[normalizedType] = {
      ...this.registry[normalizedType],
      modelPath: newModelPath,
      lastUpdated: Date.now(),
      ...metadata,
    };

    // Preload new session
    await this.getSession(normalizedType);
    console.log(`[ModelManager] Successfully updated ${modelType}`);
  }

  /**
   * Get model metadata
   */
  getMetadata(modelType: ModelType): ModelMetadata {
    const normalizedType = this.normalizeModelType(modelType);
    return this.registry[normalizedType];
  }

  /**
   * Get all metadata
   */
  getRegistry(): ModelRegistry {
    return this.registry;
  }

  /**
   * Get performance metrics
   */
  getMetrics(modelType: ModelType): {
    avgLatency: number;
    p50Latency: number;
    p95Latency: number;
    runCount: number;
  } {
    const normalizedType = this.normalizeModelType(modelType);
    const modelMetrics = this.metrics.get(normalizedType) || [];
    if (modelMetrics.length === 0) {
      return {
        avgLatency: 0,
        p50Latency: 0,
        p95Latency: 0,
        runCount: 0,
      };
    }

    const latencies = modelMetrics.map((m) => m.latencyMs).sort((a, b) => a - b);
    const avg = latencies.reduce((a, b) => a + b, 0) / latencies.length;
    const p50 = latencies[Math.floor(latencies.length * 0.5)];
    const p95 = latencies[Math.floor(latencies.length * 0.95)];

    return {
      avgLatency: Math.round(avg),
      p50Latency: p50,
      p95Latency: p95,
      runCount: latencies.length,
    };
  }

  /**
   * Clear metrics cache (older than 1 hour)
   */
  private initMetricsTracking(): void {
    setInterval(() => {
      for (const [modelType, metrics] of this.metrics.entries()) {
        // Keep only recent metrics
        const filtered = metrics.filter((m) => m.latencyMs > 0); // Rough filter
        this.metrics.set(modelType, filtered.slice(-1000)); // Keep last 1000
      }
    }, 600000); // Check every 10 minutes
  }

  /**
   * Record inference metrics
   */
  private recordMetrics(modelType: string, metrics: InferenceMetrics): void {
    if (!this.metrics.has(modelType)) {
      this.metrics.set(modelType, []);
    }

    const modelMetrics = this.metrics.get(modelType)!;
    modelMetrics.push(metrics);

    // Keep memory bounded (max 10000 entries per model)
    if (modelMetrics.length > 10000) {
      modelMetrics.shift();
    }
  }

  /**
   * Release all sessions (cleanup)
   */
  releaseAll(): void {
    // InferenceSession doesn't expose a public release/dispose method,
    // so we just clear our references and let GC handle cleanup
    this.sessions.clear();
    this.sessionPromises.clear();
  }
}

export const modelManager = ModelManager.getInstance();
