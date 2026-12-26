"use client";

import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useOwnerKey } from "@/lib/useOwnerKey";
import { useToast } from "@/components/ui/toast";
import { ArrowLeft, Heart, Share2, AlertTriangle } from "lucide-react";
import { SkeletonProductDetail } from "@/components/ui/skeleton";
import { ProductImage, ProductImageGallery } from "@/components/ui/product-image";
import { UnitPriceDisplay } from "@/components/ui/unit-price";
import { ConfidenceBadge, DisputeBadge } from "@/components/prices";
import { DisputeWarning } from "@/components/disputes";
import { useMemo, useState, useCallback } from "react";
import type { PricedWithDeal } from "@/lib/deal";
import { DealLine } from "@/components/ui/deal-line";
import { DataCredit } from "@/components/find/DataCredit";

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { ownerKey, ready } = useOwnerKey();
  const { addToast } = useToast();
  
  const productId = params.id as string;
  
  // Fetch product data
  const product = useQuery(api.products.getProductById, {
    productId: productId as Id<"products">,
  });
  
  // Fetch price observations for this product across stores
  const priceObservations = useQuery(api.products.getPriceObservationsForProduct, {
    productId: productId as Id<"products">,
  });
  
  // Fetch stores (only visible locations)
  const stores = useQuery(api.stores.listVisibleStoreLocations, {});
  
  // Basket mutations
  const addItem = useMutation(api.baskets.addItem);
  
  // Local state
  const [quantity, setQuantity] = useState(1);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [isWishlisted, setIsWishlisted] = useState(false);
  
  // Map stores by ID (filter out hidden stores)
  const storeById = useMemo(() => {
    const map = new Map<string, { name: string; chainName: string }>();
    for (const store of stores ?? []) {
      // Only include visible stores
      if (store.hidden !== true) {
        map.set(store._id, { name: store.name, chainName: store.chainName });
      }
    }
    return map;
  }, [stores]);
  
  // Build price comparison data
  const storePrices = useMemo(() => {
    if (!priceObservations) return [];
    
    // Group by store, take most recent observation
    const byStore = new Map<string, {
      storeId: string;
      storeName: string;
      chainName: string;
      priceCents: number;
      observedAt: number;
    } & PricedWithDeal>();
    
    for (const obs of priceObservations) {
      const existing = byStore.get(obs.storeId);
      if (!existing || obs.observedAt > existing.observedAt) {
        const store = storeById.get(obs.storeId);
        if (store) {
          byStore.set(obs.storeId, {
            storeId: obs.storeId,
            storeName: store.name,
            chainName: store.chainName,
            priceCents: obs.priceCents,
            priceBasis: obs.priceBasis,
            promotionText: obs.promotionText,
            promotionEffectiveCents: obs.promotionEffectiveCents,
            promotion: obs.promotion,
            observedAt: obs.observedAt,
          });
        }
      }
    }
    
    return Array.from(byStore.values()).sort((a, b) => a.priceCents - b.priceCents);
  }, [priceObservations, storeById]);
  
  // Get cheapest and current selected price
  const cheapestPrice = storePrices[0]?.priceCents;
  const selectedPrice = selectedStoreId 
    ? storePrices.find(s => s.storeId === selectedStoreId)?.priceCents ?? cheapestPrice
    : cheapestPrice;
  
  const selectedStorePrice = storePrices.find((s) => s.storeId === selectedStoreId) ?? storePrices[0];

  const formatPrice = (cents?: number) => {
    if (cents === undefined) return "$--";
    return `$${(cents / 100).toFixed(2)}`;
  };
  
  const handleAddToBasket = useCallback(async () => {
    if (!ready || !product) return;

    try {
      await addItem({
        ownerKey,
        productId: productId as Id<"products">,
        quantity,
      });
      
      addToast({
        type: "success",
        title: `Added ${quantity} to basket`,
        message: product.name,
      });
    } catch (error) {
      console.error("Failed to add to basket:", error);
      addToast({
        type: "error",
        title: "Couldn't add to basket",
        message: "Please try again",
      });
    }
  }, [ready, ownerKey, product, productId, quantity, addItem, addToast]);
  
  const handleShare = async () => {
    if (!product) return;
    
    try {
      await navigator.share({
        title: product.name,
        text: `Check out ${product.name} on OpenAisle`,
        url: window.location.href,
      });
    } catch (_error) {
      // Fallback to clipboard
      await navigator.clipboard.writeText(window.location.href);
      addToast({
        type: "success",
        title: "Link copied",
      });
    }
  };
  
  if (product === undefined) {
    return (
      <div className="app-shell bg-white overflow-auto pb-safe">
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm px-4 py-3 border-b border-zinc-100">
          <button
            type="button"
            onClick={() => router.back()}
            className="size-10 flex items-center justify-center rounded-full hover:bg-zinc-100"
          >
            <ArrowLeft className="size-6" />
          </button>
        </header>
        <SkeletonProductDetail className="p-4" />
      </div>
    );
  }
  
  if (product === null) {
    return (
      <div className="app-shell bg-white flex flex-col items-center justify-center p-4">
        <AlertTriangle className="size-12 text-amber-500 mb-4" />
        <h1 className="text-xl font-semibold text-zinc-900 mb-2">Product Not Found</h1>
        <p className="text-zinc-500 mb-6">This product may have been removed.</p>
        <button
          type="button"
          onClick={() => router.back()}
          className="px-6 py-2 rounded-xl bg-emerald-500 text-white font-medium"
        >
          Go Back
        </button>
      </div>
    );
  }
  
  // Build image gallery
  const images = product.imageUrl 
    ? [{ src: product.imageUrl, alt: product.name }] 
    : [];
  
  // Parse size for unit price
  const productSize = product.size ? parseSize(product.size) : null;
  
  return (
    <div className="app-shell bg-white overflow-auto pb-32">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm px-4 py-3 border-b border-zinc-100 flex items-center justify-between">
        <button
          type="button"
          onClick={() => router.back()}
          className="size-10 flex items-center justify-center rounded-full hover:bg-zinc-100"
        >
          <ArrowLeft className="size-6" />
        </button>
        
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsWishlisted(!isWishlisted)}
            className={`size-10 flex items-center justify-center rounded-full transition-colors ${
              isWishlisted ? "bg-red-50 text-red-500" : "hover:bg-zinc-100 text-zinc-600"
            }`}
          >
            <Heart className={`size-5 ${isWishlisted ? "fill-current" : ""}`} />
          </button>
          
          <button
            type="button"
            onClick={handleShare}
            className="size-10 flex items-center justify-center rounded-full hover:bg-zinc-100 text-zinc-600"
          >
            <Share2 className="size-5" />
          </button>
        </div>
      </header>
      
      {/* Image Gallery */}
      {images.length > 0 ? (
        <ProductImageGallery images={images} />
      ) : (
        <div className="aspect-square bg-zinc-100 flex items-center justify-center">
          <ProductImage src={null} alt={product.name} size="xl" />
        </div>
      )}
      
      {/* Product Info */}
      <div className="px-4 pt-4 space-y-4">
        {/* Brand */}
        {product.brand && (
          <span className="text-sm font-medium text-emerald-600 uppercase tracking-wide">
            {product.brand}
          </span>
        )}
        
        {/* Name */}
        <h1 className="text-xl font-bold text-zinc-900 leading-tight">
          {product.name}
        </h1>
        
        {/* Size & Unit Price */}
        {product.size && (
          <div className="flex items-center gap-3 text-sm text-zinc-500">
            <span>{product.size}</span>
            {productSize && selectedPrice && (
              <>
                <span>·</span>
                <UnitPriceDisplay
                  priceCents={selectedPrice}
                  size={productSize}
                  variant="compact"
                />
              </>
            )}
          </div>
        )}
        
        {/* Price */}
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-bold text-zinc-900">
            {formatPrice(selectedPrice)}
          </span>
          {storePrices.length > 1 && (
            <span className="text-sm text-zinc-500">
              from {storePrices.length} stores
            </span>
          )}
        </div>
        {selectedStorePrice && <DealLine price={selectedStorePrice} />}
      </div>
      
      {/* Store Price Comparison */}
      {storePrices.length > 0 && (
        <div className="px-4 pt-6">
          <h2 className="font-semibold text-zinc-900 mb-3">Compare Prices</h2>
          <div className="space-y-2">
            {storePrices.map((storePrice, index) => {
              const isSelected = selectedStoreId === storePrice.storeId || 
                (!selectedStoreId && index === 0);
              const isCheapest = index === 0;
              
              return (
                <button
                  key={storePrice.storeId}
                  type="button"
                  onClick={() => setSelectedStoreId(storePrice.storeId)}
                  className={`w-full flex items-center justify-between p-4 rounded-xl transition-all ${
                    isSelected
                      ? "bg-emerald-50 border-2 border-emerald-500"
                      : "bg-zinc-50 border border-zinc-200 hover:border-zinc-300"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`size-8 rounded-full flex items-center justify-center text-xs font-bold ${
                      isCheapest && !isSelected
                        ? "bg-green-100 text-green-700"
                        : isSelected
                          ? "bg-emerald-500 text-white"
                          : "bg-zinc-200 text-zinc-600"
                    }`}>
                      {index + 1}
                    </div>
                    <div className="text-left">
                      <div className={`font-medium ${isSelected ? "text-emerald-900" : "text-zinc-900"}`}>
                        {storePrice.storeName}
                      </div>
                      <div className="text-xs text-zinc-500">
                        {storePrice.chainName}
                      </div>
                    </div>
                  </div>
                  
                  <div className="text-right space-y-2">
                    <div className={`font-bold ${isSelected ? "text-emerald-700" : "text-zinc-900"}`}>
                      {formatPrice(storePrice.priceCents)}
                    </div>
                    <DealLine price={storePrice} className="text-xs" />
                    {isCheapest && (
                      <div className="text-xs text-green-600 font-medium">
                        Best price
                      </div>
                    )}
                    {/* Confidence and Dispute Badges */}
                    <div className="flex items-center gap-2 justify-end">
                      <ConfidenceBadge confidence={0.75} size="sm" />
                      <DisputeBadge count={0} size="sm" />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
      
      {/* Description */}
      {product.description && (
        <div className="px-4 pt-6">
          <h2 className="font-semibold text-zinc-900 mb-2">About this item</h2>
          <p className="text-sm text-zinc-600 leading-relaxed">
            {product.description}
          </p>
        </div>
      )}
      
      {/* UPC */}
      {product.upc && (
        <div className="px-4 pt-4">
          <p className="text-xs text-zinc-400">
            UPC: {product.upc}
          </p>
        </div>
      )}
      
      <DataCredit className="px-4 pt-4" />

      {/* Fixed Add to Basket Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-zinc-200 px-4 py-4 pb-safe">
        <div className="flex items-center gap-4 max-w-3xl mx-auto">
          {/* Quantity Stepper */}
          <div className="flex items-center gap-3 bg-zinc-100 rounded-full px-2">
            <button
              type="button"
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              disabled={quantity <= 1}
              className="size-10 flex items-center justify-center text-lg font-medium disabled:opacity-30"
            >
              −
            </button>
            <span className="w-8 text-center font-semibold">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity(quantity + 1)}
              className="size-10 flex items-center justify-center text-lg font-medium"
            >
              +
            </button>
          </div>
          
          {/* Add Button */}
          <button
            type="button"
            onClick={handleAddToBasket}
            disabled={!ready}
            className="flex-1 py-3.5 px-6 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-semibold hover:from-emerald-600 hover:to-emerald-700 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            Add to Basket · {formatPrice((selectedPrice ?? 0) * quantity)}
          </button>
        </div>
      </div>
    </div>
  );
}

// Helper to parse size string into structured format
function parseSize(sizeStr: string): { value: number; unit: "oz" | "lb" | "g" | "kg" | "ml" | "l" | "fl_oz" | "gal" | "ct" | "each" } | null {
  const patterns = [
    { regex: /(\d+(?:\.\d+)?)\s*oz/i, unit: "oz" as const },
    { regex: /(\d+(?:\.\d+)?)\s*lb/i, unit: "lb" as const },
    { regex: /(\d+(?:\.\d+)?)\s*g(?:ram)?s?/i, unit: "g" as const },
    { regex: /(\d+(?:\.\d+)?)\s*kg/i, unit: "kg" as const },
    { regex: /(\d+(?:\.\d+)?)\s*ml/i, unit: "ml" as const },
    { regex: /(\d+(?:\.\d+)?)\s*l(?:iter)?s?/i, unit: "l" as const },
    { regex: /(\d+(?:\.\d+)?)\s*fl\.?\s*oz/i, unit: "fl_oz" as const },
    { regex: /(\d+(?:\.\d+)?)\s*gal/i, unit: "gal" as const },
    { regex: /(\d+(?:\.\d+)?)\s*(?:ct|count|pk|pack)/i, unit: "ct" as const },
  ];
  
  for (const { regex, unit } of patterns) {
    const match = sizeStr.match(regex);
    if (match) {
      return { value: parseFloat(match[1]), unit };
    }
  }
  
  return null;
}
