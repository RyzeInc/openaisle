"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { MatchBadge, type MatchType } from "@/components/ui/match-badge";
import { ConfidencePill } from "@/components/ui/confidence-pill";
import { PriceBasisChip } from "@/components/ui/price-basis-chip";
import { ChevronRight, RefreshCw, Scale } from "lucide-react";
import type { PriceBasis } from "@/lib/priceBasisInference";

export interface BasketItem {
  id: string;
  productId: string;
  upc?: string;
  name: string;
  brand?: string;
  sizeText?: string;
  quantity: number;
  quantityUnit?: string; // "ea", "lb", etc.
  estimatedWeight?: number; // for variable-weight items
  
  // Pricing for current store
  currentPriceCents?: number;
  currentPriceBasis?: string; // "each", "lb", "oz"
  currentUnitPriceCents?: number;
  currentUnitBasis?: string;
  
  // Pricing for compare store
  comparePriceCents?: number;
  comparePriceBasis?: string;
  
  // Promotions
  promotionText?: string;
  promotionEffectiveCents?: number;
  
  // Match information (when store differs from intent)
  matchType?: MatchType;
  matchExplanation?: string;
  
  // Store brand
  isStoreBrand?: boolean;
  
  // Freshness
  observedAt?: number;
  
  // Locked preferences (for canonical intent basket)
  preferredBrand?: string;
  allowSubstitute?: boolean;
  allowDifferentSize?: boolean;
}

interface BasketItemRowProps {
  item: BasketItem;
  /** Whether we're showing comparison prices */
  showComparison?: boolean;
  /** Called when quantity changes */
  onQuantityChange?: (itemId: string, quantity: number) => void;
  /** Called when item should be removed */
  onRemove?: (itemId: string) => void;
  /** Called when swap options should be shown */
  onSwap?: (itemId: string) => void;
  /** Called to update price */
  onUpdatePrice?: (itemId: string) => void;
  /** Whether item is being updated */
  isUpdating?: boolean;
  /** Compact mode */
  compact?: boolean;
  className?: string;
}

function formatPrice(cents?: number): string {
  if (cents == null) return "—";
  return `$${(cents / 100).toFixed(2)}`;
}

function formatUnitPrice(cents: number, unit: string): string {
  if (cents < 100) {
    return `${cents.toFixed(cents % 1 === 0 ? 0 : 2)}¢/${unit}`;
  }
  return `$${(cents / 100).toFixed(2)}/${unit}`;
}

function formatDelta(currentCents?: number, compareCents?: number): { text: string; isPositive: boolean } | null {
  if (currentCents == null || compareCents == null) return null;
  
  const delta = compareCents - currentCents;
  if (delta === 0) return null;
  
  return {
    text: `${delta > 0 ? "+" : ""}${formatPrice(delta)}`,
    isPositive: delta < 0,
  };
}

/**
 * BasketItemRow - Individual basket item with full functionality
 * 
 * Features:
 * - Product info (name, brand, size)
 * - Quantity stepper with remove action
 * - Price display with price basis chip
 * - Unit price for multi-quantity or variable-weight
 * - Match badge when item was resolved differently
 * - Swap options trigger
 * - Update price link
 * - Confidence pill for freshness
 * - Variable-weight display (e.g., "2.3 lb @ $2.99/lb")
 */
export function BasketItemRow({
  item,
  showComparison = false,
  onQuantityChange,
  onRemove,
  onSwap,
  onUpdatePrice,
  isUpdating = false,
  compact = false,
  className,
}: BasketItemRowProps) {
  const delta = formatDelta(item.currentPriceCents, item.comparePriceCents);
  const priceBasis = (item.currentPriceBasis ?? "each") as PriceBasis;
  const isVariableWeight = priceBasis === "lb" || priceBasis === "kg";
  
  // Calculate line total
  const lineTotal = React.useMemo(() => {
    if (item.currentPriceCents == null) return undefined;
    
    if (isVariableWeight && item.estimatedWeight) {
      // For variable-weight: price * estimated weight
      return Math.round(item.currentPriceCents * item.estimatedWeight);
    }
    
    // For per-item: price * quantity
    return item.currentPriceCents * item.quantity;
  }, [item.currentPriceCents, item.quantity, item.estimatedWeight, isVariableWeight]);

  const handleQuantityChange = (quantity: number) => {
    onQuantityChange?.(item.id, quantity);
  };

  const handleRemove = () => {
    onRemove?.(item.id);
  };

  return (
    <article
      className={cn(
        "flex items-start gap-3 bg-white transition-colors",
        compact ? "p-3" : "p-4",
        isUpdating && "opacity-60",
        className
      )}
    >
      {/* Product Image Placeholder */}
      <div
        className={cn(
          "shrink-0 rounded-lg bg-gradient-to-br from-zinc-100 to-zinc-200 flex items-center justify-center text-zinc-400",
          compact ? "size-10" : "size-12"
        )}
        aria-hidden="true"
      >
        <span className="text-[10px] font-medium">IMG</span>
      </div>

      {/* Product Info */}
      <div className="flex-1 min-w-0">
        {/* Name + Match Badge */}
        <div className="flex items-start gap-2">
          <h3 className={cn(
            "font-medium text-zinc-900 leading-tight line-clamp-2 flex-1",
            compact ? "text-sm" : "text-base"
          )}>
            {item.name}
          </h3>
          
          {item.matchType && item.matchType !== "exact" && (
            <MatchBadge
              match={item.matchType}
              explanation={item.matchExplanation}
              size="sm"
              className="shrink-0 mt-0.5"
            />
          )}
          
          {item.isStoreBrand && (
            <span className="shrink-0 px-1.5 py-0.5 text-[9px] font-bold bg-violet-100 text-violet-700 rounded uppercase">
              Store
            </span>
          )}
        </div>

        {/* Brand + Size + Weight */}
        <div className="flex items-center gap-1.5 mt-0.5 text-xs text-zinc-500">
          {item.brand && <span>{item.brand}</span>}
          {item.brand && item.sizeText && <span>·</span>}
          {item.sizeText && <span>{item.sizeText}</span>}
          {isVariableWeight && item.estimatedWeight && (
            <>
              <span>·</span>
              <span className="flex items-center gap-0.5 text-amber-600">
                <Scale className="size-3" />
                ~{item.estimatedWeight} {priceBasis}
              </span>
            </>
          )}
        </div>

        {/* Action row: Swap + Update Price + Confidence */}
        <div className="flex items-center gap-2 mt-2 flex-wrap">
          {onSwap && (item.matchType === "substitute" || item.matchType === "missing") && (
            <button
              type="button"
              onClick={() => onSwap(item.id)}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:text-emerald-700"
            >
              <RefreshCw className="size-3" />
              <span>Swap options</span>
            </button>
          )}
          
          {onUpdatePrice && (
            <button
              type="button"
              onClick={() => onUpdatePrice(item.id)}
              className="text-xs text-zinc-500 hover:text-emerald-600"
            >
              Update price
            </button>
          )}
          
          {item.observedAt && (
            <ConfidencePill observedAt={item.observedAt} size="sm" />
          )}
          
          {/* Promotion badge */}
          {item.promotionText && (
            <span className="px-1.5 py-0.5 text-[9px] font-bold bg-rose-100 text-rose-700 rounded-full uppercase">
              {item.promotionText}
            </span>
          )}
        </div>
      </div>

      {/* Quantity + Price */}
      <div className="shrink-0 flex flex-col items-end gap-2">
        {/* Price Display */}
        <div className="text-right">
          <div className="font-semibold text-zinc-900">
            {formatPrice(lineTotal)}
          </div>
          
          {/* Unit/item price breakdown */}
          {isVariableWeight && item.currentPriceCents != null ? (
            <div className="text-[10px] text-zinc-500">
              {formatUnitPrice(item.currentPriceCents, priceBasis)}
            </div>
          ) : item.quantity > 1 && item.currentPriceCents != null && (
            <div className="text-[10px] text-zinc-500">
              {formatPrice(item.currentPriceCents)} each
            </div>
          )}
          
          {/* Effective promo price */}
          {item.promotionEffectiveCents && (
            <div className="text-[10px] text-emerald-600 font-medium">
              {formatPrice(item.promotionEffectiveCents)} w/deal
            </div>
          )}
          
          {/* Comparison delta */}
          {showComparison && delta && (
            <div className={cn(
              "text-xs font-medium",
              delta.isPositive ? "text-emerald-600" : "text-rose-600"
            )}>
              {delta.text}
            </div>
          )}
        </div>

        {/* Quantity Stepper */}
        <QuantityStepper
          value={item.quantity}
          onChange={handleQuantityChange}
          onRemove={handleRemove}
          disabled={isUpdating}
          size={compact ? "sm" : "default"}
        />
      </div>
    </article>
  );
}

/**
 * BasketItemList - Container for basket items
 */
interface BasketItemListProps {
  children: React.ReactNode;
  className?: string;
}

export function BasketItemList({ children, className }: BasketItemListProps) {
  return (
    <div className={cn("divide-y divide-zinc-100 rounded-2xl border border-zinc-100 bg-white overflow-hidden", className)}>
      {children}
    </div>
  );
}

/**
 * BasketSummary - Total and checkout area
 */
interface BasketSummaryProps {
  itemCount: number;
  totalCents: number;
  compareTotalCents?: number;
  storeName?: string;
  compareStoreName?: string;
  onCheckout?: () => void;
  isLoading?: boolean;
  className?: string;
}

export function BasketSummary({
  itemCount,
  totalCents,
  compareTotalCents,
  storeName,
  compareStoreName,
  onCheckout,
  isLoading,
  className,
}: BasketSummaryProps) {
  const delta = compareTotalCents != null ? compareTotalCents - totalCents : null;
  const savings = delta != null && delta < 0 ? Math.abs(delta) : null;

  return (
    <div className={cn("rounded-2xl border border-zinc-200 bg-white p-4", className)}>
      {/* Store + Total */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-wide text-zinc-500">
            {storeName ? `Total at ${storeName}` : "Total"}
          </div>
          <div className="text-3xl font-semibold text-zinc-900">
            {formatPrice(totalCents)}
          </div>
          <div className="text-xs text-zinc-500">
            {itemCount} item{itemCount === 1 ? "" : "s"}
          </div>
        </div>

        {/* Compare info */}
        {compareTotalCents != null && compareStoreName && (
          <div className="text-right">
            <div className="text-xs text-zinc-500">{compareStoreName}</div>
            <div className="text-lg font-medium text-zinc-700">
              {formatPrice(compareTotalCents)}
            </div>
            {savings != null && (
              <div className="text-xs font-medium text-emerald-600">
                Save {formatPrice(savings)}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Checkout Button */}
      {onCheckout && (
        <button
          type="button"
          onClick={onCheckout}
          disabled={isLoading || itemCount === 0}
          className={cn(
            "w-full mt-4 py-3 px-4 rounded-xl font-semibold text-white",
            "bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800",
            "transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
            "flex items-center justify-center gap-2"
          )}
        >
          <span>Checkout</span>
          <ChevronRight className="size-4" />
        </button>
      )}
    </div>
  );
}
