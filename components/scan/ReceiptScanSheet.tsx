/**
 * ⚠️ UNUSED — NOT RENDERED ANYWHERE.
 *
 * The live receipt flow is in `app/scan/ScanTab.tsx` (capture → parse →
 * review → `handleSaveReceipt`). This sheet is an earlier, self-contained
 * take on the same flow and is currently dead code.
 *
 * It is kept rather than deleted because it still contains a working
 * `confirmReceiptScan` call and item-review UI worth mining. Note that it
 * does NOT pass `receiptMeta`, so anything saved through it would lose the
 * store/geo/totals metadata the ScanTab path now persists.
 *
 * If you revive it: pass `receiptMeta` and record the learning signals
 * (`receiptTraining.recordLines` + `learnFromConfirmation`) as ScanTab does.
 * Otherwise delete it — do not wire it up as-is.
 */
"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

// Components
import { ReceiptCapture } from "./ReceiptCapture";
import { ReceiptProcessing } from "./ReceiptProcessing";
import { ReceiptItemsGrid } from "./ReceiptItemsGrid";
import { ReceiptItemReview } from "./ReceiptItemReview";

// Receipt processing
import {
  processReceipt,
  searchProductsForItem,
  extractTrainingData,
  type ParsedReceipt,
  type ReceiptItem,
  type ProcessingStep,
  type ProductSearchResult,
} from "@/lib/receipt";

// Icons
import {
  X,
  ChevronLeft,
  Store,
  Receipt,
  CheckCircle2,
} from "lucide-react";

// ============================================
// TYPES
// ============================================

type ReceiptPhase =
  | "capture"
  | "processing"
  | "review"
  | "itemDetail"
  | "saving"
  | "complete";

interface ReceiptState {
  phase: ReceiptPhase;
  capturedImage: string | null;
  processingStep: ProcessingStep | null;
  processingProgress: number;
  parsedReceipt: ParsedReceipt | null;
  currentItemIndex: number;
  reviewedItems: Set<string>;
  searchResults: ProductSearchResult[];
  isSearching: boolean;
  error: string | null;
}

const initialState: ReceiptState = {
  phase: "capture",
  capturedImage: null,
  processingStep: null,
  processingProgress: 0,
  parsedReceipt: null,
  currentItemIndex: 0,
  reviewedItems: new Set(),
  searchResults: [],
  isSearching: false,
  error: null,
};

export interface ReceiptScanSheetProps {
  /** Whether the sheet is open */
  isOpen: boolean;
  /** Close handler - switches back to barcode mode */
  onClose: () => void;
  /** Selected store info */
  storeId: string;
  storeName: string;
  chainName?: string;
  /** Owner key for data attribution */
  ownerKey?: string;
  /** Called when receipt items are successfully saved */
  onSaveComplete?: (itemCount: number) => void;
  /** Called when user ends trip (taps X on store chip) */
  onEndTrip?: () => void;
  /** Torch controls (passed through from parent scanner) */
  torchAvailable?: boolean;
  torchOn?: boolean;
  onToggleTorch?: () => void;
  className?: string;
}

// ============================================
// COMPONENT
// ============================================

export function ReceiptScanSheet({
  isOpen,
  onClose,
  storeId,
  storeName,
  chainName,
  ownerKey,
  onSaveComplete,
  onEndTrip,
  torchAvailable = false,
  torchOn = false,
  onToggleTorch,
  className,
}: ReceiptScanSheetProps) {
  // State
  const [state, setState] = React.useState<ReceiptState>(initialState);

  // Convex mutations
  const confirmReceiptScan = useMutation(api.scans.confirmReceiptScan);
  const addTrainingData = useMutation(api.trainingQueries.addReceiptTrainingData);

  // Reset state when closed
  React.useEffect(() => {
    if (!isOpen) {
      // Delay reset to allow close animation
      const timer = setTimeout(() => {
        setState(initialState);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // ============================================
  // HANDLERS
  // ============================================

  // Back navigation within sheet
  const handleBack = () => {
    setState((prev) => {
      switch (prev.phase) {
        case "capture":
          onClose();
          return prev;
        case "processing":
          return { ...prev, phase: "capture", capturedImage: null };
        case "review":
          return {
            ...prev,
            phase: "capture",
            parsedReceipt: null,
            capturedImage: null,
          };
        case "itemDetail":
          return { ...prev, phase: "review" };
        case "saving":
          return prev; // Can't go back during save
        case "complete":
          onClose();
          return prev;
        default:
          return prev;
      }
    });
  };

  // Receipt capture
  const handleCapture = async (imageDataUrl: string) => {
    setState((prev) => ({
      ...prev,
      capturedImage: imageDataUrl,
      phase: "processing",
      processingStep: "uploading",
      processingProgress: 0,
      error: null,
    }));

    try {
      // Get store context for better matching
      const storeContext = {
        chainName: chainName || storeName,
        storeName: storeName,
      };

      // Process receipt
      const parsed = await processReceipt(
        imageDataUrl,
        storeContext,
        (step, progress) => {
          setState((prev) => ({
            ...prev,
            processingStep: step,
            processingProgress: progress,
          }));
        }
      );

      setState((prev) => ({
        ...prev,
        parsedReceipt: parsed,
        phase: "review",
        currentItemIndex: 0,
        reviewedItems: new Set(),
      }));
    } catch (err) {
      console.error("[ReceiptScanSheet] Processing error:", err);
      setState((prev) => ({
        ...prev,
        phase: "capture",
        capturedImage: null,
        error: "Failed to process receipt. Please try again.",
      }));
    }
  };

  // Select item for detailed review
  const handleSelectItem = (index: number) => {
    setState((prev) => ({
      ...prev,
      currentItemIndex: index,
      phase: "itemDetail",
      searchResults: [],
    }));
  };

  // Confirm item
  const handleConfirmItem = (itemId: string) => {
    setState((prev) => {
      const newReviewed = new Set(prev.reviewedItems);
      newReviewed.add(itemId);
      return {
        ...prev,
        reviewedItems: newReviewed,
        phase: "review",
      };
    });
  };

  // Skip item
  const handleSkipItem = (itemId: string) => {
    setState((prev) => {
      const newReviewed = new Set(prev.reviewedItems);
      newReviewed.add(itemId);
      return {
        ...prev,
        reviewedItems: newReviewed,
        phase: "review",
      };
    });
  };

  // Edit item
  const handleEditItem = (itemId: string, data: Partial<ReceiptItem>) => {
    if (!state.parsedReceipt) return;

    setState((prev) => {
      if (!prev.parsedReceipt) return prev;

      const updatedItems = prev.parsedReceipt.items.map((item) =>
        item.id === itemId ? { ...item, ...data } : item
      );

      return {
        ...prev,
        parsedReceipt: {
          ...prev.parsedReceipt,
          items: updatedItems,
        },
      };
    });
  };

  // Search products
  const handleSearchProduct = async (query: string) => {
    setState((prev) => ({ ...prev, isSearching: true, searchResults: [] }));

    try {
      const results = await searchProductsForItem(query);
      setState((prev) => ({ ...prev, searchResults: results, isSearching: false }));
    } catch (err) {
      console.error("[ReceiptScanSheet] Search error:", err);
      setState((prev) => ({ ...prev, isSearching: false }));
    }
  };

  // Select product from search
  const handleSelectProduct = (product: ProductSearchResult) => {
    if (!state.parsedReceipt) return;

    const currentItem = state.parsedReceipt.items[state.currentItemIndex];
    if (!currentItem) return;

    handleEditItem(currentItem.id, {
      matchedProduct: {
        upc: product.upc,
        name: product.name,
        brand: product.brand,
        sizeText: product.sizeText,
        imageUrl: product.imageUrl,
        categories: product.categories,
      },
      matchConfidence: "high",
      matchMethod: "user_selected",
      userCorrected: true,
      correctedData: {
        productName: product.name,
        selectedProductUpc: product.upc,
      },
    });

    // Mark as reviewed and go back to grid
    handleConfirmItem(currentItem.id);
  };

  // Quick confirm from grid
  const handleQuickConfirm = (itemId: string) => {
    setState((prev) => {
      const newReviewed = new Set(prev.reviewedItems);
      newReviewed.add(itemId);
      return { ...prev, reviewedItems: newReviewed };
    });
  };

  // Quick skip from grid
  const handleQuickSkip = (itemId: string) => {
    if (!state.parsedReceipt) return;

    setState((prev) => {
      if (!prev.parsedReceipt) return prev;

      const updatedItems = prev.parsedReceipt.items.map((item) =>
        item.id === itemId ? { ...item, skipped: true } : item
      );

      const newReviewed = new Set(prev.reviewedItems);
      newReviewed.add(itemId);

      return {
        ...prev,
        parsedReceipt: { ...prev.parsedReceipt, items: updatedItems },
        reviewedItems: newReviewed,
      };
    });
  };

  // Save all confirmed items
  const handleSaveAll = async () => {
    if (!state.parsedReceipt) return;

    setState((prev) => ({ ...prev, phase: "saving", error: null }));

    try {
      // Filter items to save (reviewed, has product, has price, not skipped)
      const itemsToSave = state.parsedReceipt.items.filter((item) => {
        const isReviewed = state.reviewedItems.has(item.id);
        const hasProduct = item.matchedProduct?.upc;
        const hasPrice = item.totalPrice > 0;
        const notSkipped = !item.skipped;
        return isReviewed && hasProduct && hasPrice && notSkipped;
      });

      if (itemsToSave.length === 0) {
        setState((prev) => ({
          ...prev,
          phase: "complete",
        }));
        return;
      }

      // Generate batch ID
      const batchId = `receipt-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      // Save via batch mutation
      await confirmReceiptScan({
        ownerKey,
        storeId: storeId as Id<"stores">,
        items: itemsToSave.map((item) => ({
          upc: item.matchedProduct!.upc,
          productName: item.matchedProduct?.name || item.productName,
          priceCents: Math.round(item.totalPrice * 100),
          priceBasis: "each",
          quantity: item.quantity,
          matchConfidence: item.matchConfidence,
          matchMethod: item.matchMethod,
        })),
        receiptDate: state.parsedReceipt.metadata.receiptDate?.getTime(),
        batchId,
      });

      // Extract and save training data (best-effort)
      const trainingData = extractTrainingData(state.parsedReceipt, chainName);
      for (const example of trainingData) {
        try {
          await addTrainingData({
            ownerKey,
            ...example,
          });
        } catch {
          // Training data save is best-effort
        }
      }

      setState((prev) => ({ ...prev, phase: "complete" }));
      onSaveComplete?.(itemsToSave.length);
    } catch (err) {
      console.error("[ReceiptScanSheet] Save error:", err);
      setState((prev) => ({
        ...prev,
        phase: "review",
        error: "Failed to save. Please try again.",
      }));
    }
  };

  // ============================================
  // RENDER
  // ============================================

  if (!isOpen) return null;

  const currentItem =
    state.parsedReceipt?.items[state.currentItemIndex] || null;
  
  // Capture and Processing phases use dark scanner-style UI
  const isDarkPhase = state.phase === "capture" || state.phase === "processing";

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex flex-col",
        isDarkPhase ? "bg-black" : "bg-[#F4EFE6]",
        "animate-in fade-in duration-200",
        className
      )}
    >
      {/* Content based on phase */}
      <div className="flex-1 overflow-hidden relative">
        {/* Capture - fullscreen camera */}
        {state.phase === "capture" && (
          <ReceiptCapture
            onCapture={handleCapture}
            onSwitchToBarcode={onClose}
            storeName={storeName}
            chainName={chainName}
            onEndTrip={onEndTrip || onClose}
            torchAvailable={torchAvailable}
            torchOn={torchOn}
            onToggleTorch={onToggleTorch}
            className="h-full"
          />
        )}

        {/* Processing - dark scanner style */}
        {state.phase === "processing" && state.processingStep && (
          <ReceiptProcessing
            step={state.processingStep}
            progress={state.processingProgress}
            className="h-full"
          />
        )}

        {/* Review - light UI with header */}
        {(state.phase === "review" || state.phase === "saving") &&
          state.parsedReceipt && (
            <div className="h-full flex flex-col">
              {/* Minimal header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-black/10">
                <button
                  onClick={handleBack}
                  className="p-2 -ml-2 rounded-xl hover:bg-black/5 transition-colors"
                >
                  <ChevronLeft className="size-5 text-black" />
                </button>
                <div className="flex items-center gap-2 text-sm text-black/60">
                  <Store className="size-4" />
                  <span>{chainName || storeName}</span>
                </div>
                <div className="w-9" />
              </div>
              <ReceiptItemsGrid
                items={state.parsedReceipt.items}
                metadata={state.parsedReceipt.metadata}
                currentReviewIndex={state.currentItemIndex}
                reviewedItems={state.reviewedItems}
                onSelectItem={handleSelectItem}
                onConfirmItem={handleQuickConfirm}
                onSkipItem={handleQuickSkip}
                onConfirmAll={handleSaveAll}
                className="flex-1 overflow-auto"
              />
            </div>
          )}

        {/* Item Detail */}
        {state.phase === "itemDetail" && currentItem && (
          <ReceiptItemReview
            item={currentItem}
            onConfirm={() => handleConfirmItem(currentItem.id)}
            onSkip={() => handleSkipItem(currentItem.id)}
            onEdit={(data) => handleEditItem(currentItem.id, data)}
            onSearchProduct={handleSearchProduct}
            onSelectProduct={handleSelectProduct}
            searchResults={state.searchResults}
            isSearching={state.isSearching}
            onClose={() => setState(prev => ({ ...prev, phase: "review" }))}
            className="h-full"
          />
        )}

        {/* Complete - success overlay */}
        {state.phase === "complete" && (
          <div className="h-full bg-black flex flex-col items-center justify-center p-8">
            <div className="size-20 rounded-full bg-white/10 flex items-center justify-center mb-6">
              <CheckCircle2 className="size-10 text-white" />
            </div>
            <h2 className="text-xl font-semibold text-white mb-2">
              Prices Saved
            </h2>
            <p className="text-sm text-white/60 text-center mb-8">
              Thanks for helping the community 🙏
            </p>
            <button
              onClick={onClose}
              className="px-8 py-3 bg-white text-black rounded-xl font-medium hover:bg-white/90 transition-colors"
            >
              Done
            </button>
          </div>
        )}
      </div>

      {/* Error toast */}
      {state.error && (
        <div className="absolute bottom-6 left-4 right-4 p-4 rounded-2xl bg-red-500/90 backdrop-blur text-white text-sm">
          {state.error}
          <button
            onClick={() => setState((prev) => ({ ...prev, error: null }))}
            className="absolute top-2 right-2 p-1 hover:bg-white/10 rounded-full"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
