"use client";

import * as React from "react";
import { flushSync } from "react-dom";
import { cn } from "@/lib/utils";
import { AddablePhoto } from "@/components/ui/product-image";
import { PriceModule } from "@/components/ui/price-module";
import { PriceBasisChip } from "@/components/ui/price-basis-chip";
import { ConfidencePill, type ConfidenceLevel } from "@/components/ui/confidence-pill";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { Button } from "@/components/ui/button";
import { 
  Check, 
  ChevronDown, 
  ChevronUp, 
  Edit3, 
  ShoppingCart,
  AlertCircle,
  Camera,
  X
} from "lucide-react";
import type { PriceBasis } from "@/lib/priceBasisInference";
import type { Promotion } from "@/lib/deal";

// ============================================
// TYPES
// ============================================

export interface ProductMatch {
  id: string;
  name: string;
  brand?: string;
  sizeText?: string;
  imageUrl?: string;
  upc?: string;
  isStoreBrand?: boolean;
}

export interface PriceData {
  priceCents: number;
  priceBasis: PriceBasis;
  unitPriceCents?: number;
  unitBasis?: string;
  promotionText?: string;
  promotionEffectiveCents?: number;
  promotion?: Promotion;
  /** Package size as the tag prints it */
  sizeText?: string;
  sizeMin?: number;
  sizeMax?: number;
  sizeUnit?: string;
}

export interface StoreInfo {
  id: string;
  name: string;
  chainName?: string;
}

export interface UpdatePriceSheetProps {
  /** Open/closed state */
  isOpen: boolean;
  /** Close handler */
  onClose: () => void;
  
  /** Matched product (may be null if no match) */
  product: ProductMatch | null;
  /** Inferred/detected price data */
  priceData: PriceData;
  /** Selected store */
  store: StoreInfo | null;
  /** All available stores for selection */
  availableStores: StoreInfo[];
  
  /** Match confidence */
  matchConfidence: ConfidenceLevel;
  /** Match method (for explainability) */
  matchMethod?: "shelf_tag" | "barcode" | "manual";
  /** Why this confidence level */
  confidenceReason?: string;
  
  /** Whether basis was inferred with high confidence */
  basisInferred: boolean;
  /** Reason for basis inference (for "why?" UX) */
  basisReason?: string;
  
  /** Callbacks */
  onSavePrice: () => void;
  onSaveAndAddToBasket: (quantity: number, estimatedWeight?: number) => void;
  onChangeProduct: () => void;
  onChangeStore: (storeId: string) => void;
  onChangePriceBasis: (basis: PriceBasis) => void;
  onEditPrice: (newPriceCents: number) => void;
  /** Takes off a sale that was read by mistake */
  onRemoveDeal?: () => void;
  onToggleStoreBrand: (isStoreBrand: boolean) => void;
  /** A photo of the product itself, for one that has none. */
  onAddProductPhoto?: (file: File) => void;
  addingProductPhoto?: boolean;
  /** Attach a shelf-tag photo to this observation. Omit to hide the control. */
  onAddPhoto?: (file: File) => void;
  /** Name of an already-attached photo, shown as confirmation. */
  attachedPhotoName?: string;

  /** Loading/disabled states */
  isSaving?: boolean;
  className?: string;
}

// ============================================
// WEIGHT PICKER FOR VARIABLE WEIGHT ITEMS
// ============================================

interface WeightPickerProps {
  value: number;
  onChange: (weight: number) => void;
  unit: string;
  className?: string;
}

const WEIGHT_PRESETS = [0.5, 1, 1.5, 2, 3, 5];

function WeightPicker({ value, onChange, unit, className }: WeightPickerProps) {
  return (
    <div className={cn("space-y-2", className)}>
      <label className="text-sm font-medium text-black/70">
        About how many {unit}s?
      </label>
      <div className="flex flex-wrap gap-2">
        {WEIGHT_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onChange(preset)}
            className={cn(
              "px-3 py-1.5 rounded-full text-sm font-medium transition-colors",
              value === preset
                ? "bg-black text-white"
                : "bg-black/5 text-black/70 hover:bg-black/10"
            )}
          >
            {preset} {unit}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input
          type="range"
          min={0.25}
          max={10}
          step={0.25}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="flex-1 accent-[#6c47ff]"
        />
        <span className="text-sm font-medium text-black w-16 text-right">
          {value.toFixed(2)} {unit}
        </span>
      </div>
    </div>
  );
}

// ============================================
// PRICE EDIT MODAL (inline)
// ============================================

interface PriceEditProps {
  value: number;
  onType: (cents: number) => void;
  onSave: (newValue: number) => void;
  /** Left out when there's no price to go back to. */
  onCancel?: () => void;
}

/** What was typed, in cents. 0 when it isn't a price. */
function typedCents(text: string): number {
  const amount = Number(text.replace("$", "").replace(",", ".").trim());
  return amount > 0 ? Math.round(amount * 100) : 0;
}

function PriceEdit({ value, onType, onSave, onCancel }: PriceEditProps) {
  const [input, setInput] = React.useState(value ? (value / 100).toFixed(2) : "");

  const handleSave = () => {
    const cents = typedCents(input);
    if (cents > 0) onSave(cents);
  };
  
  return (
    <div className="flex items-center gap-2">
      <span className="text-2xl font-bold text-black/40">$</span>
      <input
        type="text"
        inputMode="decimal"
        aria-label="Price"
        placeholder="0.00"
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          onType(typedCents(e.target.value));
        }}
        className="text-2xl font-bold w-24 bg-transparent border-b-2 border-[#6c47ff] outline-none text-black"
        autoFocus
      />
      <Button size="sm" onClick={handleSave}>Save</Button>
      {onCancel && <Button size="sm" variant="outline" className="bg-white text-black" onClick={onCancel}>Cancel</Button>}
    </div>
  );
}

// ============================================
// BASIS SELECTOR
// ============================================

interface BasisSelectorProps {
  value: PriceBasis;
  onChange: (basis: PriceBasis) => void;
  onClose: () => void;
}

const ALL_BASES: PriceBasis[] = ["each", "lb", "oz", "fl_oz", "pt", "qt", "gal", "ct", "dozen"];

function BasisSelector({ value, onChange, onClose }: BasisSelectorProps) {
  return (
    <div className="p-3 bg-white/80 rounded-2xl border border-black/10 shadow-lg">
      <p className="text-xs text-black/50 mb-2">How is this item priced?</p>
      <div className="flex flex-wrap gap-2">
        {ALL_BASES.map((basis) => (
          <button
            key={basis}
            type="button"
            onClick={() => {
              onChange(basis);
              onClose();
            }}
            className={cn(
              "px-3 py-1.5 rounded-full text-sm font-medium transition-colors",
              value === basis
                ? "bg-[#6c47ff] text-white"
                : "bg-black/5 text-black/70 hover:bg-black/10"
            )}
          >
            <PriceBasisChip basis={basis} size="sm" />
          </button>
        ))}
      </div>
    </div>
  );
}

// ============================================
// MAIN COMPONENT
// ============================================

/**
 * UpdatePriceSheet - Modern scan confirmation UI
 * 
 * Displays as a bottom sheet with:
 * - Product card preview (top)
 * - Price module
 * - One-tap "Save price" primary action
 * - Optional "Add to basket" secondary action
 * - Collapsed advanced options
 * 
 * Follows the spec: contribution-first, shopping is optional
 */
export function UpdatePriceSheet({
  isOpen,
  onClose,
  product,
  priceData,
  store,
  availableStores,
  matchConfidence,
  matchMethod,
  confidenceReason,
  basisInferred,
  basisReason,
  onSavePrice,
  onSaveAndAddToBasket,
  onChangeProduct,
  onChangeStore,
  onChangePriceBasis,
  onEditPrice,
  onRemoveDeal,
  onToggleStoreBrand,
  onAddProductPhoto,
  addingProductPhoto,
  onAddPhoto,
  attachedPhotoName,
  isSaving = false,
  className,
}: UpdatePriceSheetProps) {
  const [showAddToBasket, setShowAddToBasket] = React.useState(false);
  const [quantity, setQuantity] = React.useState(1);
  const [estimatedWeight, setEstimatedWeight] = React.useState(1);
  const [showAdvanced, setShowAdvanced] = React.useState(false);
  const [isEditingPrice, setIsEditingPrice] = React.useState(false);
  const [showBasisSelector, setShowBasisSelector] = React.useState(false);
  const [_showStoreSelector, setShowStoreSelector] = React.useState(false);
  const [isStoreBrand, setIsStoreBrand] = React.useState(product?.isStoreBrand ?? false);
  const [observedAt, setObservedAt] = React.useState<number>(0);
  const photoInputRef = React.useRef<HTMLInputElement>(null);
  const [notAPrice, setNotAPrice] = React.useState(false);
  const typedPrice = React.useRef<number | null>(null);
  const saves = React.useRef({ price: onSavePrice, basket: onSaveAndAddToBasket });
  React.useLayoutEffect(() => {
    saves.current = { price: onSavePrice, basket: onSaveAndAddToBasket };
  });

  // Reset state when sheet opens
  React.useEffect(() => {
    if (isOpen) {
      typedPrice.current = null;
      setNotAPrice(false);
      setShowAddToBasket(false);
      setQuantity(1);
      setEstimatedWeight(1);
      setShowAdvanced(false);
      setShowBasisSelector(false);
      setShowStoreSelector(false);
      setObservedAt(Date.now());
      
      // Priority 3: Auto-open price edit mode if price is 0 (OCR failed)
      if (priceData.priceCents === 0) {
        setIsEditingPrice(true);
      } else {
        setIsEditingPrice(false);
      }
    }
  }, [isOpen, priceData.priceCents]);

  const isVariableWeight = priceData.priceBasis === "lb" || priceData.priceBasis === "kg";
  const needsBasisConfirmation = !basisInferred || matchConfidence === "low";

  const closePriceEdit = () => {
    typedPrice.current = null;
    setNotAPrice(false);
    setIsEditingPrice(false);
  };

  /** Uses a price that was typed but not saved in its box yet. False when it isn't a price. */
  const takeTypedPrice = () => {
    const cents = typedPrice.current;
    if (!isEditingPrice || cents === null) return true;
    if (cents === 0) {
      setNotAPrice(true);
      return false;
    }
    // Finish this now, so the save below sees the new price.
    flushSync(() => {
      onEditPrice(cents);
      closePriceEdit();
    });
    return true;
  };

  const handleSavePrice = () => {
    if (takeTypedPrice()) saves.current.price();
  };

  const handleAddToBasket = () => {
    if (!takeTypedPrice()) return;
    if (showAddToBasket) {
      saves.current.basket(quantity, isVariableWeight ? estimatedWeight : undefined);
    } else {
      setShowAddToBasket(true);
    }
  };

  const handleStoreBrandChange = (value: boolean) => {
    setIsStoreBrand(value);
    onToggleStoreBrand(value);
  };

  /**
   * Escape closes the sheet, back to the scan card.
   */
  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSaving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isSaving, onClose]);

  const handlePhotoPicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onAddPhoto?.(file);
    // Reset so picking the same file twice still fires a change event.
    e.target.value = "";
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Tapping outside goes back to the scan card, keeping any edits. */}
      <div
        className="fixed inset-0 z-40 bg-black/40"
        onClick={() => !isSaving && onClose()}
        aria-hidden
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Confirm price"
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 bg-[#F4EFE6] rounded-t-3xl shadow-2xl",
          "transform transition-transform duration-300 ease-out",
          "max-h-[90vh] overflow-y-auto",
          "pb-[calc(56px+env(safe-area-inset-bottom))]",
          className
        )}
      >
      {/* Handle bar + cancel */}
      <div className="sticky top-0 z-10 bg-[#F4EFE6] pt-3 pb-2 px-4">
        <div className="w-10 h-1 rounded-full bg-black/20 mx-auto" />
        <button
          type="button"
          onClick={onClose}
          disabled={isSaving}
          aria-label="Close details"
          className="absolute right-3 top-2 flex size-11 items-center justify-center rounded-full text-black/50 hover:text-black hover:bg-black/5 disabled:opacity-40 transition-colors"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="px-4 pb-4 space-y-4">
        {/* ============================================ */}
        {/* A) PRODUCT CARD PREVIEW */}
        {/* ============================================ */}
        <section className="flex gap-3 bg-white/70 rounded-2xl p-3 border border-black/10">
          <AddablePhoto
            src={product?.imageUrl}
            alt={product?.name ?? "Product"}
            size="lg"
            onAdd={product ? onAddProductPhoto : undefined}
            adding={addingProductPhoto}
          />
          
          <div className="flex-1 min-w-0">
            {product ? (
              <>
                <h2 className="font-semibold text-black text-lg leading-tight line-clamp-2">
                  {product.name}
                </h2>
                
                <div className="flex items-center gap-1.5 mt-1 text-sm text-black/50 flex-wrap">
                  {product.brand && <span>{product.brand}</span>}
                  {product.brand && product.sizeText && <span>·</span>}
                  {product.sizeText && <span>{product.sizeText}</span>}
                  {product.isStoreBrand && (
                    <span className="px-1.5 py-0.5 text-[10px] font-medium bg-violet-100 text-violet-700 rounded">
                      Store Brand
                    </span>
                  )}
                </div>

                {/* The tag can cover several sizes, or know one we don't */}
                {priceData.sizeText && (
                  <div className="text-xs text-black/50 mt-1">Size on the tag: {priceData.sizeText}</div>
                )}

                {/* Match info row */}
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <ConfidencePill 
                    confidence={matchConfidence}
                    className="cursor-pointer"
                    title={confidenceReason}
                  />
                  
                  {matchMethod && (
                    <span className="text-[10px] text-black/40">
                      via {matchMethod === "shelf_tag" ? "shelf tag" : matchMethod}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="text-black/50">
                <p className="font-medium">Unknown item</p>
                <p className="text-sm">We couldn&apos;t identify this product</p>
              </div>
            )}

            {/* "Not right?" link */}
            <button
              type="button"
              onClick={onChangeProduct}
              className="mt-2 text-xs text-[#6c47ff] hover:text-[#5a3dd6] font-medium"
            >
              Not the right item? Choose different →
            </button>
          </div>
        </section>

        {/* ============================================ */}
        {/* B) PRICE MODULE */}
        {/* ============================================ */}
        <section className="bg-white/60 rounded-2xl p-4 border border-black/10">
          {/* Manual entry prompt when OCR failed */}
          {priceData.priceCents === 0 && isEditingPrice && (
            <div className="mb-3 p-3 bg-amber-50/80 rounded-xl border border-amber-200/50">
              <div className="flex items-start gap-2">
                <AlertCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-sm text-amber-800">
                  <p className="font-medium">What does the tag say?</p>
                  <p className="text-amber-700 mt-0.5">Type the regular price for one.</p>
                </div>
              </div>
            </div>
          )}
          
          {notAPrice && <p role="alert" className="mb-2 text-sm text-red-700">Type a price, like 3.79.</p>}
          {isEditingPrice ? (
            <PriceEdit
              value={priceData.priceCents}
              onType={(cents) => {
                typedPrice.current = cents;
                setNotAPrice(false);
              }}
              onSave={(v) => {
                onEditPrice(v);
                closePriceEdit();
              }}
              onCancel={priceData.priceCents > 0 ? closePriceEdit : undefined}
            />
          ) : (
            <PriceModule
              priceCents={priceData.priceCents}
              priceBasis={priceData.priceBasis}
              unitPriceCents={priceData.unitPriceCents}
              unitBasis={priceData.unitBasis}
              storeName={store?.name}
              observedAt={observedAt}
              promotionText={priceData.promotionText}
              promotionEffectiveCents={priceData.promotionEffectiveCents}
              promotion={priceData.promotion}
              onRemoveDeal={onRemoveDeal}
              onEditBasis={() => setShowBasisSelector(true)}
              editable
              onEditPrice={() => setIsEditingPrice(true)}
              size="lg"
            />
          )}

          {/* Basis selector (conditional) */}
          {showBasisSelector && (
            <div className="mt-3">
              <BasisSelector
                value={priceData.priceBasis}
                onChange={onChangePriceBasis}
                onClose={() => setShowBasisSelector(false)}
              />
            </div>
          )}

          {/* Show basis clarification only when needed */}
          {needsBasisConfirmation && !showBasisSelector && priceData.priceCents > 0 && (
            <div className="mt-3 p-2 bg-amber-50/80 rounded-xl flex items-start gap-2 border border-amber-200/50">
              <AlertCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-800">
                <p className="font-medium">Is this price per lb or per item?</p>
                <p className="text-amber-700 mt-0.5">{basisReason}</p>
                <button
                  type="button"
                  onClick={() => setShowBasisSelector(true)}
                  className="text-[#6c47ff] font-medium underline mt-1"
                >
                  Tap to correct
                </button>
              </div>
            </div>
          )}
        </section>

        {/* ============================================ */}
        {/* C) ADD TO BASKET (conditional) */}
        {/* ============================================ */}
        {showAddToBasket && (
          <section className="bg-white/70 rounded-2xl p-4 space-y-3 border border-black/10">
            <div className="flex items-center gap-2 text-black">
              <ShoppingCart className="size-4" />
              <span className="font-medium text-sm">Add to basket</span>
            </div>

            {isVariableWeight ? (
              <WeightPicker
                value={estimatedWeight}
                onChange={setEstimatedWeight}
                unit={priceData.priceBasis}
              />
            ) : (
              <div className="flex items-center justify-between">
                <span className="text-sm text-black/60">Quantity</span>
                <QuantityStepper
                  value={quantity}
                  onChange={setQuantity}
                  min={1}
                  max={99}
                />
              </div>
            )}

            <p className="text-xs text-black/50">
              Use basket later to compare prices across stores
            </p>
          </section>
        )}

        {/* ============================================ */}
        {/* D) PRIMARY ACTIONS */}
        {/* ============================================ */}
        <section className="flex gap-2">
          <button
            onClick={handleSavePrice}
            disabled={isSaving}
            className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-black px-4 py-3.5 text-sm font-semibold text-white disabled:opacity-50 active:scale-[0.98] transition-transform"
          >
            <Check className="size-4" />
            Save price
          </button>
          
          <button
            onClick={handleAddToBasket}
            disabled={isSaving}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-semibold transition-all active:scale-[0.98]",
              showAddToBasket
                ? "bg-[#6c47ff] text-white"
                : "bg-white border border-black/10 text-black hover:bg-black/5"
            )}
          >
            <ShoppingCart className="size-4" />
            {showAddToBasket ? `Add ${isVariableWeight ? `${estimatedWeight} ${priceData.priceBasis}` : quantity}` : "Add to basket"}
          </button>
        </section>

        {/* Helper text */}
        <p className="text-center text-xs text-black/50">
          This keeps prices fresh for shoppers nearby 🙏
        </p>

        {/* ============================================ */}
        {/* E) ADVANCED OPTIONS (collapsed) */}
        {/* ============================================ */}
        <section>
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="w-full flex items-center justify-center gap-1 text-sm text-black/50 hover:text-black/70"
          >
            <span>Edit details</span>
            {showAdvanced ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>

          {showAdvanced && (
            <div className="mt-3 space-y-3">
              {/* Store selector */}
              <div>
                <label className="text-xs font-medium text-black/50 block mb-1">Store</label>
                <select
                  value={store?.id ?? ""}
                  onChange={(e) => onChangeStore(e.target.value)}
                  className="w-full rounded-2xl border border-black/10 bg-white/70 px-3 py-2.5 text-sm text-black"
                >
                  <option value="">Select store...</option>
                  {availableStores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.chainName ? `${s.chainName} - ${s.name}` : s.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Store brand toggle */}
              <div className="flex items-center justify-between p-3 bg-white/60 rounded-2xl border border-black/10">
                <div>
                  <p className="text-sm font-medium text-black/70">Store brand</p>
                  <p className="text-xs text-black/50">This is the store&apos;s own brand</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleStoreBrandChange(!isStoreBrand)}
                  className={cn(
                    "relative h-6 w-11 rounded-full transition-colors",
                    isStoreBrand ? "bg-[#6c47ff]" : "bg-black/20"
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-0.5 left-0.5 size-5 rounded-full bg-white transition-transform shadow",
                      isStoreBrand && "translate-x-5"
                    )}
                  />
                </button>
              </div>

              {/* Add photo evidence */}
              {onAddPhoto && (
                <>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoPicked}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="w-full flex items-center gap-2 p-3 bg-white/60 rounded-2xl border border-black/10 text-sm text-black/70 hover:bg-white/80"
                  >
                    <Camera className="size-4" />
                    <span>
                      {attachedPhotoName
                        ? `Photo attached — tap to replace`
                        : "Add photo evidence (optional)"}
                    </span>
                    {attachedPhotoName && (
                      <Check className="size-4 ml-auto text-emerald-600" />
                    )}
                  </button>
                </>
              )}

              {/* Price edit */}
              <button
                type="button"
                onClick={() => setIsEditingPrice(true)}
                className="w-full flex items-center gap-2 p-3 bg-white/60 rounded-2xl border border-black/10 text-sm text-black/70 hover:bg-white/80"
              >
                <Edit3 className="size-4" />
                <span>Edit price</span>
              </button>
            </div>
          )}
        </section>
      </div>
      </div>
    </>
  );
}
