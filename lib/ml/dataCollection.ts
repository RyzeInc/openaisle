// lib/ml/dataCollection.ts
//
// Production data collection pipeline
// Stores inference results + user corrections to DuckDB for training
// Builds proprietary training dataset over time

import { PriceExtractionResult } from "./visionPipeline";

/**
 * Data collection payload
 */
export interface ScanRecord {
  id: string;
  timestamp: number;
  imageBlob: Blob; // Actual image data (for reprocessing)
  detectedPrice: string;
  detectedUnit: string | null;
  detectedBasis: string | null;
  correctedPrice?: string;
  correctedUnit?: string | null;
  correctedBasis?: string | null;
  storeId: string;
  confidence: number;
  modelVersion: string;
  metrics: PriceExtractionResult["metrics"];
  rawText?: string;
  needsReview: boolean;
  createdAt: number;
}

/**
 * Lightweight data collection manager
 * Sends data to backend for persistent storage
 */
export class DataCollector {
  private static instance: DataCollector;
  private pendingUploads: ScanRecord[] = [];
  private uploadInterval: number | null = null;

  private constructor() {
    this.startPeriodicUpload();
  }

  static getInstance(): DataCollector {
    if (!DataCollector.instance) {
      DataCollector.instance = new DataCollector();
    }
    return DataCollector.instance;
  }

  /**
   * Record a scan (detected or user-corrected)
   */
  async recordScan(
    detectionResult: PriceExtractionResult,
    imageBlob: Blob,
    storeId: string,
    userCorrection?: {
      price?: string;
      unit?: string;
      basis?: string;
    }
  ): Promise<void> {
    const record: ScanRecord = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      imageBlob,
      detectedPrice: detectionResult.totalPrice,
      detectedUnit: detectionResult.unitPrice,
      detectedBasis: detectionResult.unitBasis,
      correctedPrice: userCorrection?.price,
      correctedUnit: userCorrection?.unit,
      correctedBasis: userCorrection?.basis,
      storeId,
      confidence: detectionResult.confidence,
      modelVersion: "1.0.0", // TODO: Get from model manager
      metrics: detectionResult.metrics,
      rawText: detectionResult.rawText,
      needsReview: !!(userCorrection || detectionResult.confidence < 0.7),
      createdAt: Date.now(),
    };

    this.pendingUploads.push(record);

    // Immediate upload if user corrected
    if (userCorrection) {
      await this.uploadPending();
    }
  }

  /**
   * Upload pending scans to backend
   */
  private async uploadPending(): Promise<void> {
    if (this.pendingUploads.length === 0) return;

    const toUpload = [...this.pendingUploads];
    this.pendingUploads = [];

    try {
      // Convert image blobs to base64 for transmission
      const records = await Promise.all(
        toUpload.map(async (record) => ({
          ...record,
          imageBase64: await this.blobToBase64(record.imageBlob),
          imageBlob: undefined, // Don't send the blob object
        }))
      );

      const response = await fetch("/api/ml/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records }),
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.statusText}`);
      }

      console.log(`[DataCollector] Uploaded ${records.length} scans`);
    } catch (err) {
      console.error("[DataCollector] Upload error:", err);
      // Put failed records back for retry
      this.pendingUploads.unshift(...toUpload);
    }
  }

  /**
   * Start periodic upload (every 5 minutes or when buffer is full)
   */
  private startPeriodicUpload(): void {
    this.uploadInterval = window.setInterval(async () => {
      if (this.pendingUploads.length > 0) {
        await this.uploadPending();
      }
    }, 5 * 60 * 1000); // 5 minutes
  }

  /**
   * Convert blob to base64
   */
  private blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(",")[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  /**
   * Get pending upload count
   */
  getPendingCount(): number {
    return this.pendingUploads.length;
  }

  /**
   * Force upload
   */
  async flush(): Promise<void> {
    await this.uploadPending();
  }

  /**
   * Cleanup
   */
  dispose(): void {
    if (this.uploadInterval !== null) {
      clearInterval(this.uploadInterval);
    }
  }
}

export const dataCollector = DataCollector.getInstance();
