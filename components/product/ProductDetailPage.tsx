"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { 
  ChevronLeft, 
  ChevronRight, 
  Heart, 
  Share2, 
  ChevronDown, 
  ChevronUp,
  Store,
  Clock,
  Leaf,
  AlertCircle,
  Check
} from "lucide-react";
import { AddStepper } from "@/components/ui/add-stepper";
import { ConfidencePill } from "@/components/ui/confidence-pill";
import { StoreChip } from "@/components/ui/store-chip";

// ============================================
// TYPES
// ============================================

export interface ProductDetail {
  _id: string;
  upc: string;
  name: string;
  brand?: string;
  sizeText?: string;
  description?: string;
  images?: string[];
  
  // Pricing
  priceCents: number;
  priceType: "total" | "unit";
  unit?: string;
  unitQuantity?: number;
  originalPriceCents?: number; // For sales
  
  // Store context
  storeId: string;
  storeName: string;
  chainName?: string;
  
  // Freshness
  observedAt: number;
  
  // Attributes
  isOrganic?: boolean;
  isGlutenFree?: boolean;
  isVegan?: boolean;
  
  // Nutrition
  nutritionFacts?: {
    servingSize?: string;
    calories?: number;
    totalFat?: string;
    sodium?: string;
    carbs?: string;
    protein?: string;
  };
  ingredients?: string;
  
  // Cross-store prices
  otherStorePrices?: Array<{
    storeId: string;
    storeName: string;
    chainName?: string;
    priceCents: number;
    observedAt: number;
  }>;
}

// ============================================
// PRODUCT DETAIL PAGE
// ============================================

interface ProductDetailPageProps {
  product: ProductDetail;
  basketQuantity?: number;
  onQuantityChange?: (quantity: number) => void;
  onFavorite?: () => void;
  onShare?: () => void;
  onBack?: () => void;
  onStoreSelect?: (storeId: string) => void;
  isFavorite?: boolean;
  className?: string;
}

export function ProductDetailPage({
  product,
  basketQuantity = 0,
  onQuantityChange,
  onFavorite,
  onShare,
  onBack,
  onStoreSelect,
  isFavorite = false,
  className,
}: ProductDetailPageProps) {
  const [currentImageIndex, setCurrentImageIndex] = React.useState(0);
  const [showNutrition, setShowNutrition] = React.useState(false);
  const [showIngredients, setShowIngredients] = React.useState(false);
  const [showPriceCompare, setShowPriceCompare] = React.useState(false);

  const images = product.images?.length ? product.images : ["/placeholder-product.png"];
  const hasMultipleImages = images.length > 1;
  
  const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  const isOnSale = product.originalPriceCents && product.originalPriceCents > product.priceCents;
  const savingsPercent = isOnSale 
    ? Math.round(((product.originalPriceCents! - product.priceCents) / product.originalPriceCents!) * 100)
    : 0;

  // Calculate unit price for display
  const unitPrice = React.useMemo(() => {
    if (product.priceType === "unit") {
      return { price: product.priceCents, unit: product.unit || "unit" };
    }
    // Try to calculate from size text (e.g., "16 oz")
    const match = product.sizeText?.match(/([\d.]+)\s*(oz|lb|g|kg|ml|l|fl oz|gal)/i);
    if (match) {
      const amount = parseFloat(match[1]);
      const unit = match[2].toLowerCase();
      if (amount > 0) {
        return { price: Math.round(product.priceCents / amount), unit };
      }
    }
    return null;
  }, [product]);

  return (
    <div className={cn("min-h-dvh bg-zinc-50 pb-32", className)}>
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-zinc-100">
        <div className="flex items-center justify-between px-4 py-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2 -ml-2 text-zinc-600 hover:text-zinc-900"
            aria-label="Go back"
          >
            <ChevronLeft className="size-6" />
          </button>

          <div className="flex items-center gap-2">
            {onShare && (
              <button
                type="button"
                onClick={onShare}
                className="p-2 text-zinc-500 hover:text-zinc-700"
                aria-label="Share product"
              >
                <Share2 className="size-5" />
              </button>
            )}
            {onFavorite && (
              <button
                type="button"
                onClick={onFavorite}
                className={cn(
                  "p-2 transition-colors",
                  isFavorite ? "text-red-500" : "text-zinc-500 hover:text-red-500"
                )}
                aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
              >
                <Heart className={cn("size-5", isFavorite && "fill-current")} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Image Carousel */}
      <div className="relative bg-white">
        <div className="aspect-square relative overflow-hidden">
          {images[currentImageIndex] === "/placeholder-product.png" ? (
            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-zinc-100 to-zinc-200">
              <span className="text-4xl text-zinc-400">📦</span>
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={images[currentImageIndex]}
              alt={product.name}
              className="w-full h-full object-contain"
            />
          )}
        </div>

        {/* Image Navigation */}
        {hasMultipleImages && (
          <>
            <button
              type="button"
              onClick={() => setCurrentImageIndex((i) => (i > 0 ? i - 1 : images.length - 1))}
              className="absolute left-2 top-1/2 -translate-y-1/2 p-2 bg-white/90 rounded-full shadow-lg hover:bg-white"
              aria-label="Previous image"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => setCurrentImageIndex((i) => (i < images.length - 1 ? i + 1 : 0))}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-white/90 rounded-full shadow-lg hover:bg-white"
              aria-label="Next image"
            >
              <ChevronRight className="size-5" />
            </button>

            {/* Dots */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5">
              {images.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setCurrentImageIndex(i)}
                  className={cn(
                    "size-2 rounded-full transition-colors",
                    i === currentImageIndex ? "bg-zinc-800" : "bg-zinc-300"
                  )}
                  aria-label={`Go to image ${i + 1}`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Product Info */}
      <div className="px-4 py-5 bg-white border-b border-zinc-100">
        {/* Badges */}
        <div className="flex flex-wrap gap-2 mb-3">
          {product.isOrganic && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 text-xs font-medium rounded-full">
              <Leaf className="size-3" />
              Organic
            </span>
          )}
          {product.isGlutenFree && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-100 text-amber-700 text-xs font-medium rounded-full">
              Gluten-Free
            </span>
          )}
          {product.isVegan && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-100 text-emerald-700 text-xs font-medium rounded-full">
              Vegan
            </span>
          )}
          {isOnSale && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 text-xs font-medium rounded-full">
              Save {savingsPercent}%
            </span>
          )}
        </div>

        {/* Name */}
        <h1 className="text-xl font-semibold text-zinc-900 leading-tight">
          {product.name}
        </h1>

        {/* Brand + Size */}
        <div className="flex items-center gap-2 mt-1 text-sm text-zinc-500">
          {product.brand && <span>{product.brand}</span>}
          {product.brand && product.sizeText && <span>·</span>}
          {product.sizeText && <span>{product.sizeText}</span>}
          {product.upc && (
            <>
              <span>·</span>
              <span className="font-mono text-xs">{product.upc}</span>
            </>
          )}
        </div>

        {/* Price Section */}
        <div className="flex items-end gap-3 mt-4">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-zinc-900">
                {formatPrice(product.priceCents)}
              </span>
              {isOnSale && product.originalPriceCents && (
                <span className="text-lg text-zinc-400 line-through">
                  {formatPrice(product.originalPriceCents)}
                </span>
              )}
            </div>
            {unitPrice && (
              <div className="text-sm text-zinc-500 mt-0.5">
                {formatPrice(unitPrice.price)}/{unitPrice.unit}
              </div>
            )}
          </div>
        </div>

        {/* Store + Freshness */}
        <div className="flex items-center gap-3 mt-4">
          <StoreChip storeName={product.storeName} chainName={product.chainName} />
          <ConfidencePill observedAt={product.observedAt} />
        </div>

        {/* Description */}
        {product.description && (
          <p className="mt-4 text-sm text-zinc-600 leading-relaxed">
            {product.description}
          </p>
        )}
      </div>

      {/* Compare Prices Section */}
      {product.otherStorePrices && product.otherStorePrices.length > 0 && (
        <div className="mt-2 bg-white border-b border-zinc-100">
          <button
            type="button"
            onClick={() => setShowPriceCompare(!showPriceCompare)}
            className="w-full flex items-center justify-between px-4 py-4"
          >
            <div className="flex items-center gap-2">
              <Store className="size-5 text-zinc-600" />
              <span className="font-medium text-zinc-900">Compare Prices</span>
              <span className="text-xs text-zinc-500">
                ({product.otherStorePrices.length + 1} stores)
              </span>
            </div>
            {showPriceCompare ? (
              <ChevronUp className="size-5 text-zinc-400" />
            ) : (
              <ChevronDown className="size-5 text-zinc-400" />
            )}
          </button>

          {showPriceCompare && (
            <div className="px-4 pb-4 space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
              {/* Current store */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50 border-2 border-emerald-500">
                <div className="flex items-center gap-2">
                  <Check className="size-4 text-emerald-600" />
                  <span className="font-medium text-emerald-900">{product.storeName}</span>
                  <span className="text-xs text-emerald-600">Current</span>
                </div>
                <span className="font-bold text-emerald-900">{formatPrice(product.priceCents)}</span>
              </div>

              {/* Other stores */}
              {[...product.otherStorePrices]
                .sort((a, b) => a.priceCents - b.priceCents)
                .map((store) => {
                  const diff = store.priceCents - product.priceCents;
                  return (
                    <button
                      key={store.storeId}
                      type="button"
                      onClick={() => onStoreSelect?.(store.storeId)}
                      className="w-full flex items-center justify-between p-3 rounded-xl bg-zinc-50 hover:bg-zinc-100 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <Store className="size-4 text-zinc-400" />
                        <span className="font-medium text-zinc-700">{store.storeName}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-zinc-900">{formatPrice(store.priceCents)}</span>
                        {diff !== 0 && (
                          <span className={cn(
                            "ml-2 text-xs font-medium",
                            diff > 0 ? "text-red-600" : "text-green-600"
                          )}>
                            {diff > 0 ? "+" : ""}{formatPrice(diff)}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* Nutrition Section */}
      {product.nutritionFacts && (
        <div className="mt-2 bg-white border-b border-zinc-100">
          <button
            type="button"
            onClick={() => setShowNutrition(!showNutrition)}
            className="w-full flex items-center justify-between px-4 py-4"
          >
            <span className="font-medium text-zinc-900">Nutrition Facts</span>
            {showNutrition ? (
              <ChevronUp className="size-5 text-zinc-400" />
            ) : (
              <ChevronDown className="size-5 text-zinc-400" />
            )}
          </button>

          {showNutrition && (
            <div className="px-4 pb-4 animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="p-3 rounded-xl bg-zinc-50 space-y-2 text-sm">
                {product.nutritionFacts.servingSize && (
                  <div className="flex justify-between border-b border-zinc-200 pb-2">
                    <span className="text-zinc-600">Serving Size</span>
                    <span className="font-medium">{product.nutritionFacts.servingSize}</span>
                  </div>
                )}
                {product.nutritionFacts.calories !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-zinc-600">Calories</span>
                    <span className="font-bold">{product.nutritionFacts.calories}</span>
                  </div>
                )}
                {product.nutritionFacts.totalFat && (
                  <div className="flex justify-between">
                    <span className="text-zinc-600">Total Fat</span>
                    <span className="font-medium">{product.nutritionFacts.totalFat}</span>
                  </div>
                )}
                {product.nutritionFacts.sodium && (
                  <div className="flex justify-between">
                    <span className="text-zinc-600">Sodium</span>
                    <span className="font-medium">{product.nutritionFacts.sodium}</span>
                  </div>
                )}
                {product.nutritionFacts.carbs && (
                  <div className="flex justify-between">
                    <span className="text-zinc-600">Total Carbs</span>
                    <span className="font-medium">{product.nutritionFacts.carbs}</span>
                  </div>
                )}
                {product.nutritionFacts.protein && (
                  <div className="flex justify-between">
                    <span className="text-zinc-600">Protein</span>
                    <span className="font-medium">{product.nutritionFacts.protein}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Ingredients Section */}
      {product.ingredients && (
        <div className="mt-2 bg-white border-b border-zinc-100">
          <button
            type="button"
            onClick={() => setShowIngredients(!showIngredients)}
            className="w-full flex items-center justify-between px-4 py-4"
          >
            <span className="font-medium text-zinc-900">Ingredients</span>
            {showIngredients ? (
              <ChevronUp className="size-5 text-zinc-400" />
            ) : (
              <ChevronDown className="size-5 text-zinc-400" />
            )}
          </button>

          {showIngredients && (
            <div className="px-4 pb-4 animate-in fade-in slide-in-from-top-2 duration-200">
              <p className="text-sm text-zinc-600 leading-relaxed">
                {product.ingredients}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Sticky Add to Cart */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-sm border-t border-zinc-200 p-4">
        <div className="max-w-xl mx-auto flex items-center gap-4">
          <div className="flex-1">
            <div className="font-bold text-lg text-zinc-900">
              {formatPrice(product.priceCents)}
            </div>
            <div className="text-xs text-zinc-500">at {product.storeName}</div>
          </div>

          <AddStepper
            quantity={basketQuantity}
            onChange={onQuantityChange ?? (() => {})}
            size="lg"
          />
        </div>
      </div>
    </div>
  );
}

// ============================================
// PRODUCT CARD (for lists/grids)
// ============================================

interface ProductCardProps {
  product: ProductDetail;
  basketQuantity?: number;
  onQuantityChange?: (quantity: number) => void;
  onClick?: () => void;
  compact?: boolean;
  className?: string;
}

export function ProductCard({
  product,
  basketQuantity = 0,
  onQuantityChange,
  onClick,
  compact = false,
  className,
}: ProductCardProps) {
  const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  const isOnSale = product.originalPriceCents && product.originalPriceCents > product.priceCents;

  return (
    <article
      className={cn(
        "bg-white rounded-2xl border border-zinc-100 overflow-hidden transition-shadow hover:shadow-md",
        compact ? "flex items-center gap-3 p-3" : "flex flex-col",
        className
      )}
    >
      {/* Image */}
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "shrink-0 bg-gradient-to-br from-zinc-100 to-zinc-200 flex items-center justify-center",
          compact ? "size-16 rounded-lg" : "aspect-square w-full"
        )}
      >
        <span className={compact ? "text-2xl" : "text-4xl"}>📦</span>
      </button>

      {/* Content */}
      <div className={cn("flex-1 min-w-0", !compact && "p-3")}>
        <button
          type="button"
          onClick={onClick}
          className="text-left w-full"
        >
          {/* Name */}
          <h3 className={cn(
            "font-medium text-zinc-900 line-clamp-2",
            compact ? "text-sm" : "text-base"
          )}>
            {product.name}
          </h3>

          {/* Brand + Size */}
          <div className="text-xs text-zinc-500 mt-0.5 line-clamp-1">
            {product.brand}
            {product.brand && product.sizeText && " · "}
            {product.sizeText}
          </div>
        </button>

        {/* Price + Add */}
        <div className="flex items-center justify-between mt-2">
          <div>
            <span className="font-bold text-zinc-900">{formatPrice(product.priceCents)}</span>
            {isOnSale && (
              <span className="ml-1.5 text-xs text-zinc-400 line-through">
                {formatPrice(product.originalPriceCents!)}
              </span>
            )}
          </div>

          <AddStepper
            quantity={basketQuantity}
            onChange={onQuantityChange ?? (() => {})}
            size="sm"
            iconOnly
          />
        </div>
      </div>
    </article>
  );
}
