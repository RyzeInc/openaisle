"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { AddablePhoto } from "@/components/ui/product-image";
import { ConfidencePill } from "@/components/ui/confidence-pill";
import {
  Check,
  AlertCircle,
  ChevronRight,
  Calendar,
  Receipt,
  SkipForward,
  X,
  CheckCircle2,
  Loader2,
  Pencil,
} from "lucide-react";
import type { ReceiptItem, ReceiptMetadata } from "@/lib/receipt/types";
import { hasNoBarcode } from "@/lib/productNames";
import { ReceiptPriceDetail } from "./ReceiptPriceDetail";

interface ReceiptItemsGridProps {
  items: ReceiptItem[];
  metadata: ReceiptMetadata;
  currentReviewIndex: number;
  reviewedItems: Set<string>;
  onSelectItem: (index: number) => void;
  onConfirmItem: (id: string) => void;
  onSkipItem: (id: string) => void;
  onConfirmAll: () => void;
  /** The second look at every match, once they've all been reviewed. */
  check?: "checking" | "failed" | "done";
  onRetryCheck?: () => void;
  /** Leave without saving. */
  onLeave?: () => void;
  /** Leave, but keep it on the phone. */
  onFinishLater?: () => void;
  /** Questions to settle first, such as which store it's from. */
  notices?: React.ReactNode;
  /** Why it can't be saved until they are. */
  blocked?: string;
  isSaving?: boolean;
  onAddPhoto?: (item: ReceiptItem, file: File) => void;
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
  check,
  onRetryCheck,
  onLeave,
  onFinishLater,
  notices,
  blocked,
  isSaving,
  onAddPhoto,
  className,
}: ReceiptItemsGridProps) {
  const listRef = React.useRef<HTMLDivElement>(null);
  // The list is rebuilt after each item, so go back to where they were.
  const selectedRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (currentReviewIndex > 0) selectedRef.current?.scrollIntoView({ block: "center" });
  }, [currentReviewIndex]);

  const [isLeaving, setIsLeaving] = React.useState(false);

  // Filter to only product items (not tax, subtotal, etc.)
  const productItems = items.filter(
    item => !item.flags.isTaxLine && !item.flags.isSubtotal && !item.flags.isTotal && !item.flags.isPaymentLine
  );
  
  const confirmedCount = productItems.filter(i => reviewedItems.has(i.id)).length;
  const totalCount = productItems.length;
  const savedCount = productItems.filter(i => reviewedItems.has(i.id) && !i.skipped && i.matchedProduct).length;
  const progressPercent = totalCount > 0 ? Math.round((confirmedCount / totalCount) * 100) : 0;
  
  // Items needing review (low confidence or flagged)
  const needsReviewItems = productItems.filter(i => i.flags.needsReview && !reviewedItems.has(i.id));
  const doubted = productItems.filter(i => i.checkNote && !reviewedItems.has(i.id)).length;
  const allReviewed = confirmedCount >= totalCount;
  const isAddingPhoto = productItems.some(i => i.photo && !i.photo.storageId && !i.skipped);
  const ready = allReviewed && savedCount > 0 && check !== "checking" && !isAddingPhoto && !isSaving;
  const canSave = ready && !blocked;
  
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
    <div className={cn("relative flex h-full flex-col bg-[#F4EFE6]", className)}>
      {/* Everything but the save button scrolls */}
      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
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
                  {metadata.receiptTime &&
                    `, ${metadata.receiptDate.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`}
                </span>
              )}
              {metadata.total && (
                <span className="font-medium text-black">
                  Total: {formatPrice(metadata.total * 100)}
                </span>
              )}
            </div>
          </div>
          {onLeave && (
            <button
              type="button"
              onClick={() => setIsLeaving(true)}
              aria-label="Leave this receipt"
              className="-mr-1 -mt-1 flex size-11 shrink-0 items-center justify-center rounded-full bg-black/5 text-black/60"
            >
              <X className="size-5" />
            </button>
          )}
        </div>
        
        {notices}

        {/* Progress bar */}
        <div className={cn("space-y-2", notices && "mt-4")}>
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
              {doubted > 0 ? (
                <>
                  <span className="font-medium">{doubted} {doubted === 1 ? "match" : "matches"}</span>{" "}
                  didn&apos;t look right on the double-check
                </>
              ) : (
                <>
                  <span className="font-medium">{needsReviewItems.length} {needsReviewItems.length === 1 ? "item" : "items"}</span>{" "}
                  {needsReviewItems.length === 1 ? "needs" : "need"} your review
                </>
              )}
            </div>
          </div>
        )}
      </div>
      
      {/* Items list */}
      <div className="px-4 py-3 space-y-2">
        {productItems.map((item) => {
          const index = items.indexOf(item);
          const isReviewed = reviewedItems.has(item.id);
          const isSelected = index === currentReviewIndex;
          // Only something that will really be saved gets a green check.
          const isGuess = item.matchedProduct?.nameFrom === "reader";
          const isByName = hasNoBarcode(item.matchedProduct?.upc);
          const isDone = isReviewed && !item.skipped && !!item.matchedProduct;
          const brand = item.matchedProduct?.brand || item.brand;
          const detail = [brand, item.matchedProduct?.sizeText].filter(Boolean).join(" · ");
          
          return (
            <div
              key={item.id}
              ref={isSelected ? selectedRef : undefined}
              onClick={() => onSelectItem(index)}
              className={cn(
                "w-full flex items-center gap-3 p-3 rounded-2xl transition-all text-left cursor-pointer",
                isSelected && "ring-2 ring-[#6c47ff] bg-white shadow-lg",
                isDone && !isSelected && "bg-emerald-50/50 border border-emerald-200/50",
                item.skipped && "opacity-60",
                isReviewed && !isDone && !isSelected && "bg-white/40 border border-black/10",
                !isReviewed && !isSelected && "bg-white/70 border border-black/10",
                item.flags.needsReview && !isReviewed && "border-amber-300"
              )}
            >
              {/* Product image or status icon */}
              <div className="relative shrink-0">
                <AddablePhoto
                  src={item.matchedProduct?.imageUrl ?? item.photo?.url}
                  alt={item.matchedProduct?.name || item.packageRead?.name || item.productName}
                  className="size-16"
                  adding={!!item.photo && !item.photo.storageId}
                  onAdd={onAddPhoto && ((file) => onAddPhoto(item, file))}
                />
                
                {/* Status badge */}
                {isDone && (
                  <div className="absolute -top-1 -right-1 p-0.5 rounded-full bg-emerald-500">
                    <Check className="size-3 text-white" />
                  </div>
                )}
              </div>
              
              {/* Item info */}
              <div className="flex-1 min-w-0">
                <p className={cn(
                  "font-medium line-clamp-2 leading-snug",
                  isDone ? "text-emerald-700" : "text-black"
                )}>
                  {item.matchedProduct?.name || item.packageRead?.name || item.productName}
                </p>
                
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-sm font-semibold text-black">
                    ${item.totalPrice.toFixed(2)}
                  </span>
                  {item.skipped ? (
                    <span className="text-xs text-black/50">Skipped</span>
                  ) : (
                    item.matchedProduct && !isGuess && !isByName && !(item.checkNote && !isReviewed) && (
                      <ConfidencePill confidence={item.matchConfidence} className="scale-90" />
                    )
                  )}
                </div>
                <ReceiptPriceDetail item={item} className="text-xs" />
                
                {/* Match info */}
                {detail && <p className="mt-0.5 truncate text-xs text-black/50">{detail}</p>}
                {!item.matchedProduct && !item.skipped && (
                  <p className="mt-0.5 text-xs font-medium text-amber-700">
                    {item.searchFailed ? "Couldn't search. Tap to try again" : "No barcode found. Tap to check the name"}
                  </p>
                )}
                {isByName && !item.skipped && <p className="mt-0.5 text-xs text-black/50">By name, no barcode yet</p>}
                {isGuess && !isReviewed && !item.checkNote && (
                  <p className="mt-0.5 text-xs font-medium text-amber-700">This name is a guess. Tap to check it</p>
                )}
                {item.checkNote && !isReviewed && (
                  <p className="mt-1 text-xs font-medium text-amber-700">{item.checkNote}</p>
                )}
                {/* The row opens the item anyway. This says so. */}
                {item.matchedProduct && !isGuess && (
                  <p className="mt-1 text-xs font-semibold text-[#5a37e0]">{isReviewed ? "Change" : "Not right? Fix it"}</p>
                )}
                {!item.matchedProduct && isReviewed && (
                  <p className="mt-1 text-xs font-semibold text-[#5a37e0]">Change</p>
                )}
              </div>
              
              {/* Quick actions */}
              <div className="flex items-center gap-1 shrink-0">
                {!isReviewed && (
                  <>
                    {isGuess || !item.matchedProduct ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectItem(index);
                        }}
                        aria-label={`Check the name of ${item.productName}`}
                        className="p-2 rounded-full bg-amber-100 text-amber-700 hover:bg-amber-200 transition-colors"
                      >
                        <Pencil className="size-4" />
                      </button>
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onConfirmItem(item.id);
                        }}
                        aria-label={`Confirm ${item.productName}`}
                        className="p-2 rounded-full bg-emerald-100 text-emerald-600 hover:bg-emerald-200 transition-colors"
                      >
                        <CheckCircle2 className="size-4" />
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSkipItem(item.id);
                      }}
                      aria-label={`Skip ${item.productName}`}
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
          {!!metadata.totalSavings && (
            <div className="flex justify-between text-black/60">
              <span>Savings</span>
              <span>-${Math.abs(metadata.totalSavings).toFixed(2)}</span>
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
      
      </div>

      {/* Bottom action */}
      <div className="shrink-0 border-t border-black/10 bg-white p-4">
        {allReviewed && check === "failed" && (
          <p role="status" className="mb-3 text-center text-sm text-amber-800">
            Couldn&apos;t double-check the matches.{" "}
            <button onClick={onRetryCheck} className="font-semibold underline">Try again</button>
          </p>
        )}
        {allReviewed && check === "done" && savedCount > 0 && (
          <p role="status" className="mb-3 flex items-center justify-center gap-1.5 text-sm text-emerald-700">
            <CheckCircle2 className="size-4" /> Every match double-checked against the receipt
          </p>
        )}
        <button
          onClick={() => (blocked ? listRef.current?.scrollTo({ top: 0, behavior: "smooth" }) : onConfirmAll())}
          disabled={!ready}
          className={cn(
            "w-full flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5",
            "text-sm font-semibold transition-all active:scale-[0.98]",
            ready && blocked
              ? "bg-amber-400 text-amber-950"
              : canSave
              ? "bg-[#6c47ff] text-white"
              : "bg-black/10 text-black/40 cursor-not-allowed"
          )}
        >
          {check === "checking" || isSaving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
          {isSaving
            ? "Saving…"
            : allReviewed
            ? isAddingPhoto
              ? "Adding your photo…"
              : check === "checking"
              ? "Double-checking every match…"
              : savedCount > 0 && blocked
              ? blocked
              : savedCount > 0
              ? `Save ${savedCount} ${savedCount === 1 ? "price" : "prices"}`
              : "Nothing to save"
            : `Review ${totalCount - confirmedCount} more ${totalCount - confirmedCount === 1 ? "item" : "items"}`
          }
        </button>
        
        <p className="text-center text-xs text-black/50 mt-2">
          {allReviewed && savedCount === 0
            ? "Every item was skipped. Tap one to save it after all."
            : "Your contributions help others shop smarter 🙏"}
        </p>
      </div>

      {isLeaving && (
        <div className="absolute inset-0 z-30 flex items-end bg-black/50 p-4" onClick={() => setIsLeaving(false)}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label="Leave this receipt?"
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-3xl bg-white p-5 text-center"
          >
            <h3 className="text-lg font-semibold text-black">Leave this receipt?</h3>
            <p className="mt-1 text-sm text-black/60">None of its prices have been saved yet.</p>
            <button type="button" autoFocus onClick={() => setIsLeaving(false)} className="mt-4 h-12 w-full rounded-2xl bg-[#6c47ff] font-semibold text-white">
              Keep going
            </button>
            {onFinishLater && (
              <button type="button" onClick={onFinishLater} className="mt-2 h-12 w-full rounded-2xl bg-black/5 font-semibold text-black/70">
                Finish it later
              </button>
            )}
            <button type="button" onClick={onLeave} className="mt-2 h-12 w-full rounded-2xl bg-black/5 font-semibold text-red-700">
              Throw it away
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
