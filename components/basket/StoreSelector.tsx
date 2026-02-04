"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { ChevronDown, MapPin, Check } from "lucide-react";

// Store chain logos/colors
const chainStyles: Record<string, { bg: string; text: string; icon?: string }> = {
  publix: { bg: "bg-emerald-600", text: "text-white", icon: "P" },
  walmart: { bg: "bg-blue-600", text: "text-yellow-400", icon: "W" },
  kroger: { bg: "bg-red-600", text: "text-white", icon: "K" },
  target: { bg: "bg-red-600", text: "text-white", icon: "◎" },
  costco: { bg: "bg-red-600", text: "text-white", icon: "C" },
  aldi: { bg: "bg-blue-800", text: "text-orange-400", icon: "A" },
  "trader-joes": { bg: "bg-red-700", text: "text-white", icon: "TJ" },
  "whole-foods": { bg: "bg-green-700", text: "text-white", icon: "WF" },
  default: { bg: "bg-zinc-600", text: "text-white", icon: "?" },
};

export interface StoreOption {
  id: string;
  name: string;
  chainSlug: string;
  chainName: string;
  address?: string;
  distance?: number; // miles
}

interface StoreLogoProps {
  chainSlug: string;
  chainName: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * StoreLogo - Circular logo badge for store chains
 */
export function StoreLogo({ chainSlug, chainName, size = "md", className }: StoreLogoProps) {
  const style = chainStyles[chainSlug] ?? chainStyles.default;
  
  const sizeClass = {
    sm: "size-6 text-xs",
    md: "size-8 text-sm",
    lg: "size-10 text-base",
  }[size];

  return (
    <div
      className={cn(
        "rounded-full flex items-center justify-center font-bold",
        style.bg,
        style.text,
        sizeClass,
        className
      )}
      title={chainName}
    >
      {style.icon}
    </div>
  );
}

interface StoreSelectorProps {
  stores: StoreOption[];
  selectedId?: string;
  onSelect: (storeId: string) => void;
  isLoading?: boolean;
  className?: string;
}

/**
 * StoreSelector - Dropdown to pick current store
 * 
 * Shows selected store with chain logo, opens dropdown on tap
 * Matches the Publix button design from screenshot
 */
export function StoreSelector({
  stores,
  selectedId,
  onSelect,
  isLoading,
  className,
}: StoreSelectorProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);
  
  const selectedStore = stores.find(s => s.id === selectedId);
  const style = selectedStore 
    ? (chainStyles[selectedStore.chainSlug] ?? chainStyles.default)
    : chainStyles.default;

  // Close on outside click
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  if (isLoading) {
    return (
      <div className={cn("h-10 w-24 bg-zinc-200 animate-pulse rounded-full", className)} />
    );
  }

  if (!selectedStore && stores.length === 0) {
    return (
      <button
        type="button"
        className={cn(
          "inline-flex items-center gap-2 px-3 py-2 rounded-full",
          "bg-zinc-100 text-zinc-600 text-sm font-medium",
          className
        )}
      >
        <MapPin className="size-4" />
        Select Store
      </button>
    );
  }

  return (
    <div ref={dropdownRef} className={cn("relative", className)}>
      {/* Selected store button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "inline-flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-full",
          "text-sm font-semibold transition-shadow",
          style.bg,
          style.text,
          "hover:shadow-md active:scale-95"
        )}
      >
        <span>{selectedStore?.chainName ?? "Select Store"}</span>
        <StoreLogo 
          chainSlug={selectedStore?.chainSlug ?? "default"} 
          chainName={selectedStore?.chainName ?? "Store"}
          size="sm"
          className="border-2 border-white/30"
        />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-2xl shadow-xl border border-zinc-100 overflow-hidden z-50">
          <div className="p-2 border-b border-zinc-100">
            <p className="text-xs text-zinc-500 px-2">Select a store</p>
          </div>
          
          <div className="max-h-64 overflow-y-auto py-1">
            {stores.map((store) => {
              const storeStyle = chainStyles[store.chainSlug] ?? chainStyles.default;
              const isSelected = store.id === selectedId;
              
              return (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => {
                    onSelect(store.id);
                    setIsOpen(false);
                  }}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 transition-colors",
                    isSelected ? "bg-emerald-50" : "hover:bg-zinc-50"
                  )}
                >
                  <div
                    className={cn(
                      "size-8 rounded-full flex items-center justify-center font-bold text-sm",
                      storeStyle.bg,
                      storeStyle.text
                    )}
                  >
                    {storeStyle.icon}
                  </div>
                  
                  <div className="flex-1 text-left">
                    <div className="font-medium text-zinc-900">{store.chainName}</div>
                    {store.address && (
                      <div className="text-xs text-zinc-500 truncate">{store.address}</div>
                    )}
                  </div>
                  
                  {isSelected && (
                    <Check className="size-5 text-emerald-600" />
                  )}
                  
                  {store.distance != null && (
                    <span className="text-xs text-zinc-400">{store.distance.toFixed(1)} mi</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
