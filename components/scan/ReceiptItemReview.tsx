"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { AddablePhoto, ProductImage } from "@/components/ui/product-image";
import { ConfidencePill } from "@/components/ui/confidence-pill";
import { Button } from "@/components/ui/button";
import {
  Check,
  X,
  Search,
  Edit3,
  SkipForward,
  AlertCircle,
  Store,
  Loader2,
  ScanBarcode,
} from "lucide-react";
import type { ReceiptItem, ProductSearchResult } from "@/lib/receipt/types";
import { hasNoBarcode, nameKey } from "@/lib/productNames";
import { ReceiptPriceDetail } from "./ReceiptPriceDetail";

interface ReceiptItemReviewProps {
  item: ReceiptItem;
  onConfirm: () => void;
  onEdit: (data: Partial<ReceiptItem>) => void;
  onSkip: () => void;
  /** "That's not what I bought." Unlinks it, so the right one can be found. */
  onWrong?: () => void;
  onAddPhoto?: (file: File) => void;
  onSearchProduct: (query: string) => void;
  /** Point the camera at the package instead. */
  onScanBarcode?: () => void;
  searchResults: ProductSearchResult[];
  isSearching: boolean;
  /** What went wrong or wasn't found, once a search has finished. */
  searchMessage?: string | null;
  onSelectProduct: (product: ProductSearchResult) => void;
  onClose: () => void;
  className?: string;
}

/**
 * ReceiptItemReview - Detailed review dialog for a single receipt item
 * 
 * Allows user to:
 * - Confirm matched product
 * - Scan the package's barcode, or search for the product
 * - Save it by name, when no barcode turned up
 * - Edit price/quantity
 * - Skip item
 */
export function ReceiptItemReview({
  item,
  onConfirm,
  onEdit,
  onSkip,
  onWrong,
  onAddPhoto,
  onSearchProduct,
  onScanBarcode,
  searchResults,
  isSearching,
  searchMessage,
  onSelectProduct,
  onClose,
  className,
}: ReceiptItemReviewProps) {
  const [isEditing, setIsEditing] = React.useState(false);
  // Open when there's something to pick from, or a search to try again.
  const [showSearch, setShowSearch] = React.useState(
    !item.matchedProduct && (!!item.suggestions?.length || !!item.searchFailed || !!item.replacedUpc),
  );
  const [searchQuery, setSearchQuery] = React.useState([item.brand, item.productName].filter(Boolean).join(" "));
  const [editedPrice, setEditedPrice] = React.useState(item.totalPrice.toFixed(2));
  const [editedQuantity, setEditedQuantity] = React.useState(item.quantity.toString());

  // A name nobody has confirmed has to be looked at, so it opens ready to fix.
  const product = item.matchedProduct;
  const read = item.packageRead;
  const isGuess = product?.nameFrom === "reader";
  const [isNaming, setIsNaming] = React.useState(isGuess || !product);
  const [name, setName] = React.useState(product?.name ?? read?.name ?? item.productName);
  const [brand, setBrand] = React.useState(product?.brand ?? read?.brand ?? item.brand ?? "");
  const [size, setSize] = React.useState(product?.sizeText ?? read?.sizeText ?? item.sizeText ?? "");

  // With a barcode the product is certain, so only its name can be wrong.
  // Without one, the name is all there is.
  const hasItsBarcode = !!product && (item.scannedBarcode || item.matchMethod === "upc_receipt");
  const isByName = hasNoBarcode(product?.upc);
  const onlyNameCanBeWrong = hasItsBarcode || isByName;
  const canSayWrong = !!product && !isGuess && !isNaming && (onlyNameCanBeWrong || !!onWrong);
  const isReadingPhoto = !!item.photo && !item.photo.storageId && (isGuess || !product);

  // A photo of the package has just been read: use what it says.
  const usedRead = React.useRef(read);
  React.useEffect(() => {
    if (!read?.name || usedRead.current === read) return;
    usedRead.current = read;
    setName(read.name);
    if (read.brand) setBrand(read.brand);
    if (read.sizeText) setSize(read.sizeText);
    if (product) return;
    const words = [read.brand, read.name].filter(Boolean).join(" ");
    setShowSearch(true);
    setSearchQuery(words);
    onSearchProduct(words);
  }, [read, product, onSearchProduct]);

  const saveName = () => {
    if (!name.trim()) return;
    const named = { name: name.trim(), brand: brand.trim() || undefined, sizeText: size.trim() || undefined };
    const before = product ?? { name: item.productName, brand: item.brand };
    const changed = named.name !== before.name || brand.trim() !== (before.brand ?? "");
    // Until someone scans it, its name stands in for the barcode.
    const byName = !product || isByName;
    const upc = byName ? nameKey(named) : product.upc;
    onEdit({
      matchedProduct: { ...product, ...named, upc, nameFrom: undefined },
      matchConfidence: byName ? "medium" : "high",
      ...(byName && {
        matchMethod: "user_selected",
        searchFailed: false,
        replacedUpc: item.replacedUpc ?? (product && product.upc !== upc ? product.upc : undefined),
      }),
      checkNote: undefined,
      nameCorrected: item.nameCorrected || (changed && !byName),
      ...(changed && {
        userCorrected: true,
        correctedData: { productName: name.trim() },
      }),
    });
    setIsNaming(false);
  };

  // Until they search, show what the matcher already found.
  const results = (searchResults.length > 0 ? searchResults : item.suggestions ?? []).slice(0, 8);
  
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
    const quantity = parseFloat(editedQuantity); // Weights aren't whole numbers.
    
    if (!isNaN(price) && price > 0 && !isNaN(quantity) && quantity > 0) {
      onEdit({
        totalPrice: price,
        quantity,
        unitPrice: Math.round((price / quantity) * 100) / 100,
        // A corrected price may now be at or above the "regular" one.
        regularPrice: item.regularPrice && item.regularPrice > price ? item.regularPrice : null,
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
      "max-h-[94%] overflow-y-auto overscroll-contain",
      className
    )}>
      {/* Handle bar */}
      <div className="sticky top-0 bg-[#F4EFE6] pt-3 pb-2 px-4 z-10">
        <div className="w-10 h-1 rounded-full bg-black/20 mx-auto" />
      </div>
      
      <div className="px-4 pb-[calc(env(safe-area-inset-bottom)+4px)] space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-black">Review Item</h3>
            <p className="text-sm text-black/60">Confirm or correct this item</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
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
            <AddablePhoto
              src={product?.imageUrl ?? item.photo?.url}
              alt={product?.name ?? item.productName}
              className="size-24 shrink-0"
              onAdd={onAddPhoto}
            />
            
            <div className="flex-1 min-w-0">
              {isNaming ? (
                <p className="text-sm text-black/70">
                  {isReadingPhoto
                    ? "Reading the name off your photo…"
                    : (isGuess || !product) && read
                    ? "We read this off your photo. Check it against the package."
                    : !product && isSearching
                    ? "Looking for its barcode… You can save it by name either way."
                    : isGuess && item.searchFailed
                    ? "The product database is busy, so this name is our guess from the receipt. Look it up again, or check it against the package."
                    : isGuess
                    ? "No product database lists this barcode, so this name is our guess from the receipt. Take a photo of the package to read its name, or type it."
                    : !product && item.searchFailed
                    ? "The product search didn't answer. Try it again below, or save it by name."
                    : !product && item.replacedUpc
                    ? "Thanks, we've taken that one off. Pick the right one below, or save it by name."
                    : !product && results.some((r) => r.matchScore > 0.5)
                    ? "Is it one of the products listed below? If not, you can save it by name."
                    : !product
                    ? "We couldn't find its barcode, and that's OK. If the name is right, you can save it."
                    : "Type it the way the package does."}
                </p>
              ) : (
                <>
                  <h4 className="font-semibold text-black">{product?.name || item.productName}</h4>
                  <p className="mt-1 text-sm text-black/50">
                    {[product?.brand || item.brand, product?.sizeText].filter(Boolean).join(" · ")}
                  </p>
                </>
              )}
              
              {!isNaming && product && (
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  {!item.checkNote && !isByName && <ConfidencePill confidence={item.matchConfidence} />}
                  <span className="text-xs text-black/40">
                    {isByName ? "no barcode yet" : hasItsBarcode ? "from its barcode" : `via ${item.matchMethod.replace("_", " ")}`}
                  </span>
                  {onlyNameCanBeWrong && (
                    <button
                      onClick={() => setIsNaming(true)}
                      className="-my-3 ml-auto flex h-11 items-center gap-1 text-sm font-medium text-[#5a37e0]"
                    >
                      <Edit3 className="size-3.5" />
                      Fix name
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
          
          {isNaming && (
            <form
              className="mt-3 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                saveName();
              }}
            >
              {([
                ["Name", name, setName],
                ["Brand", brand, setBrand],
                ["Size", size, setSize],
              ] as const).map(([label, value, set]) => (
                <label key={label} className="flex items-center gap-3 text-sm text-black/60">
                  <span className="w-12 shrink-0">{label}</span>
                  <input
                    type="text"
                    value={value}
                    onChange={(e) => set(e.target.value)}
                    className="min-w-0 flex-1 rounded-xl border border-black/10 bg-black/5 px-3 py-2.5 text-base text-black"
                  />
                </label>
              ))}
              {product && !isGuess && (
                <Button type="submit" className="w-full" disabled={!name.trim()}>
                  Save name
                </Button>
              )}
            </form>
          )}

          {item.checkNote && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
              {item.checkNote}
            </p>
          )}

          {isGuess && item.searchFailed && (
            <button
              onClick={() => {
                setShowSearch(true);
                setSearchQuery(product.upc);
                onSearchProduct(product.upc);
              }}
              disabled={isSearching}
              className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#6c47ff]/10 text-sm font-semibold text-[#5a37e0]"
            >
              {isSearching ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
              Look it up again
            </button>
          )}

          {/* The barcode on the package settles it; a search is a good guess. */}
          <p className="mt-4 text-sm text-black/60">
            {isByName
              ? "Have the product with you? Scan it to add its barcode."
              : product
              ? "Not the right product?"
              : "Have the product with you? Scan it, or add a photo and we'll read its name."}
          </p>
          <div className="mt-2 flex gap-2">
            {onScanBarcode && (
              <button
                onClick={onScanBarcode}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#6c47ff]/10 text-sm font-semibold text-[#5a37e0]"
              >
                <ScanBarcode className="size-5" />
                Scan barcode
              </button>
            )}
            {!showSearch && searchResults.length === 0 && (
              <button
                onClick={() => setShowSearch(true)}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-black/5 text-sm font-semibold text-black/70"
              >
                <Search className="size-4" />
                Search
              </button>
            )}
          </div>
        </div>
        
        {/* Product Search */}
        {(showSearch || searchResults.length > 0) && (
          <div className="p-4 rounded-2xl bg-white/70 border border-black/10 space-y-3">
            <p className="text-sm text-black/60">{onScanBarcode ? "Or search by name" : "Search by name"}</p>
            <form onSubmit={handleSearch} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-black/40" />
                <input
                  type="text"
                  aria-label="Product name or barcode number"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Name or barcode number"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-black/5 border border-black/10 text-base"
                />
              </div>
              <Button type="submit" size="sm" disabled={isSearching}>
                {isSearching ? <Loader2 className="size-4 animate-spin" /> : "Search"}
              </Button>
            </form>
            
            {searchMessage && !isSearching && <p className="text-sm text-amber-700">{searchMessage}</p>}

            {/* Search results */}
            {!isSearching && results.length > 0 && (
              <div className="space-y-2">
                {results.map((result) => (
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
                      <p className="truncate text-xs text-black/50">
                        {[result.brand, result.sizeText].filter(Boolean).join(" · ") || (hasNoBarcode(result.upc) ? "No barcode yet" : `Barcode ${result.upc}`)}
                      </p>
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
                <label className="text-sm text-black/60 w-20">{item.unit ? `Weight (${item.unit})` : "Quantity"}</label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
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
                <ReceiptPriceDetail item={item} className="text-sm" />
              </div>
              {!item.unit && (
                <div className="text-right text-sm text-black/50">
                  <p>Qty: {item.quantity}</p>
                </div>
              )}
            </div>
          )}
        </div>
        
        {/* Flags/Warnings */}
        {product && !isGuess && !isByName && item.matchConfidence !== "high" && !item.checkNote && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/50 flex items-start gap-2">
            <AlertCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-800">
              <p>
                {product.nameFrom === "shopper"
                  ? "Another shopper named this one. Check that it matches your package."
                  : item.brand
                  ? "Close, but not certain. Scan its barcode to be sure."
                  : "The receipt doesn't show a brand. Check that it's the same product, or scan its barcode."}
              </p>
            </div>
          </div>
        )}
        
        {/* Actions. Always in view, however long the form gets. */}
        <div className="sticky bottom-0 z-10 -mx-4 flex gap-2 border-t border-black/5 bg-[#F4EFE6] px-4 py-3">
          {canSayWrong ? (
            <button
              onClick={onlyNameCanBeWrong ? () => setIsNaming(true) : onWrong}
              className="flex-1 flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5 bg-red-50 text-red-700 font-medium"
            >
              <X className="size-4" />
              This is wrong
            </button>
          ) : (
            <button
              onClick={onSkip}
              className="flex-1 flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5 bg-black/5 text-black/70 font-medium"
            >
              <SkipForward className="size-4" />
              Skip
            </button>
          )}
          <button
            onClick={() => {
              if (isNaming) saveName();
              onConfirm();
            }}
            disabled={isReadingPhoto || (isNaming && !name.trim())}
            className="disabled:bg-black/10 disabled:text-black/40 flex-1 flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5 bg-[#6c47ff] text-white font-medium active:scale-[0.98] transition-transform"
          >
            <Check className="size-4" />
            {isNaming ? "Name is right" : "Confirm"}
          </button>
        </div>
        {canSayWrong && (
          <button onClick={onSkip} className="h-11 w-full text-sm font-medium text-black/60">
            Skip this item
          </button>
        )}
      </div>
    </div>
  );
}
