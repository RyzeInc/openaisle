"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { ProductImage } from "@/components/ui/product-image";
import { ConfidencePill } from "@/components/ui/confidence-pill";
import {
  Check,
  AlertCircle,
  ChevronRight,
  Store,
  Calendar,
  Receipt,
  Edit3,
  SkipForward,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import type { ReceiptItem, ReceiptMetadata, ConfidenceLevel } from "@/lib/receipt/types";

interface ReceiptItemsGridProps {
  items: ReceiptItem[];
  metadata: ReceiptMetadata;
  currentReviewIndex: number;
  reviewedItems: Set<string>;
  onSelectItem: (index: number) => void;
  onConfirmItem: (id: string) => void;
  onSkipItem: (id: string) => void;
  onConfirmAll: () => void;
  className?: string;
}

/**
 * ReceiptItemsGrid - Review grid for parsed receipt items
 * 
 * Shows:
 * - Receipt metadata (store, date, totals)
 * - All parsed items with match status
 * - Quick confirm/skip actions
 * - Overall progress
 */
export function ReceiptItemsGrid({
  items,
  metadata,
  currentReviewIndex,
  reviewedItems,
  onSelectItem,
  onConfirmItem,
  onSkipItem,
  onConfirmAll,
  className,
}: ReceiptItemsGridProps) {
  // Filter to only product items (not tax, subtotal, etc.)
  const productItems = items.filter(
    item => !item.flags.isTaxLine && !item.flags.isSubtotal && !item.flags.isTotal && !item.flags.isPaymentLine
  );
  
  const confirmedCount = productItems.filter(i => reviewedItems.has(i.id)).length;
  const totalCount = productItems.length;
  const progressPercent = totalCount > 0 ? Math.round((confirmedCount / totalCount) * 100) : 0;
  
  // Items needing review (low confidence or flagged)
  const needsReviewItems = productItems.filter(i => i.flags.needsReview && !reviewedItems.has(i.id));
  
  // Format price
  const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  
  // Format date
  const formatDate = (date: Date | null) => {
    if (!date) return null;
    return date.toLocaleDateString("en-US", { 
      weekday: "short",
      month: "short", 
      day: "numeric",
      year: "numeric",
    });
  };

  return (
    <div className={cn("flex flex-col min-h-full bg-[#F4EFE6]", className)}>
      {/* Header with receipt info */}
      <div className="px-4 pt-6 pb-4 border-b border-black/10">
        <div className="flex items-start gap-3 mb-4">
          <div className="p-2.5 rounded-2xl bg-[#6c47ff]/10">
            <Receipt className="size-6 text-[#6c47ff]" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-black">
              {metadata.storeName || "Receipt Review"}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-sm text-black/60 mt-1">
              {metadata.receiptDate && (
                <span className="flex items-center gap-1">
                  <Calendar className="size-3.5" />
                  {formatDate(metadata.receiptDate)}
                </span>
              )}
              {metadata.total && (
                <span className="font-medium text-black">
                  Total: {formatPrice(metadata.total * 100)}
                </span>
              )}
            </div>
          </div>
        </div>
        
        {/* Progress bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-black/60">Progress</span>
            <span className="font-medium text-black">{confirmedCount} / {totalCount} items</span>
          </div>
          <div className="h-2 rounded-full bg-black/10 overflow-hidden">
            <div 
              className="h-full bg-[#6c47ff] rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
        
        {/* Needs review alert */}
        {needsReviewItems.length > 0 && (
          <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200/50 flex items-start gap-2">
            <AlertCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-800">
              <span className="font-medium">{needsReviewItems.length} items</span> need your review
            </div>
          </div>
        )}
      </div>
      
      {/* Items list */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
        {productItems.map((item, index) => {
          const isReviewed = reviewedItems.has(item.id);
          const isSelected = index === currentReviewIndex;
          
          return (
            <div
              key={item.id}
              onClick={() => onSelectItem(index)}
              className={cn(
                "w-full flex items-center gap-3 p-3 rounded-2xl transition-all text-left cursor-pointer",
                isSelected && "ring-2 ring-[#6c47ff] bg-white shadow-lg",
                isReviewed && !isSelected && "bg-emerald-50/50 border border-emerald-200/50",
                !isReviewed && !isSelected && "bg-white/70 border border-black/10",
                item.flags.needsReview && !isReviewed && "border-amber-300"
              )}
            >
              {/* Product image or status icon */}
              <div className="relative shrink-0">
                {item.matchedProduct?.imageUrl ? (
                  <ProductImage
                    src={item.matchedProduct.imageUrl}
                    alt={item.productName}
                    size="md"
                  />
                ) : (
                  <div className="size-12 rounded-xl bg-black/5 flex items-center justify-center">
                    <Store className="size-5 text-black/40" />
                  </div>
                )}
                
                {/* Status badge */}
                {isReviewed && (
                  <div className="absolute -top-1 -right-1 p-0.5 rounded-full bg-emerald-500">
                    <Check className="size-3 text-white" />
                  </div>
                )}
              </div>
              
              {/* Item info */}
              <div className="flex-1 min-w-0">
                <p className={cn(
                  "font-medium truncate",
                  isReviewed ? "text-emerald-700" : "text-black"
                )}>
                  {item.matchedProduct?.name || item.productName}
                </p>
                
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-sm font-semibold text-black">
                    ${item.totalPrice.toFixed(2)}
                  </span>
                  {item.quantity > 1 && (
                    <span className="text-xs text-black/50">
                      x{item.quantity}
                    </span>
                  )}
                  <ConfidencePill 
                    confidence={item.matchConfidence} 
                    className="scale-90"
                  />
                </div>
                
                {/* Match info */}
                {item.matchedProduct && (
                  <p className="text-xs text-black/40 mt-0.5 truncate">
                    Matched: {item.matchedProduct.brand || ""} {item.matchedProduct.sizeText || ""}
                  </p>
                )}
              </div>
              
              {/* Quick actions */}
              <div className="flex items-center gap-1 shrink-0">
                {!isReviewed && (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onConfirmItem(item.id);
                      }}
                      className="p-2 rounded-full bg-emerald-100 text-emerald-600 hover:bg-emerald-200 transition-colors"
                    >
                      <CheckCircle2 className="size-4" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSkipItem(item.id);
                      }}
                      className="p-2 rounded-full bg-black/5 text-black/40 hover:bg-black/10 transition-colors"
                    >
                      <SkipForward className="size-4" />
                    </button>
                  </>
                )}
                <ChevronRight className={cn(
                  "size-5 transition-transform",
                  isSelected ? "text-[#6c47ff]" : "text-black/20"
                )} />
              </div>
            </div>
          );
        })}
      </div>
      
      {/* Totals summary */}
      <div className="px-4 py-3 border-t border-black/10 bg-white/50">
        <div className="space-y-1 text-sm">
          {metadata.subtotal && (
            <div className="flex justify-between text-black/60">
              <span>Subtotal</span>
              <span>${metadata.subtotal.toFixed(2)}</span>
            </div>
          )}
          {metadata.taxTotal && (
            <div className="flex justify-between text-black/60">
              <span>Tax</span>
              <span>${metadata.taxTotal.toFixed(2)}</span>
            </div>
          )}
          {metadata.total && (
            <div className="flex justify-between font-semibold text-black pt-1 border-t border-black/10">
              <span>Total</span>
              <span>${metadata.total.toFixed(2)}</span>
            </div>
          )}
        </div>
      </div>
      
      {/* Bottom action */}
      <div className="p-4 pb-8 border-t border-black/10 bg-white">
        <button
          onClick={onConfirmAll}
          disabled={confirmedCount < totalCount}
          className={cn(
            "w-full flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5",
            "text-sm font-semibold transition-all active:scale-[0.98]",
            confirmedCount >= totalCount
              ? "bg-[#6c47ff] text-white"
              : "bg-black/10 text-black/40 cursor-not-allowed"
          )}
        >
          <Check className="size-4" />
          {confirmedCount >= totalCount 
            ? "Save All Prices" 
            : `Review ${totalCount - confirmedCount} more items`
          }
        </button>
        
        <p className="text-center text-xs text-black/50 mt-2">
          Your contributions help others shop smarter 🙏
        </p>
      </div>
    </div>
  );
}
