"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { X, ChevronRight, MapPin, Clock, Check, AlertCircle } from "lucide-react";
import { AddablePhoto } from "@/components/ui/product-image";
import { useAddProductPhoto } from "@/lib/useAddProductPhoto";
import { VerificationBadge, type VerificationLevel } from "@/components/ui/verification-badge";
import type { BasketItem } from "./BasketItemRow";
import { DealLine } from "@/components/ui/deal-line";

interface ProductDetailSheetProps {
  item: BasketItem | null;
  isOpen: boolean;
  onClose: () => void;
  onViewFullDetails?: (productId: string) => void;
  onUpdatePrice?: (productId: string) => void;
  onRemoveFromBasket?: (itemId: string) => void;
  storeName?: string;
  className?: string;
}

function formatPrice(cents?: number): string {
  if (cents == null) return "—";
  return `$${(cents / 100).toFixed(2)}`;
}

function formatRelativeTime(timestamp?: number): string {
  if (!timestamp) return "Unknown";
  
  const now = Date.now();
  const delta = now - timestamp;
  
  const minutes = Math.floor(delta / (1000 * 60));
  const hours = Math.floor(delta / (1000 * 60 * 60));
  const days = Math.floor(delta / (1000 * 60 * 60 * 24));
  
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
  return "Over a month ago";
}

/**
 * ProductDetailSheet - Slide-up sheet showing product details
 * 
 * Uses data already available in the basket to avoid extra fetches.
 * Much faster than navigating to a full product page.
 */
export function ProductDetailSheet({
  item,
  isOpen,
  onClose,
  onViewFullDetails,
  onUpdatePrice,
  onRemoveFromBasket,
  storeName,
  className,
}: ProductDetailSheetProps) {
  const sheetRef = React.useRef<HTMLDivElement>(null);
  const { addPhoto, adding } = useAddProductPhoto();
  /** The item was read when the sheet opened, before its new photo. */
  const [added, setAdded] = React.useState<{ id: string; url?: string } | null>(null);
  
  // Handle backdrop click
  const handleBackdropClick = React.useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  }, [onClose]);

  // Handle escape key
  React.useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  // Prevent body scroll when open
  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen || !item) return null;

  const verificationLabel = {
    unverified: "Not verified",
    initial: "Scanned from shelf",
    receipt_verified: "Receipt verified",
    secondary_scan: "Community confirmed",
    fully_verified: "Fully verified",
  }[item.verificationLevel ?? "unverified"];

  return (
    <div 
      className="fixed inset-0 z-50 flex items-end justify-center"
      onClick={handleBackdropClick}
    >
      {/* Backdrop */}
      <div 
        className={cn(
          "absolute inset-0 bg-black/40 transition-opacity duration-200",
          isOpen ? "opacity-100" : "opacity-0"
        )}
      />

      {/* Sheet */}
      <div
        ref={sheetRef}
        className={cn(
          "relative w-full max-w-lg bg-white rounded-t-3xl shadow-2xl",
          "transform transition-transform duration-300 ease-out",
          "max-h-[85vh] overflow-hidden flex flex-col",
          isOpen ? "translate-y-0" : "translate-y-full",
          className
        )}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-2">
          <div className="w-10 h-1 bg-zinc-300 rounded-full" />
        </div>

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 p-2 text-zinc-400 hover:text-zinc-600 rounded-full hover:bg-zinc-100"
          aria-label="Close"
        >
          <X className="size-5" />
        </button>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 pb-6">
          {/* Product Header */}
          <div className="flex gap-4 py-4">
            <AddablePhoto
              src={item.imageUrl ?? (added?.id === item.id ? added.url : undefined)}
              alt={item.name}
              size="lg"
              className="shrink-0 rounded-xl"
              adding={adding}
              onAdd={
                item.upc
                  ? (file) => void addPhoto({ ...item, upc: item.upc! }, file).then((url) => setAdded({ id: item.id, url }))
                  : undefined
              }
            />
            
            <div className="flex-1 min-w-0">
              <h2 className="text-xl font-semibold text-zinc-900 leading-tight">
                {item.name}
              </h2>
              
              {item.brand && (
                <p className="text-base text-zinc-500 mt-1">{item.brand}</p>
              )}
              
              {item.sizeText && (
                <p className="text-sm text-zinc-400 mt-0.5">{item.sizeText}</p>
              )}
            </div>
          </div>

          {/* Price Section */}
          <div className="bg-zinc-50 rounded-2xl p-4 mt-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-zinc-500 mb-1">
                  {storeName ? `Price at ${storeName}` : "Current Price"}
                </p>
                <p className="text-3xl font-bold text-zinc-900">
                  {formatPrice(item.currentPriceCents)}
                </p>
                <DealLine
                  price={{ ...item, priceCents: item.currentPriceCents, priceBasis: item.currentPriceBasis }}
                  className="mt-1 text-sm"
                />
              </div>
              
              <div className="text-right">
                <div className="flex items-center gap-2 justify-end">
                  <VerificationBadge 
                    level={item.verificationLevel ?? "unverified"} 
                    size="lg" 
                  />
                </div>
                <p className="text-xs text-zinc-500 mt-1">{verificationLabel}</p>
              </div>
            </div>

            {/* Last updated */}
            {item.observedAt && (
              <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-zinc-200">
                <Clock className="size-4 text-zinc-400" />
                <span className="text-sm text-zinc-500">
                  Price updated {formatRelativeTime(item.observedAt)}
                </span>
              </div>
            )}
          </div>

          {/* Quick Info Cards */}
          <div className="grid grid-cols-2 gap-3 mt-4">
            <InfoCard
              icon={<MapPin className="size-4" />}
              label="Quantity"
              value={`${item.quantity} ${item.quantityUnit ?? "ea"}`}
            />
            
            {item.currentPriceBasis && item.currentPriceBasis !== "each" && (
              <InfoCard
                icon={<Check className="size-4" />}
                label="Price Basis"
                value={`Per ${item.currentPriceBasis}`}
              />
            )}
          </div>

          {/* Actions */}
          <div className="mt-6 space-y-3">
            {onUpdatePrice && (
              <ActionButton
                onClick={() => onUpdatePrice(item.productId)}
                variant="primary"
              >
                <span>Update Price</span>
                <span className="text-sm opacity-80">Scan to verify or update</span>
              </ActionButton>
            )}

            {onViewFullDetails && (
              <ActionButton
                onClick={() => onViewFullDetails(item.productId)}
                variant="secondary"
              >
                <span>View Full Details</span>
                <ChevronRight className="size-5 opacity-50" />
              </ActionButton>
            )}

            {onRemoveFromBasket && (
              <button
                type="button"
                onClick={() => {
                  onRemoveFromBasket(item.id);
                  onClose();
                }}
                className="w-full py-3 text-red-600 text-sm font-medium hover:bg-red-50 rounded-xl transition-colors"
              >
                Remove from Basket
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper Components

interface InfoCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
}

function InfoCard({ icon, label, value }: InfoCardProps) {
  return (
    <div className="bg-zinc-50 rounded-xl p-3">
      <div className="flex items-center gap-1.5 text-zinc-400 mb-1">
        {icon}
        <span className="text-xs">{label}</span>
      </div>
      <p className="font-medium text-zinc-900">{value}</p>
    </div>
  );
}

interface ActionButtonProps {
  onClick: () => void;
  variant: "primary" | "secondary";
  children: React.ReactNode;
}

function ActionButton({ onClick, variant, children }: ActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full py-3.5 px-4 rounded-xl font-medium flex items-center justify-between transition-colors",
        variant === "primary" 
          ? "bg-emerald-600 text-white hover:bg-emerald-700"
          : "bg-zinc-100 text-zinc-900 hover:bg-zinc-200"
      )}
    >
      {children}
    </button>
  );
}
