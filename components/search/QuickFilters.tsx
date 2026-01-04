"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { X, ChevronDown, SlidersHorizontal } from "lucide-react";

export interface FilterChip {
  id: string;
  label: string;
  value: string;
  active?: boolean;
}

interface QuickFiltersProps {
  /** Currently active filters */
  filters: FilterChip[];
  /** Called when a filter is toggled */
  onToggle: (filterId: string) => void;
  /** Called when a filter is removed */
  onRemove?: (filterId: string) => void;
  /** Called to open full filter sheet */
  onOpenFilters?: () => void;
  /** Show "More filters" button */
  showMoreButton?: boolean;
  className?: string;
}

/**
 * QuickFilters - Horizontal scrolling filter chips
 * 
 * Mobile-first pattern: tap-to-toggle chips for fast filtering
 * More complex filters open in a full sheet
 */
export function QuickFilters({
  filters,
  onToggle,
  onRemove,
  onOpenFilters,
  showMoreButton = true,
  className,
}: QuickFiltersProps) {
  const activeCount = filters.filter((f) => f.active).length;

  return (
    <div
      className={cn(
        "flex items-center gap-2 overflow-x-auto scrollbar-hide py-1 -mx-4 px-4",
        className
      )}
    >
      {/* More Filters Button */}
      {showMoreButton && onOpenFilters && (
        <button
          type="button"
          onClick={onOpenFilters}
          className={cn(
            "shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors border",
            activeCount > 0
              ? "bg-emerald-600 text-white border-emerald-600"
              : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300"
          )}
        >
          <SlidersHorizontal className="size-3.5" />
          <span>Filters</span>
          {activeCount > 0 && (
            <span className="bg-white/20 text-white text-xs px-1.5 py-0.5 rounded-full">
              {activeCount}
            </span>
          )}
        </button>
      )}

      {/* Filter Chips */}
      {filters.map((filter) => (
        <FilterChipButton
          key={filter.id}
          filter={filter}
          onToggle={() => onToggle(filter.id)}
          onRemove={onRemove ? () => onRemove(filter.id) : undefined}
        />
      ))}
    </div>
  );
}

interface FilterChipButtonProps {
  filter: FilterChip;
  onToggle: () => void;
  onRemove?: () => void;
}

function FilterChipButton({ filter, onToggle, onRemove }: FilterChipButtonProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={cn(
        "shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors border",
        filter.active
          ? "bg-emerald-100 text-emerald-800 border-emerald-200"
          : "bg-white text-zinc-600 border-zinc-200 hover:border-zinc-300"
      )}
    >
      <span>{filter.label}</span>
      
      {filter.active && onRemove ? (
        <X
          className="size-3.5"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
        />
      ) : (
        <ChevronDown className="size-3.5 opacity-50" />
      )}
    </button>
  );
}

interface SortChipProps {
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  className?: string;
}

/**
 * SortChip - Compact sort selector that looks like a chip
 */
export function SortChip({ value, options, onChange, className }: SortChipProps) {
  return (
    <div className={cn("relative shrink-0", className)}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "appearance-none cursor-pointer",
          "inline-flex items-center gap-1.5 pl-3 pr-7 py-1.5 rounded-full text-sm font-medium",
          "bg-white text-zinc-600 border border-zinc-200 hover:border-zinc-300",
          "transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
        )}
        aria-label="Sort results"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 size-3.5 text-zinc-400 pointer-events-none" />
    </div>
  );
}
