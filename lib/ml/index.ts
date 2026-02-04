// lib/ml/index.ts
// Unified ML module exports

export { ModelManager, modelManager } from "./modelManager";
export type { ModelMetadata, ModelRegistry, InferenceMetrics } from "./modelManager";

export { VisionPipeline, visionPipeline } from "./visionPipeline";
export type { PriceExtractionResult } from "./visionPipeline";

export { DataCollector, dataCollector } from "./dataCollection";
export type { ScanRecord } from "./dataCollection";
