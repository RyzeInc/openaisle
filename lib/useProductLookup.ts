/**
 * Product Lookup Hook
 * 
 * Handles the flow of:
 * 1. Check our DB first (if product exists, nothing outside is asked)
 * 2. If it's new to us, our database asks the public ones and keeps the answer
 * 3. Return product data, "not found", or "error" when nobody could be asked
 */

import { useState, useCallback } from "react";
import { useConvex, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { normalizeBarcode } from "@/lib/barcodeUtils";
import { reportProblem } from "@/lib/reportProblem";
import { withTimeout } from "@/lib/withTimeout";

// ============================================
// TYPES
// ============================================

export interface LookedUpProduct {
  id: string;
  upc: string;
  name: string;
  brand?: string;
  sizeText?: string;
  imageUrl?: string;
  imageUrlSmall?: string;
  categories?: string[];
  isUSProduct?: boolean;
  moderationStatus?: "pending" | "approved" | "rejected";
  source: "database" | "openfoodfacts" | "upcitemdb";
}

export interface ProductLookupState {
  status: "idle" | "loading" | "found" | "not_found" | "error";
  product: LookedUpProduct | null;
  requiresManualEntry: boolean;
  isPending: boolean; // Awaiting moderation
  error: string | null;
}

// ============================================
// HOOK
// ============================================

export function useProductLookup() {
  const [state, setState] = useState<ProductLookupState>({
    status: "idle",
    product: null,
    requiresManualEntry: false,
    isPending: false,
    error: null,
  });

  const convex = useConvex();
  const lookupBarcodeAction = useAction(api.offApi.lookupBarcode);

  /**
   * Look up a product by barcode.
   * First checks our DB, then falls back to Open Food Facts via Convex action.
   */
  const lookupProduct = useCallback(
    async (barcode: string): Promise<ProductLookupState> => {
      setState({
        status: "loading",
        product: null,
        requiresManualEntry: false,
        isPending: false,
        error: null,
      });

      // Normalize to the 13-digit form used as the canonical DB key. Price
      // observations already save under this key — looking products up by the
      // raw scanned value meant a UPC-A product cached from OFF (13-digit)
      // was never found again, so every rescan re-hit the network AND price
      // rows could key to a different UPC than the product row.
      const normalized = normalizeBarcode(barcode);

      try {
        // Step 1: Check our database first (normalized key, then raw for
        // backward compatibility with rows written before this fix).
        let dbResult = await withTimeout(convex.query(api.products.lookupByUpc, { upc: normalized }), 10_000);
        if (!dbResult.found && normalized !== barcode) {
          dbResult = await withTimeout(convex.query(api.products.lookupByUpc, { upc: barcode }), 10_000);
        }

        if (dbResult.found && dbResult.product) {
          // Product exists in our DB - use it directly, skip OFF API
          const product = dbResult.product;
          const newState: ProductLookupState = {
            status: "found",
            product: {
              id: product._id,
              upc: product.upc,
              name: product.name,
              brand: product.brand,
              sizeText: product.sizeText,
              imageUrl: product.imageUrl,
              imageUrlSmall: product.imageUrlSmall,
              categories: product.categories,
              isUSProduct: product.isUSProduct,
              moderationStatus: product.moderationStatus,
              source: "database",
            },
            requiresManualEntry: false,
            isPending: dbResult.isPending ?? false,
            error: null,
          };
          setState(newState);
          return newState;
        }

        // Step 2: New to us, so our database asks the public ones.
        const offData = await withTimeout(lookupBarcodeAction({ barcode }), 25_000);
        // Not the same as "nobody lists it": asking again may well work.
        if (offData.error && !offData.product) throw new Error(offData.error);

        if (!offData.found || !offData.product) {
          // Product not found in OFF - prompt for manual entry
          const newState: ProductLookupState = {
            status: "not_found",
            product: null,
            requiresManualEntry: true,
            isPending: false,
            error: null,
          };
          setState(newState);
          return newState;
        }

        const offProduct = offData.product;
        // Return the product
        const newState: ProductLookupState = {
          status: "found",
          product: {
            id: offData.productId ?? "",
            upc: normalizeBarcode(offProduct.upc) || offProduct.upc,
            name: offProduct.name,
            brand: offProduct.brand,
            sizeText: offProduct.sizeText,
            imageUrl: offProduct.imageUrls.front,
            imageUrlSmall: offProduct.imageUrls.frontSmall,
            categories: offProduct.categories,
            isUSProduct: offProduct.isUSProduct,
            source: offData.source === "upcitemdb" ? "upcitemdb" : "openfoodfacts",
          },
          requiresManualEntry: false,
          isPending: false,
          error: null,
        };
        setState(newState);
        return newState;

      } catch (error) {
        console.error("Product lookup error:", error);
        reportProblem(navigator.onLine ? "lookup-failed" : "no-signal", "shelf tag barcode", `${normalized}: ${error}`);
        const newState: ProductLookupState = {
          status: "error",
          product: null,
          requiresManualEntry: true,
          isPending: false,
          error: error instanceof Error ? error.message : "Unknown error",
        };
        setState(newState);
        return newState;
      }
    },
    [convex, lookupBarcodeAction]
  );

  /**
   * Reset the lookup state
   */
  const reset = useCallback(() => {
    setState({
      status: "idle",
      product: null,
      requiresManualEntry: false,
      isPending: false,
      error: null,
    });
  }, []);

  return {
    ...state,
    lookupProduct,
    reset,
  };
}
