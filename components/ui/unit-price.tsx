"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Scale } from "lucide-react";

// ============================================
// TYPES
// ============================================

type UnitType = "oz" | "lb" | "g" | "kg" | "ml" | "l" | "fl_oz" | "gal" | "ct" | "each";

interface ProductSize {
  value: number;
  unit: UnitType;
}

// ============================================
// UNIT PRICE DISPLAY
// ============================================

interface UnitPriceDisplayProps {
  priceCents: number;
  size: ProductSize;
  showIcon?: boolean;
  variant?: "default" | "compact" | "detailed";
  className?: string;
}

const unitLabels: Record<UnitType, string> = {
  oz: "oz",
  lb: "lb",
  g: "g",
  kg: "kg",
  ml: "ml",
  l: "l",
  fl_oz: "fl oz",
  gal: "gal",
  ct: "ct",
  each: "ea",
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const _standardUnits: Record<UnitType, { target: UnitType; factor: number } | null> = {
  oz: { target: "lb", factor: 16 },
  g: { target: "kg", factor: 1000 },
  ml: { target: "l", factor: 1000 },
  fl_oz: { target: "gal", factor: 128 },
  lb: null,
  kg: null,
  l: null,
  gal: null,
  ct: null,
  each: null,
};

/**
 * UnitPriceDisplay - Shows price per standard unit (e.g., $/oz)
 */
export function UnitPriceDisplay({
  priceCents,
  size,
  showIcon = false,
  variant = "default",
  className,
}: UnitPriceDisplayProps) {
  const { unitPrice, unitLabel } = React.useMemo(() => {
    if (size.value <= 0) {
      return { unitPrice: 0, unitLabel: "" };
    }

    // Calculate price per unit
    const pricePerUnit = priceCents / size.value;
    
    return {
      unitPrice: pricePerUnit,
      unitLabel: unitLabels[size.unit],
    };
  }, [priceCents, size]);

  const formatUnitPrice = (cents: number) => {
    if (cents < 1) {
      return `${(cents * 100).toFixed(1)}¢`;
    } else if (cents < 100) {
      return `${cents.toFixed(1)}¢`;
    } else {
      return `$${(cents / 100).toFixed(2)}`;
    }
  };

  if (!unitLabel || unitPrice <= 0) {
    return null;
  }

  if (variant === "compact") {
    return (
      <span className={cn("text-xs text-zinc-500", className)}>
        {formatUnitPrice(unitPrice)}/{unitLabel}
      </span>
    );
  }

  if (variant === "detailed") {
    return (
      <div className={cn("flex items-center gap-2 text-sm", className)}>
        {showIcon && <Scale className="size-4 text-zinc-400" />}
        <span className="text-zinc-600">
          <span className="font-medium text-zinc-900">{formatUnitPrice(unitPrice)}</span>
          <span> per {unitLabel}</span>
        </span>
      </div>
    );
  }

  return (
    <span className={cn(
      "inline-flex items-center gap-1 text-xs text-zinc-500",
      className
    )}>
      {showIcon && <Scale className="size-3" />}
      <span>{formatUnitPrice(unitPrice)}/{unitLabel}</span>
    </span>
  );
}

// ============================================
// UNIT PRICE COMPARISON
// ============================================

interface UnitPriceComparisonProps {
  products: Array<{
    id: string;
    name: string;
    brand?: string;
    priceCents: number;
    size: ProductSize;
    imageUrl?: string;
  }>;
  highlightLowest?: boolean;
  className?: string;
}

/**
 * UnitPriceComparison - Compare unit prices across products
 */
export function UnitPriceComparison({
  products,
  highlightLowest = true,
  className,
}: UnitPriceComparisonProps) {
  const productsWithUnitPrice = React.useMemo(() => {
    return products
      .map((product) => ({
        ...product,
        unitPriceCents: product.size.value > 0 
          ? product.priceCents / product.size.value 
          : Infinity,
      }))
      .sort((a, b) => a.unitPriceCents - b.unitPriceCents);
  }, [products]);

  const lowestUnitPrice = productsWithUnitPrice[0]?.unitPriceCents ?? 0;

  const formatUnitPrice = (cents: number) => {
    if (cents === Infinity) return "N/A";
    if (cents < 1) return `${(cents * 100).toFixed(1)}¢`;
    if (cents < 100) return `${cents.toFixed(1)}¢`;
    return `$${(cents / 100).toFixed(2)}`;
  };

  const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-center gap-2">
        <Scale className="size-5 text-zinc-500" />
        <h3 className="font-semibold text-zinc-900">Compare by Unit Price</h3>
      </div>

      <div className="space-y-2">
        {productsWithUnitPrice.map((product, index) => {
          const isLowest = highlightLowest && product.unitPriceCents === lowestUnitPrice;
          const savings = lowestUnitPrice > 0 && product.unitPriceCents !== Infinity
            ? ((product.unitPriceCents - lowestUnitPrice) / lowestUnitPrice) * 100
            : 0;

          return (
            <div
              key={product.id}
              className={cn(
                "flex items-center gap-3 p-3 rounded-xl transition-colors",
                isLowest
                  ? "bg-green-50 border border-green-200"
                  : "bg-zinc-50 border border-zinc-100"
              )}
            >
              {/* Rank */}
              <div className={cn(
                "shrink-0 size-7 rounded-full flex items-center justify-center text-xs font-bold",
                isLowest
                  ? "bg-green-500 text-white"
                  : "bg-zinc-200 text-zinc-600"
              )}>
                {index + 1}
              </div>

              {/* Product info */}
              <div className="flex-1 min-w-0">
                <div className={cn(
                  "font-medium truncate",
                  isLowest ? "text-green-900" : "text-zinc-900"
                )}>
                  {product.brand && `${product.brand} `}{product.name}
                </div>
                <div className="text-xs text-zinc-500">
                  {product.size.value} {unitLabels[product.size.unit]} · {formatPrice(product.priceCents)}
                </div>
              </div>

              {/* Unit price */}
              <div className="shrink-0 text-right">
                <div className={cn(
                  "font-semibold",
                  isLowest ? "text-green-700" : "text-zinc-900"
                )}>
                  {formatUnitPrice(product.unitPriceCents)}/{unitLabels[product.size.unit]}
                </div>
                {!isLowest && savings > 0 && (
                  <div className="text-xs text-red-500">
                    +{savings.toFixed(0)}% more
                  </div>
                )}
                {isLowest && (
                  <div className="text-xs text-green-600 font-medium">
                    Best value
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================
// SIZE SELECTOR
// ============================================

interface SizeSelectorProps {
  sizes: Array<{
    id: string;
    label: string;
    size: ProductSize;
    priceCents: number;
    inStock?: boolean;
  }>;
  selectedSizeId?: string;
  onSelectSize: (sizeId: string) => void;
  showUnitPrice?: boolean;
  className?: string;
}

/**
 * SizeSelector - Select product size with unit price display
 */
export function SizeSelector({
  sizes,
  selectedSizeId,
  onSelectSize,
  showUnitPrice = true,
  className,
}: SizeSelectorProps) {
  const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;

  // Find best value
  const bestValueId = React.useMemo(() => {
    const withUnitPrice = sizes
      .filter((s) => s.inStock !== false && s.size.value > 0)
      .map((s) => ({
        ...s,
        unitPriceCents: s.priceCents / s.size.value,
      }));
    
    if (withUnitPrice.length === 0) return null;
    
    const min = Math.min(...withUnitPrice.map((s) => s.unitPriceCents));
    return withUnitPrice.find((s) => s.unitPriceCents === min)?.id ?? null;
  }, [sizes]);

  return (
    <div className={cn("space-y-2", className)}>
      {sizes.map((size) => {
        const isSelected = size.id === selectedSizeId;
        const isBestValue = size.id === bestValueId;
        const isOutOfStock = size.inStock === false;

        return (
          <button
            key={size.id}
            type="button"
            onClick={() => !isOutOfStock && onSelectSize(size.id)}
            disabled={isOutOfStock}
            className={cn(
              "w-full flex items-center justify-between p-3 rounded-xl border-2 transition-all",
              isSelected
                ? "border-emerald-500 bg-emerald-50"
                : isOutOfStock
                  ? "border-zinc-200 bg-zinc-50 opacity-50 cursor-not-allowed"
                  : "border-zinc-200 bg-white hover:border-zinc-300"
            )}
          >
            <div className="flex items-center gap-3">
              <div className={cn(
                "size-5 rounded-full border-2 flex items-center justify-center",
                isSelected
                  ? "border-emerald-500 bg-emerald-500"
                  : "border-zinc-300"
              )}>
                {isSelected && (
                  <div className="size-2 rounded-full bg-white" />
                )}
              </div>
              
              <div className="text-left">
                <div className="flex items-center gap-2">
                  <span className={cn(
                    "font-medium",
                    isSelected ? "text-emerald-900" : "text-zinc-900"
                  )}>
                    {size.label}
                  </span>
                  {isBestValue && (
                    <span className="px-1.5 py-0.5 text-[10px] font-bold bg-green-500 text-white rounded uppercase">
                      Best Value
                    </span>
                  )}
                  {isOutOfStock && (
                    <span className="text-xs text-red-500">Out of stock</span>
                  )}
                </div>
                {showUnitPrice && (
                  <UnitPriceDisplay
                    priceCents={size.priceCents}
                    size={size.size}
                    variant="compact"
                    className="mt-0.5"
                  />
                )}
              </div>
            </div>

            <span className={cn(
              "font-semibold",
              isSelected ? "text-emerald-700" : "text-zinc-900"
            )}>
              {formatPrice(size.priceCents)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ============================================
// UNIT PRICE BADGE
// ============================================

interface UnitPriceBadgeProps {
  priceCents: number;
  size: ProductSize;
  isBestValue?: boolean;
  className?: string;
}

/**
 * UnitPriceBadge - Compact badge showing unit price
 */
export function UnitPriceBadge({
  priceCents,
  size,
  isBestValue = false,
  className,
}: UnitPriceBadgeProps) {
  const unitPrice = size.value > 0 ? priceCents / size.value : 0;
  
  const formatUnitPrice = (cents: number) => {
    if (cents < 1) return `${(cents * 100).toFixed(1)}¢`;
    if (cents < 100) return `${cents.toFixed(1)}¢`;
    return `$${(cents / 100).toFixed(2)}`;
  };

  if (unitPrice <= 0) return null;

  return (
    <span className={cn(
      "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium",
      isBestValue
        ? "bg-green-100 text-green-700"
        : "bg-zinc-100 text-zinc-600",
      className
    )}>
      {isBestValue && <Scale className="size-3" />}
      {formatUnitPrice(unitPrice)}/{unitLabels[size.unit]}
    </span>
  );
}
