"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { MatchBadge, type MatchType } from "@/components/ui/match-badge";
import { ConfidencePill } from "@/components/ui/confidence-pill";
import { ProductImage } from "@/components/ui/product-image";
import { VerificationBadge, TimeStamp, type VerificationLevel } from "@/components/ui/verification-badge";
import { ChevronRight, RefreshCw, Scale, Trash2 } from "lucide-react";
import type { PriceBasis } from "@/lib/priceBasisInference";
import type { Promotion } from "@/lib/deal";
import { DealLine } from "@/components/ui/deal-line";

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
  promotion?: Promotion;
  
  // Match information (when store differs from intent)
  matchType?: MatchType;
  matchExplanation?: string;
  
  // Store brand
  isStoreBrand?: boolean;
  
  // Freshness
  observedAt?: number;
  
  // Verification level for price
  verificationLevel?: VerificationLevel;
  
  // Product image URL
  imageUrl?: string;
  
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
  /** Called when item is tapped (navigate to detail) */
  onTap?: (itemId: string) => void;
  /** Whether item is being updated */
  isUpdating?: boolean;
  /** Compact mode */
  compact?: boolean;
  /** Whether the row is in selection mode */
  selectionMode?: boolean;
  /** Whether the item is selected */
  isSelected?: boolean;
  /** Called when selection changes */
  onSelectionChange?: (itemId: string, selected: boolean) => void;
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
 * BasketItemRow - Individual basket item matching the screenshot design
 * 
 * Features:
 * - Product image (or placeholder)
 * - Product name and brand
 * - Price display
 * - Verification checkmarks (gray/green, single/double)
 * - Timestamp showing data freshness
 * - Tap to view details / chevron indicator
 * - Optional selection mode for multi-delete
 */
export function BasketItemRow({
  item,
  showComparison = false,
  onQuantityChange,
  onRemove,
  onSwap,
  onUpdatePrice,
  onTap,
  isUpdating = false,
  compact = false,
  selectionMode = false,
  isSelected = false,
  onSelectionChange,
  className,
}: BasketItemRowProps) {
  const delta = formatDelta(item.currentPriceCents, item.comparePriceCents);
  const priceBasis = (item.currentPriceBasis ?? "each") as PriceBasis;
  const isVariableWeight = priceBasis === "lb" || priceBasis === "kg";
  
  // Calculate line total
  const lineTotal = React.useMemo(() => {
    if (item.currentPriceCents == null) return undefined;
    
    if (isVariableWeight && item.estimatedWeight) {
      return Math.round(item.currentPriceCents * item.estimatedWeight);
    }
    
    return item.currentPriceCents * item.quantity;
  }, [item.currentPriceCents, item.quantity, item.estimatedWeight, isVariableWeight]);

  const handleTap = () => {
    if (selectionMode && onSelectionChange) {
      onSelectionChange(item.id, !isSelected);
    } else {
      onTap?.(item.id);
    }
  };

  return (
    <article
      className={cn(
        "flex items-center gap-3 bg-white transition-all cursor-pointer",
        "active:bg-zinc-50 hover:bg-zinc-50/50",
        compact ? "px-3 py-2.5" : "px-4 py-3",
        isUpdating && "opacity-60",
        isSelected && "bg-emerald-50",
        className
      )}
      onClick={handleTap}
    >
      {/* Selection checkbox (when in selection mode) */}
      {selectionMode && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectionChange?.(item.id, !isSelected);
          }}
          role="checkbox"
          aria-checked={isSelected}
          aria-label={`Select ${item.name}`}
          className={cn(
            "shrink-0 size-6 rounded-full border-2 flex items-center justify-center transition-colors",
            isSelected
              ? "bg-emerald-500 border-emerald-500 text-white"
              : "border-zinc-300 bg-white"
          )}
        >
          {isSelected && (
            <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M2 6L5 9L10 3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      )}

      {/* Product Image */}
      <ProductImage
        src={item.imageUrl}
        alt={item.name}
        size={compact ? "xs" : "sm"}
        className="shrink-0 rounded-lg"
      />

      {/* Product Info */}
      <div className="flex-1 min-w-0">
        {/* Name */}
        <h3 className={cn(
          "font-medium text-zinc-900 leading-tight",
          compact ? "text-sm line-clamp-1" : "text-base line-clamp-2"
        )}>
          {item.name}
        </h3>

        {/* Brand */}
        {item.brand && (
          <p className="text-sm text-zinc-500 mt-0.5 line-clamp-1">
            {item.brand}
          </p>
        )}

        {/* Price row: price + verification + timestamp */}
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          {/* Price. `.price-figure` is the house rule: numerals read as a
              printed tag, never as body copy. */}
          {lineTotal != null && (
            <span className="price-figure text-base text-zinc-900">
              {formatPrice(lineTotal)}
            </span>
          )}

          {/* Verification badge */}
          {item.verificationLevel && (
            <VerificationBadge
              level={item.verificationLevel}
              size="md"
            />
          )}

          {/* Timestamp */}
          {item.observedAt && (
            <TimeStamp
              timestamp={item.observedAt}
              compact={true}
            />
          )}

          {/*
            Why a store's total differs from the item you asked for. Without
            this the comparison totals look arbitrary.
          */}
          {item.matchType && item.matchType !== "exact" && (
            <MatchBadge
              match={item.matchType}
              explanation={item.matchExplanation}
              size="sm"
            />
          )}
        </div>

        <DealLine
          price={{ ...item, priceCents: item.currentPriceCents, priceBasis: item.currentPriceBasis }}
          className="mt-1 text-sm"
        />

        {/* Quantity control — the row is the only place most people will look */}
        {!selectionMode && onQuantityChange && (
          <div
            className="mt-2 flex items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <QuantityStepper
              value={item.quantity}
              onChange={(next) => onQuantityChange(item.id, next)}
              onRemove={onRemove ? () => onRemove(item.id) : undefined}
              min={onRemove ? 0 : 1}
              max={99}
              disabled={isUpdating}
              size="lg"
            />
            {isVariableWeight && (
              <span className="text-xs text-zinc-500">
                {priceBasis} · est. {item.estimatedWeight ?? 1}
              </span>
            )}
          </div>
        )}
      </div>

      {/*
        Explicit remove control. Swiping still works, but a gesture alone is
        undiscoverable and unreachable by keyboard.
      */}
      {!selectionMode && onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove(item.id);
          }}
          disabled={isUpdating}
          aria-label={`Remove ${item.name} from basket`}
          className="shrink-0 flex size-11 items-center justify-center rounded-full text-zinc-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40 transition-colors"
        >
          <Trash2 className="size-5" />
        </button>
      )}

      {/* Chevron (tap to view details) */}
      {!selectionMode && !onRemove && (
        <ChevronRight className="size-5 text-zinc-300 shrink-0" />
      )}
    </article>
  );
}

/**
 * BasketItemRowLegacy - Original detailed view with quantity stepper
 * Use this for expanded item views or when editing quantities
 */
export function BasketItemRowDetailed({
  item,
  showComparison = false,
  onQuantityChange,
  onRemove,
  onSwap,
  onUpdatePrice,
  isUpdating = false,
  compact = false,
  className,
}: Omit<BasketItemRowProps, 'selectionMode' | 'isSelected' | 'onSelectionChange' | 'onTap'>) {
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
      {/* Product Image */}
      <ProductImage
        src={item.imageUrl}
        alt={item.name}
        size={compact ? "xs" : "sm"}
        className="shrink-0 rounded-lg"
      />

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
          
          {/* Verification badge */}
          {item.verificationLevel && (
            <VerificationBadge level={item.verificationLevel} size="sm" />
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
