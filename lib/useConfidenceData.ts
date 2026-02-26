/**
 * useConfidenceData.ts
 * 
 * Hook for fetching price confidence scores and dispute data
 * from the API endpoints.
 */

import { useEffect, useState } from "react";

export interface ConfidenceData {
  confidence: number; // 0-1
  message?: string;
  reasonCounts?: {
    photoVerified: number;
    corroborations: number;
    fresh: boolean;
    highRepObservers: number;
  };
  lastUpdated?: number;
}

export interface DisputeData {
  count: number;
}

interface UseConfidenceDataProps {
  productId?: string;
  storeId?: string;
  enabled?: boolean;
}

/**
 * Fetch confidence score for a product-store pair
 */
export function useConfidence({
  productId,
  storeId,
  enabled = true,
}: UseConfidenceDataProps) {
  const [data, setData] = useState<ConfidenceData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !productId || !storeId) {
      setData(null);
      setLoading(false);
      return;
    }

    let isMounted = true;

    const fetchConfidence = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(
          `/api/prices/confidence?productId=${encodeURIComponent(productId)}&storeId=${encodeURIComponent(storeId)}`
        );

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: Failed to fetch confidence`);
        }

        const json = await response.json();

        if (!json.success) {
          throw new Error(json.error || "Unknown error");
        }

        if (isMounted) {
          setData({
            confidence: json.confidence ?? 0.5,
            message: json.message,
            reasonCounts: json.reasonCounts,
            lastUpdated: json.lastUpdated,
          });
        }
      } catch (err) {
        if (isMounted) {
          console.warn(`[useConfidence] Error fetching confidence for ${productId}:`, err);
          setError(err instanceof Error ? err : new Error(String(err)));
          // Fallback to medium confidence on error
          setData({
            confidence: 0.5,
            message: "Could not load confidence data",
          });
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchConfidence();

    return () => {
      isMounted = false;
    };
  }, [productId, storeId, enabled]);

  return { data, loading, error };
}

/**
 * Fetch disputes for a product-store pair
 */
export function useDisputes({
  productId,
  storeId,
  enabled = true,
}: UseConfidenceDataProps) {
  const [data, setData] = useState<DisputeData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !productId || !storeId) {
      setData(null);
      setLoading(false);
      return;
    }

    let isMounted = true;

    const fetchDisputes = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(
          `/api/disputes?productId=${encodeURIComponent(productId)}&storeId=${encodeURIComponent(storeId)}`
        );

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: Failed to fetch disputes`);
        }

        const json = await response.json();

        if (!json.success) {
          throw new Error(json.error || "Unknown error");
        }

        if (isMounted) {
          setData({
            count: json.count ?? 0,
          });
        }
      } catch (err) {
        if (isMounted) {
          console.warn(`[useDisputes] Error fetching disputes for ${productId}:`, err);
          setError(err instanceof Error ? err : new Error(String(err)));
          // Fallback to no disputes on error
          setData({ count: 0 });
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchDisputes();

    return () => {
      isMounted = false;
    };
  }, [productId, storeId, enabled]);

  return { data, loading, error };
}

/**
 * Fetch both confidence and disputes in parallel
 */
export function useConfidenceAndDisputes({
  productId,
  storeId,
  enabled = true,
}: UseConfidenceDataProps) {
  const confidence = useConfidence({ productId, storeId, enabled });
  const disputes = useDisputes({ productId, storeId, enabled });

  return {
    confidence: confidence.data,
    disputes: disputes.data,
    loading: confidence.loading || disputes.loading,
    error: confidence.error || disputes.error,
  };
}
