/**
 * Product Lookup Hook
 * 
 * Handles the flow of:
 * 1. Check our DB first (if product exists, skip OFF)
 * 2. If not found in DB, fetch from Open Food Facts via Convex action
 * 3. Cache OFF data in our DB
 * 4. Return product data or "not found" state
 */

import { useState, useCallback } from "react";
import { useMutation, useConvex, useAction, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { normalizeBarcode } from "@/lib/barcodeUtils";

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
  source: "database" | "openfoodfacts";
}

export interface ProductLookupState {
  status: "idle" | "loading" | "found" | "not_found" | "error";
  product: LookedUpProduct | null;
  requiresManualEntry: boolean;
  isPending: boolean; // Awaiting moderation
  error: string | null;
}

// ============================================
// OFF API RESPONSE TYPE - Reserved for future use
/*
interface OFFApiResponse {
  found: boolean;
  source: string;
  error?: string;
  product?: {
    upc: string;
    name: string;
    brand?: string;
    sizeText?: string;
    servingSize?: string;
    productType: "food" | "beauty" | "petfood" | "products" | "other";
    categories?: string[];
    imageUrls: {
      front?: string;
      frontSmall?: string;
      frontThumb?: string;
      ingredients?: string;
      nutrition?: string;
    };
    nutrition?: {
      calories100g?: number;
      caloriesServing?: number;
      fat100g?: number;
      fatServing?: number;
      saturatedFat100g?: number;
      saturatedFatServing?: number;
      carbs100g?: number;
      carbsServing?: number;
      sugars100g?: number;
      sugarsServing?: number;
      fiber100g?: number;
      fiberServing?: number;
      protein100g?: number;
      proteinServing?: number;
      sodium100g?: number;
      sodiumServing?: number;
    };
    nutriscoreGrade?: string;
    nutriscoreScore?: number;
    novaGroup?: number;
    ingredientsText?: string;
    allergens?: string[];
    traces?: string[];
    offLastModifiedT: number;
    offCreatedT?: number;
    offCompleteness?: number;
    isUSProduct: boolean;
  };
}
*/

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
  const upsertFromOFF = useMutation(api.products.upsertFromOFF);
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
        console.log(`[ProductLookup] Looking up barcode: ${barcode} (normalized: ${normalized})`);
        let dbResult = await convex.query(api.products.lookupByUpc, { upc: normalized });
        if (!dbResult.found && normalized !== barcode) {
          dbResult = await convex.query(api.products.lookupByUpc, { upc: barcode });
        }
        console.log(`[ProductLookup] DB result:`, dbResult);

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

        // Step 2: Not in our DB - fetch from Open Food Facts via Convex action
        // This runs on Convex servers, not the client or Next.js server
        console.log(`[ProductLookup] Fetching from OFF API via Convex action`);
        const offData = await lookupBarcodeAction({ barcode });
        console.log(`[ProductLookup] OFF API data:`, offData);

        if (offData.error) {
          // API error or timeout - still return not found to allow manual entry
          const newState: ProductLookupState = {
            status: "not_found",
            product: null,
            requiresManualEntry: true,
            isPending: false,
            error: offData.error,
          };
          setState(newState);
          return newState;
        }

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

        // Step 3: Found in OFF - cache it in our database
        const offProduct = offData.product;
        
        const cacheResult = await upsertFromOFF({
          // Store under the canonical normalized key so the next scan of this
          // product is a local cache hit instead of another OFF round trip.
          upc: normalizeBarcode(offProduct.upc) || offProduct.upc,
          name: offProduct.name,
          brand: offProduct.brand,
          sizeText: offProduct.sizeText,
          servingSize: offProduct.servingSize,
          productType: offProduct.productType,
          categories: offProduct.categories,
          imageUrl: offProduct.imageUrls.front,
          imageUrlSmall: offProduct.imageUrls.frontSmall,
          imageUrlOriginal: offProduct.imageUrls.front, // Store original URL
          imageIngredientsUrl: offProduct.imageUrls.ingredients,
          imageNutritionUrl: offProduct.imageUrls.nutrition,
          nutrition: offProduct.nutrition,
          nutriscoreGrade: offProduct.nutriscoreGrade,
          nutriscoreScore: offProduct.nutriscoreScore,
          novaGroup: offProduct.novaGroup,
          ingredientsText: offProduct.ingredientsText,
          allergens: offProduct.allergens,
          traces: offProduct.traces,
          offLastModifiedT: offProduct.offLastModifiedT,
          offCreatedT: offProduct.offCreatedT,
          offCompleteness: offProduct.offCompleteness,
          isUSProduct: offProduct.isUSProduct,
        });

        // Return the product
        const newState: ProductLookupState = {
          status: "found",
          product: {
            id: cacheResult.productId,
            upc: normalizeBarcode(offProduct.upc) || offProduct.upc,
            name: offProduct.name,
            brand: offProduct.brand,
            sizeText: offProduct.sizeText,
            imageUrl: offProduct.imageUrls.front,
            imageUrlSmall: offProduct.imageUrls.frontSmall,
            categories: offProduct.categories,
            isUSProduct: offProduct.isUSProduct,
            source: "openfoodfacts",
          },
          requiresManualEntry: false,
          isPending: false,
          error: null,
        };
        setState(newState);
        return newState;

      } catch (error) {
        console.error("Product lookup error:", error);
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
    [convex, upsertFromOFF, lookupBarcodeAction]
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

/**
 * Hook to check if product exists in our database (real-time)
 */
export function useProductFromDB(upc: string | null) {
  const result = useQuery(
    api.products.lookupByUpc,
    upc ? { upc } : "skip"
  );
  
  return result;
}
