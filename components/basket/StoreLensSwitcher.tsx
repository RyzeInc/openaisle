"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { MapPin, ChevronDown, Check, ArrowRightLeft } from "lucide-react";

export interface Store {
  id: string;
  name: string;
  chainName?: string;
  chainSlug?: string;
  address?: string;
  distance?: string; // e.g., "0.5 mi"
}

interface StoreLensSwitcherProps {
  /** Currently selected store */
  currentStore: Store | null;
  /** Available stores */
  stores: Store[];
  /** Called when store selection changes */
  onStoreChange: (storeId: string | null) => void;
  /** Compare store (for basket comparison mode) */
  compareStore?: Store | null;
  /** Called when compare store changes */
  onCompareChange?: (storeId: string | null) => void;
  /** Whether compare mode is enabled */
  showCompare?: boolean;
  /** Loading state */
  isLoading?: boolean;
  /** Compact mode for inline use */
  compact?: boolean;
  className?: string;
}

/**
 * StoreLensSwitcher - Unified store selection component
 * 
 * Features:
 * - Primary store selector (the "lens" through which you view prices)
 * - Optional compare store selector
 * - Shows diff summary when switching stores
 * - Supports "All stores" option
 */
export function StoreLensSwitcher({
  currentStore,
  stores,
  onStoreChange,
  compareStore,
  onCompareChange,
  showCompare = false,
  isLoading = false,
  compact = false,
  className,
}: StoreLensSwitcherProps) {

  const currentLabel = currentStore
    ? currentStore.chainName && currentStore.chainName !== currentStore.name
      ? `${currentStore.chainName} · ${currentStore.name}`
      : currentStore.name
    : "All stores";

  const compareLabel = compareStore
    ? compareStore.chainName && compareStore.chainName !== compareStore.name
      ? `${compareStore.chainName} · ${compareStore.name}`
      : compareStore.name
    : "Compare to...";

  if (compact) {
    return (
      <div className={cn("flex items-center gap-2", className)}>
        <StoreDropdown
          stores={stores}
          selectedId={currentStore?.id ?? null}
          onSelect={onStoreChange}
          isLoading={isLoading}
          showAllOption
        />
        {showCompare && (
          <>
            <ArrowRightLeft className="size-4 text-zinc-400" />
            <StoreDropdown
              stores={stores}
              selectedId={compareStore?.id ?? null}
              onSelect={onCompareChange ?? (() => {})}
              isLoading={isLoading}
              showAllOption={false}
              placeholder="Compare to..."
            />
          </>
        )}
      </div>
    );
  }

  return (
    <div className={cn("space-y-3", className)}>
      {/* Main Store Selector */}
      <div className="rounded-xl border border-zinc-200 bg-white p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="size-8 rounded-full bg-emerald-100 flex items-center justify-center">
              <MapPin className="size-4 text-emerald-600" />
            </div>
            <div>
              <div className="text-xs text-zinc-500">Shopping at</div>
              <div className="font-medium text-zinc-900">{currentLabel}</div>
            </div>
          </div>

          <StoreDropdown
            stores={stores}
            selectedId={currentStore?.id ?? null}
            onSelect={onStoreChange}
            isLoading={isLoading}
            showAllOption
            variant="button"
          />
        </div>
      </div>

      {/* Compare Store Selector */}
      {showCompare && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="size-8 rounded-full bg-blue-100 flex items-center justify-center">
                <ArrowRightLeft className="size-4 text-blue-600" />
              </div>
              <div>
                <div className="text-xs text-blue-600">Compare with</div>
                <div className="font-medium text-blue-900">
                  {compareStore ? compareLabel : "Select a store to compare"}
                </div>
              </div>
            </div>

            <StoreDropdown
              stores={stores}
              selectedId={compareStore?.id ?? null}
              onSelect={onCompareChange ?? (() => {})}
              isLoading={isLoading}
              showAllOption={false}
              variant="button"
            />
          </div>
        </div>
      )}
    </div>
  );
}

interface StoreDropdownProps {
  stores: Store[];
  selectedId: string | null;
  onSelect: (storeId: string | null) => void;
  isLoading?: boolean;
  showAllOption?: boolean;
  placeholder?: string;
  variant?: "select" | "button";
}

function StoreDropdown({
  stores,
  selectedId,
  onSelect,
  isLoading,
  showAllOption = false,
  placeholder,
  variant = "select",
}: StoreDropdownProps) {
  if (variant === "button") {
    return (
      <div className="relative">
        <select
          value={selectedId ?? ""}
          onChange={(e) => onSelect(e.target.value || null)}
          disabled={isLoading}
          className={cn(
            "appearance-none cursor-pointer",
            "px-3 py-1.5 pr-8 rounded-lg text-sm font-medium",
            "bg-white border border-zinc-200 text-emerald-600",
            "hover:border-zinc-300 transition-colors",
            "focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500",
            "disabled:opacity-50 disabled:cursor-not-allowed"
          )}
        >
          {showAllOption && <option value="">All stores</option>}
          {!showAllOption && !selectedId && (
            <option value="" disabled>
              {placeholder ?? "Select store"}
            </option>
          )}
          {stores.map((store) => (
            <option key={store.id} value={store.id}>
              {store.chainName ? `${store.chainName} - ` : ""}
              {store.name}
            </option>
          ))}
        </select>
        <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 size-4 text-zinc-400 pointer-events-none" />
      </div>
    );
  }

  return (
    <div className="relative">
      <select
        value={selectedId ?? ""}
        onChange={(e) => onSelect(e.target.value || null)}
        disabled={isLoading}
        className={cn(
          "appearance-none cursor-pointer",
          "inline-flex items-center gap-1.5 pl-3 pr-8 py-2 rounded-xl text-sm font-medium",
          "bg-white text-zinc-700 border border-zinc-200",
          "hover:border-zinc-300 transition-colors",
          "focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500",
          "disabled:opacity-50 disabled:cursor-not-allowed"
        )}
      >
        {showAllOption && <option value="">All stores</option>}
        {!showAllOption && !selectedId && (
          <option value="" disabled>
            {placeholder ?? "Select store"}
          </option>
        )}
        {stores.map((store) => (
          <option key={store.id} value={store.id}>
            {store.chainName ? `${store.chainName} - ` : ""}
            {store.name}
          </option>
        ))}
      </select>
      <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 size-4 text-zinc-400 pointer-events-none" />
    </div>
  );
}

/**
 * StoreDiffSummary - Shows what changed when switching stores
 */
interface StoreDiffSummaryProps {
  matched: number;
  sizeChanged: number;
  substituted: number;
  missing: number;
  onViewDetails?: () => void;
  className?: string;
}

export function StoreDiffSummary({
  matched,
  sizeChanged,
  substituted,
  missing,
  onViewDetails,
  className,
}: StoreDiffSummaryProps) {
  const total = matched + sizeChanged + substituted + missing;
  const hasChanges = sizeChanged > 0 || substituted > 0 || missing > 0;

  if (!hasChanges) {
    return (
      <div className={cn("text-sm text-emerald-600 flex items-center gap-1.5", className)}>
        <Check className="size-4" />
        <span>All {total} items matched exactly</span>
      </div>
    );
  }

  return (
    <div className={cn("rounded-lg bg-amber-50 border border-amber-200 p-3", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="text-sm font-medium text-amber-900">
            Some items changed
          </div>
          <div className="text-xs text-amber-700 space-x-3">
            <span>{matched} matched</span>
            {sizeChanged > 0 && <span>• {sizeChanged} size changed</span>}
            {substituted > 0 && <span>• {substituted} substituted</span>}
            {missing > 0 && <span className="text-rose-600">• {missing} missing</span>}
          </div>
        </div>
        {onViewDetails && (
          <button
            type="button"
            onClick={onViewDetails}
            className="text-xs font-medium text-amber-700 hover:text-amber-800"
          >
            View details
          </button>
        )}
      </div>
    </div>
  );
}
