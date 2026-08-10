// lib/receipt/memoryProvider.ts
//
// Wires the framework-free ShorthandMemoryProvider interface to Convex.
// Keeping this separate means productMatcher.ts stays unit-testable with a
// plain in-memory fake, and the learning loop can be swapped for a local
// SQLite/IndexedDB store later without touching matcher logic.

import type { ConvexReactClient } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { MemoryHit, ShorthandMemoryProvider } from "./productMatcher";

export const GLOBAL_CHAIN_KEY = "__global__";

/**
 * Convex-backed learned memory.
 *
 * @param convex    A ConvexReactClient (from `useConvex()`).
 * @param chainKey  Store chain id, so knowledge is scoped per chain. Falls
 *                  back to global knowledge when omitted.
 */
export function createConvexMemoryProvider(
  convex: Pick<ConvexReactClient, "query" | "mutation">,
  chainKey?: string
): ShorthandMemoryProvider {
  return {
    async lookupBatch(normalized: string[]): Promise<Record<string, MemoryHit>> {
      if (normalized.length === 0) return {};
      const res = await convex.query(api.shorthandMemory.lookupBatch, {
        normalized,
        chainKey: chainKey || GLOBAL_CHAIN_KEY,
      });
      return (res ?? {}) as Record<string, MemoryHit>;
    },

    async recordConfirmation(params) {
      await convex.mutation(api.shorthandMemory.recordConfirmation, {
        normalized: params.normalized,
        rawText: params.rawText,
        upc: params.upc,
        displayName: params.displayName,
        source: params.source,
        chainKey: chainKey || GLOBAL_CHAIN_KEY,
      });
    },

    async recordRejection(params) {
      await convex.mutation(api.shorthandMemory.recordRejection, {
        normalized: params.normalized,
        rejectedUpc: params.rejectedUpc,
        chainKey: chainKey || GLOBAL_CHAIN_KEY,
      });
    },
  };
}

/**
 * In-memory provider — used by tests and as an offline fallback so receipt
 * matching still benefits from within-session repetition when Convex is
 * unreachable (a 40-line receipt often repeats the same product).
 */
export function createLocalMemoryProvider(
  seed?: Record<string, MemoryHit>
): ShorthandMemoryProvider & { dump(): Record<string, MemoryHit> } {
  const store = new Map<string, MemoryHit>(Object.entries(seed ?? {}));

  return {
    async lookupBatch(normalized: string[]) {
      const out: Record<string, MemoryHit> = {};
      for (const key of normalized) {
        const hit = store.get(key);
        if (hit) out[key] = hit;
      }
      return out;
    },

    async recordConfirmation(params) {
      const existing = store.get(params.normalized);
      const confirmCount = existing && existing.upc === params.upc ? existing.confirmCount + 1 : 1;
      store.set(params.normalized, {
        upc: params.upc,
        displayName: params.displayName,
        confirmCount,
        confidenceScore: confirmCount >= 2 ? 0.92 : 0.85,
        confidenceLevel: "high",
        scope: "chain",
      });
    },

    async recordRejection(params) {
      const existing = store.get(params.normalized);
      if (!existing) return;
      if (params.rejectedUpc && existing.upc !== params.rejectedUpc) return;
      store.delete(params.normalized);
    },

    dump() {
      return Object.fromEntries(store.entries());
    },
  };
}
