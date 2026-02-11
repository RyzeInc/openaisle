"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { ProductImage } from "@/components/ui/product-image";
import { ConfidencePill } from "@/components/ui/confidence-pill";
import { Button } from "@/components/ui/button";
import {
  Check,
  X,
  Search,
  Edit3,
  SkipForward,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Store,
  Loader2,
} from "lucide-react";
import type { ReceiptItem, ProductSearchResult } from "@/lib/receipt/types";

interface ReceiptItemReviewProps {
  item: ReceiptItem;
  onConfirm: () => void;
  onEdit: (data: Partial<ReceiptItem>) => void;
  onSkip: () => void;
  onSearchProduct: (query: string) => void;
  searchResults: ProductSearchResult[];
  isSearching: boolean;
  onSelectProduct: (product: ProductSearchResult) => void;
  onClose: () => void;
  className?: string;
}

/**
 * ReceiptItemReview - Detailed review dialog for a single receipt item
 * 
 * Allows user to:
 * - Confirm matched product
 * - Search for a different product
 * - Edit price/quantity
 * - Skip item
 */
export function ReceiptItemReview({
  item,
  onConfirm,
  onEdit,
  onSkip,
  onSearchProduct,
  searchResults,
  isSearching,
  onSelectProduct,
  onClose,
  className,
}: ReceiptItemReviewProps) {
  const [isEditing, setIsEditing] = React.useState(false);
  const [showSearch, setShowSearch] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState(item.productName);
  const [editedPrice, setEditedPrice] = React.useState(item.totalPrice.toFixed(2));
  const [editedQuantity, setEditedQuantity] = React.useState(item.quantity.toString());
  const [showAlternatives, setShowAlternatives] = React.useState(false);
  
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  
  // Focus search input when search is shown
  React.useEffect(() => {
    if (showSearch && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [showSearch]);
  
  // Handle search submit
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      onSearchProduct(searchQuery.trim());
    }
  };
  
  // Handle price edit save
  const handleSaveEdit = () => {
    const price = parseFloat(editedPrice);
    const quantity = parseInt(editedQuantity, 10);
    
    if (!isNaN(price) && price > 0 && !isNaN(quantity) && quantity > 0) {
      onEdit({
        totalPrice: price,
        quantity,
        userCorrected: true,
        correctedData: {
          ...item.correctedData,
          price,
          quantity,
        },
      });
      setIsEditing(false);
    }
  };
  
  // Handle product selection
  const handleSelectProduct = (product: ProductSearchResult) => {
    onSelectProduct(product);
    setShowSearch(false);
  };

  return (
    <div className={cn(
      "fixed inset-x-0 bottom-0 z-50 bg-[#F4EFE6] rounded-t-3xl shadow-2xl",
      "max-h-[85vh] overflow-y-auto",
      "pb-[calc(env(safe-area-inset-bottom)+16px)]",
      className
    )}>
      {/* Handle bar */}
      <div className="sticky top-0 bg-[#F4EFE6] pt-3 pb-2 px-4 z-10">
        <div className="w-10 h-1 rounded-full bg-black/20 mx-auto" />
      </div>
      
      <div className="px-4 pb-4 space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-black">Review Item</h3>
            <p className="text-sm text-black/60">Confirm or correct this item</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-black/5 hover:bg-black/10"
          >
            <X className="size-5 text-black/60" />
          </button>
        </div>
        
        {/* OCR Result (what was on receipt) */}
        <div className="p-3 rounded-xl bg-black/5 border border-black/10">
          <p className="text-xs text-black/50 mb-1">From receipt:</p>
          <p className="font-mono text-sm text-black">{item.rawText}</p>
        </div>
        
        {/* Matched Product Card */}
        <div className="p-4 rounded-2xl bg-white/70 border border-black/10">
          <div className="flex gap-3">
            {item.matchedProduct?.imageUrl ? (
              <ProductImage
                src={item.matchedProduct.imageUrl}
                alt={item.matchedProduct.name}
                size="lg"
              />
            ) : (
              <div className="size-16 rounded-xl bg-black/5 flex items-center justify-center shrink-0">
                <Store className="size-6 text-black/40" />
              </div>
            )}
            
            <div className="flex-1 min-w-0">
              <h4 className="font-semibold text-black">
                {item.matchedProduct?.name || item.productName}
              </h4>
              
              {item.matchedProduct && (
                <div className="flex flex-wrap items-center gap-1.5 mt-1 text-sm text-black/50">
                  {item.matchedProduct.brand && <span>{item.matchedProduct.brand}</span>}
                  {item.matchedProduct.brand && item.matchedProduct.sizeText && <span>·</span>}
                  {item.matchedProduct.sizeText && <span>{item.matchedProduct.sizeText}</span>}
                </div>
              )}
              
              <div className="flex items-center gap-2 mt-2">
                <ConfidencePill confidence={item.matchConfidence} />
                <span className="text-xs text-black/40">
                  via {item.matchMethod.replace("_", " ")}
                </span>
              </div>
            </div>
          </div>
          
          {/* Change product button */}
          <button
            onClick={() => setShowSearch(!showSearch)}
            className="mt-3 text-sm text-[#6c47ff] font-medium hover:underline"
          >
            Not correct? Search for different product →
          </button>
        </div>
        
        {/* Product Search */}
        {showSearch && (
          <div className="p-4 rounded-2xl bg-white/70 border border-black/10 space-y-3">
            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-black/40" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-black/5 border border-black/10 text-sm"
                />
              </div>
              <Button type="submit" size="sm" disabled={isSearching}>
                {isSearching ? <Loader2 className="size-4 animate-spin" /> : "Search"}
              </Button>
            </form>
            
            {/* Search results */}
            {searchResults.length > 0 && (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {searchResults.map((result) => (
                  <button
                    key={result.upc}
                    onClick={() => handleSelectProduct(result)}
                    className="w-full flex items-center gap-3 p-2 rounded-xl bg-black/5 hover:bg-black/10 transition-colors text-left"
                  >
                    {result.imageUrl ? (
                      <ProductImage
                        src={result.imageUrl}
                        alt={result.name}
                        size="sm"
                      />
                    ) : (
                      <div className="size-10 rounded-lg bg-black/10 flex items-center justify-center">
                        <Store className="size-4 text-black/40" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-black truncate">{result.name}</p>
                      <p className="text-xs text-black/50">{result.brand} · {result.sizeText}</p>
                    </div>
                    <div className="text-xs text-black/40">
                      {Math.round(result.matchScore * 100)}% match
                    </div>
                  </button>
                ))}
              </div>
            )}
            
            {isSearching && (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="size-6 text-[#6c47ff] animate-spin" />
              </div>
            )}
          </div>
        )}
        
        {/* Price & Quantity */}
        <div className="p-4 rounded-2xl bg-white/70 border border-black/10">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-black/70">Price Details</span>
            <button
              onClick={() => setIsEditing(!isEditing)}
              className="text-sm text-[#6c47ff] font-medium flex items-center gap-1"
            >
              <Edit3 className="size-3.5" />
              {isEditing ? "Cancel" : "Edit"}
            </button>
          </div>
          
          {isEditing ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <label className="text-sm text-black/60 w-20">Price</label>
                <div className="relative flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-black/40">$</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={editedPrice}
                    onChange={(e) => setEditedPrice(e.target.value)}
                    className="w-full pl-7 pr-3 py-2 rounded-xl bg-black/5 border border-black/10 text-sm"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <label className="text-sm text-black/60 w-20">Quantity</label>
                <input
                  type="number"
                  min="1"
                  value={editedQuantity}
                  onChange={(e) => setEditedQuantity(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-black/5 border border-black/10 text-sm"
                />
              </div>
              <Button onClick={handleSaveEdit} className="w-full">
                Save Changes
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-black">${item.totalPrice.toFixed(2)}</p>
                {item.quantity > 1 && (
                  <p className="text-sm text-black/50">
                    {item.quantity} × ${item.unitPrice?.toFixed(2) || (item.totalPrice / item.quantity).toFixed(2)}
                  </p>
                )}
              </div>
              <div className="text-right text-sm text-black/50">
                <p>Qty: {item.quantity}</p>
              </div>
            </div>
          )}
        </div>
        
        {/* Flags/Warnings */}
        {(item.flags.mayBePromotion || item.flags.needsReview) && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/50 flex items-start gap-2">
            <AlertCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-800">
              {item.flags.mayBePromotion && <p>This may be a promotional price</p>}
              {item.flags.needsReview && !item.flags.mayBePromotion && <p>Low confidence match - please verify</p>}
            </div>
          </div>
        )}
        
        {/* Actions */}
        <div className="flex gap-2 pt-2">
          <button
            onClick={onSkip}
            className="flex-1 flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5 bg-black/5 text-black/70 font-medium"
          >
            <SkipForward className="size-4" />
            Skip
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5 bg-[#6c47ff] text-white font-medium active:scale-[0.98] transition-transform"
          >
            <Check className="size-4" />
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}
