"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { 
  ShoppingBag, 
  MapPin, 
  ChevronRight, 
  Receipt,
  Percent,
  Truck,
  Store,
  Copy,
  Share2,
  CheckCircle,
} from "lucide-react";

// ============================================
// TYPES
// ============================================

interface BasketItem {
  id: string;
  name: string;
  brand?: string;
  quantity: number;
  /** Absent when nobody has priced it at this store. */
  priceCents?: number;
  originalPriceCents?: number;
  imageUrl?: string;
  isSubstituted?: boolean;
  isOnSale?: boolean;
}

interface CheckoutStore {
  id: string;
  name: string;
  address: string;
  distance?: number;
}

// ============================================
// CHECKOUT SUMMARY
// ============================================

interface CheckoutSummaryProps {
  items: BasketItem[];
  store?: CheckoutStore;
  subtotalCents: number;
  taxCents?: number;
  savingsCents?: number;
  estimatedTotalCents: number;
  onChangeStore?: () => void;
  onCheckout?: () => void;
  onCopyList?: () => void;
  onShare?: () => void;
  isCheckingOut?: boolean;
  className?: string;
}

/**
 * CheckoutSummary - Pre-checkout review and price breakdown
 */
export function CheckoutSummary({
  items,
  store,
  subtotalCents,
  taxCents,
  savingsCents,
  estimatedTotalCents,
  onChangeStore,
  onCheckout,
  onCopyList,
  onShare,
  isCheckingOut = false,
  className,
}: CheckoutSummaryProps) {
  const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const substitutedCount = items.filter((i) => i.isSubstituted).length;
  const saleCount = items.filter((i) => i.isOnSale).length;

  return (
    <div className={cn("bg-white", className)}>
      {/* Store Section */}
      {store && (
        <div className="px-4 py-4 border-b border-zinc-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-emerald-50 flex items-center justify-center">
                <Store className="size-5 text-emerald-600" />
              </div>
              <div>
                <div className="font-semibold text-zinc-900">{store.name}</div>
                <div className="text-sm text-zinc-500 flex items-center gap-1">
                  <MapPin className="size-3" />
                  {store.address}
                </div>
              </div>
            </div>
            {onChangeStore && (
              <button
                type="button"
                onClick={onChangeStore}
                className="text-sm font-medium text-emerald-600 hover:text-emerald-700"
              >
                Change
              </button>
            )}
          </div>
        </div>
      )}

      {/* Items Summary */}
      <div className="px-4 py-4 border-b border-zinc-100">
        <div className="flex items-baseline justify-between mb-3">
          <h3 className="tag-label text-zinc-400">
            {itemCount} item{itemCount !== 1 ? "s" : ""}
          </h3>
          <div className="flex items-center gap-2">
            {substitutedCount > 0 && (
              <span className="text-xs px-2 py-1 rounded-full bg-amber-50 text-amber-700 font-medium">
                {substitutedCount} swapped
              </span>
            )}
            {saleCount > 0 && (
              <span className="text-xs px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                {saleCount} on sale
              </span>
            )}
          </div>
        </div>

        {/*
          Item lines, set like a printed receipt: quantity in the margin, name
          on the leader, price aligned right in tabular numerals so the column
          reads straight down.
        */}
        <ul className="space-y-2.5">
          {items.map((item) => (
            <li key={item.id} className="flex items-baseline gap-3">
              <span
                className={cn(
                  "price-figure shrink-0 text-xs tabular-nums",
                  item.isSubstituted ? "text-amber-600" : "text-zinc-400"
                )}
              >
                {item.quantity}×
              </span>
              <span className="receipt-row min-w-0 flex-1 text-zinc-500">
                <span className="min-w-0 truncate text-sm text-zinc-900">
                  {item.brand && <span className="text-zinc-500">{item.brand} </span>}
                  {item.name}
                </span>
                <span className="price-figure order-last shrink-0 text-sm text-zinc-900">
                  {item.priceCents === undefined ? "no price" : formatPrice(item.priceCents * item.quantity)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Price Breakdown — dotted leaders, the way a till roll prints them */}
      <div className="px-4 py-4 space-y-2.5">
        <div className="receipt-row text-sm text-zinc-500">
          <span>Subtotal</span>
          <span className="price-figure order-last text-zinc-900">
            {formatPrice(subtotalCents)}
          </span>
        </div>

        {savingsCents !== undefined && savingsCents > 0 && (
          <div className="receipt-row text-sm text-emerald-600">
            <span className="flex items-center gap-1.5">
              <Percent className="size-4" />
              Savings
            </span>
            <span className="price-figure order-last">
              −{formatPrice(savingsCents)}
            </span>
          </div>
        )}

        {taxCents !== undefined && (
          <div className="receipt-row text-sm text-zinc-500">
            <span>Est. Tax</span>
            <span className="price-figure order-last text-zinc-900">
              {formatPrice(taxCents)}
            </span>
          </div>
        )}

        <div className="h-px bg-zinc-200" />

        <div className="flex items-baseline justify-between pt-1">
          <span className="tag-label text-zinc-400">Est. Total</span>
          <span className="price-figure text-3xl text-zinc-900">
            {formatPrice(estimatedTotalCents)}
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="px-4 py-4 border-t border-zinc-100 space-y-3">
        {/* Secondary actions */}
        <div className="flex items-center gap-2">
          {onCopyList && (
            <button
              type="button"
              onClick={onCopyList}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-zinc-200 text-zinc-700 hover:bg-zinc-50 transition-colors"
            >
              <Copy className="size-4" />
              <span className="text-sm font-medium">Copy List</span>
            </button>
          )}
          {onShare && (
            <button
              type="button"
              onClick={onShare}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-zinc-200 text-zinc-700 hover:bg-zinc-50 transition-colors"
            >
              <Share2 className="size-4" />
              <span className="text-sm font-medium">Share</span>
            </button>
          )}
        </div>

        {/* Primary checkout. Flat ink, not a gradient — the rest of the
            product treats colour as information, never as decoration. */}
        {onCheckout && (
          <button
            type="button"
            onClick={onCheckout}
            disabled={isCheckingOut}
            className={cn(
              "w-full py-4 rounded-2xl font-semibold text-white transition-colors",
              "bg-emerald-600 hover:bg-emerald-700",
              "active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
            )}
          >
            {isCheckingOut ? "Processing…" : "Go to Store"}
          </button>
        )}

        <p className="text-xs text-center text-zinc-500">
          Prices are what shoppers last recorded here. The register is the
          final word.
        </p>
      </div>
    </div>
  );
}

// ============================================
// BASKET TOTAL BAR (Sticky bottom bar)
// ============================================

interface BasketTotalBarProps {
  itemCount: number;
  totalCents: number;
  savingsCents?: number;
  onViewBasket: () => void;
  className?: string;
}

/**
 * BasketTotalBar - Sticky bar at bottom showing basket total
 */
export function BasketTotalBar({
  itemCount,
  totalCents,
  savingsCents,
  onViewBasket,
  className,
}: BasketTotalBarProps) {
  const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;

  if (itemCount === 0) return null;

  return (
    <div className={cn(
      "fixed bottom-0 left-0 right-0 z-40",
      "bg-white border-t border-zinc-200 shadow-lg",
      "safe-area-inset-bottom",
      className
    )}>
      <button
        type="button"
        onClick={onViewBasket}
        className="w-full flex items-center justify-between px-4 py-4 active:bg-zinc-50"
      >
        <div className="flex items-center gap-3">
          <div className="relative">
            <ShoppingBag className="size-6 text-emerald-600" />
            <span className="absolute -top-1.5 -right-1.5 size-5 bg-emerald-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
              {itemCount}
            </span>
          </div>
          <div className="text-left">
            <div className="text-sm text-zinc-500">
              {itemCount} item{itemCount !== 1 ? "s" : ""}
            </div>
            {savingsCents !== undefined && savingsCents > 0 && (
              <div className="text-xs text-green-600 font-medium">
                Saving {formatPrice(savingsCents)}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-lg font-bold text-zinc-900">
            {formatPrice(totalCents)}
          </span>
          <div className="size-8 rounded-full bg-emerald-500 flex items-center justify-center">
            <ChevronRight className="size-5 text-white" />
          </div>
        </div>
      </button>
    </div>
  );
}

// ============================================
// EMPTY BASKET STATE
// ============================================

interface EmptyBasketStateProps {
  suggestions?: Array<{
    id: string;
    name: string;
    itemCount: number;
    onSelect: () => void;
  }>;
  onStartShopping?: () => void;
  onImportList?: () => void;
  className?: string;
}

/**
 * EmptyBasketState - Shown when basket is empty
 */
export function EmptyBasketState({
  suggestions,
  onStartShopping,
  onImportList,
  className,
}: EmptyBasketStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center py-12 px-6", className)}>
      <div className="size-20 rounded-full bg-zinc-100 flex items-center justify-center mb-6">
        <ShoppingBag className="size-10 text-zinc-300" />
      </div>

      <h2 className="text-xl font-semibold text-zinc-900 mb-2">Your basket is empty</h2>
      <p className="text-zinc-500 text-center mb-8 max-w-[280px]">
        Search for products or scan a barcode to start building your list
      </p>

      {/* Quick Actions */}
      <div className="w-full max-w-xs space-y-3">
        {onStartShopping && (
          <button
            type="button"
            onClick={onStartShopping}
            className="w-full py-3.5 rounded-2xl bg-emerald-500 text-white font-semibold hover:bg-emerald-600 active:scale-[0.98] transition-all"
          >
            Start Shopping
          </button>
        )}

        {onImportList && (
          <button
            type="button"
            onClick={onImportList}
            className="w-full py-3.5 rounded-2xl border border-zinc-200 text-zinc-700 font-semibold hover:bg-zinc-50 transition-colors"
          >
            Import a List
          </button>
        )}
      </div>

      {/* Suggestions */}
      {suggestions && suggestions.length > 0 && (
        <div className="w-full max-w-xs mt-10">
          <h3 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide mb-3">
            Popular Lists
          </h3>
          <div className="space-y-2">
            {suggestions.map((list) => (
              <button
                key={list.id}
                type="button"
                onClick={list.onSelect}
                className="w-full flex items-center justify-between p-4 rounded-xl border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50 transition-colors"
              >
                <div className="text-left">
                  <div className="font-medium text-zinc-900">{list.name}</div>
                  <div className="text-sm text-zinc-500">{list.itemCount} items</div>
                </div>
                <ChevronRight className="size-5 text-zinc-300" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================
// CHECKOUT SUCCESS
// ============================================

interface CheckoutSuccessProps {
  storeName: string;
  itemCount: number;
  onDone: () => void;
  onViewReceipt?: () => void;
  className?: string;
}

/**
 * CheckoutSuccess - Shown after successful checkout/list completion
 */
export function CheckoutSuccess({
  storeName,
  itemCount,
  onDone,
  onViewReceipt,
  className,
}: CheckoutSuccessProps) {
  return (
    <div className={cn(
      "flex flex-col items-center justify-center py-16 px-6",
      "animate-in fade-in zoom-in-95 duration-300",
      className
    )}>
      <div className="relative mb-8">
        <div className="size-24 rounded-full bg-green-100 flex items-center justify-center animate-bounce">
          <CheckCircle className="size-14 text-green-500" />
        </div>
        <div className="absolute -inset-4 rounded-full bg-green-100/50 animate-ping" />
      </div>

      <h2 className="text-2xl font-bold text-zinc-900 mb-2">You&apos;re All Set!</h2>
      <p className="text-zinc-500 text-center mb-2">
        {itemCount} item{itemCount !== 1 ? "s" : ""} ready to pick up at
      </p>
      <p className="text-lg font-semibold text-emerald-600 mb-8">{storeName}</p>

      <div className="w-full max-w-xs space-y-3">
        <button
          type="button"
          onClick={onDone}
          className="w-full py-3.5 rounded-2xl bg-emerald-500 text-white font-semibold hover:bg-emerald-600 active:scale-[0.98] transition-all"
        >
          Done
        </button>

        {onViewReceipt && (
          <button
            type="button"
            onClick={onViewReceipt}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl border border-zinc-200 text-zinc-700 font-semibold hover:bg-zinc-50 transition-colors"
          >
            <Receipt className="size-5" />
            View Summary
          </button>
        )}
      </div>
    </div>
  );
}

// ============================================
// PICKUP MODE BANNER
// ============================================

interface PickupModeBannerProps {
  storeName: string;
  estimatedReadyTime?: string;
  onDismiss?: () => void;
  className?: string;
}

/**
 * PickupModeBanner - Shows when in-store pickup mode
 */
export function PickupModeBanner({
  storeName,
  estimatedReadyTime,
  onDismiss,
  className,
}: PickupModeBannerProps) {
  return (
    <div className={cn(
      "bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-emerald-100 px-4 py-3",
      className
    )}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="shrink-0 size-10 rounded-full bg-emerald-500 text-white flex items-center justify-center">
            <Truck className="size-5" />
          </div>
          <div>
            <div className="font-medium text-emerald-900">In-Store Pickup</div>
            <div className="text-sm text-emerald-700">
              {storeName}
              {estimatedReadyTime && ` · Ready by ${estimatedReadyTime}`}
            </div>
          </div>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="shrink-0 text-xs font-medium text-emerald-600 hover:text-emerald-800"
          >
            Change
          </button>
        )}
      </div>
    </div>
  );
}
