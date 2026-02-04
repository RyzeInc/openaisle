"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { X, ChevronDown, ChevronUp, SlidersHorizontal, Check } from "lucide-react";

// ============================================
// FILTER DRAWER - Slide-up panel for filters
// ============================================

interface FilterDrawerProps {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onReset: () => void;
  children: React.ReactNode;
  title?: string;
  activeCount?: number;
}

export function FilterDrawer({
  open,
  onClose,
  onApply,
  onReset,
  children,
  title = "Filters",
  activeCount = 0,
}: FilterDrawerProps) {
  // Prevent body scroll when open
  React.useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-3xl shadow-2xl",
          "max-h-[85vh] flex flex-col",
          "animate-in slide-in-from-bottom duration-300"
        )}
      >
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-zinc-300" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-100">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="size-5 text-zinc-600" />
            <h2 className="text-lg font-semibold">{title}</h2>
            {activeCount > 0 && (
              <span className="px-2 py-0.5 text-xs font-medium bg-emerald-100 text-emerald-700 rounded-full">
                {activeCount} active
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -m-2 text-zinc-400 hover:text-zinc-600"
            aria-label="Close filters"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4">
          {children}
        </div>

        {/* Footer with Apply/Reset */}
        <div className="flex items-center gap-3 p-4 border-t border-zinc-100 bg-zinc-50/80">
          <button
            type="button"
            onClick={onReset}
            className="flex-1 py-3 text-sm font-medium text-zinc-600 hover:text-zinc-800 rounded-xl border border-zinc-200 hover:bg-zinc-100 transition-colors"
          >
            Reset All
          </button>
          <button
            type="button"
            onClick={() => {
              onApply();
              onClose();
            }}
            className="flex-[2] py-3 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors"
          >
            Apply Filters
          </button>
        </div>
      </div>
    </>
  );
}

// ============================================
// FILTER SECTION - Collapsible accordion
// ============================================

interface FilterSectionProps {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function FilterSection({
  title,
  defaultOpen = true,
  children,
  className,
}: FilterSectionProps) {
  const [isOpen, setIsOpen] = React.useState(defaultOpen);

  return (
    <div className={cn("border-b border-zinc-100 last:border-b-0", className)}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between py-3 text-left"
        aria-expanded={isOpen}
      >
        <span className="font-medium text-zinc-900">{title}</span>
        {isOpen ? (
          <ChevronUp className="size-4 text-zinc-400" />
        ) : (
          <ChevronDown className="size-4 text-zinc-400" />
        )}
      </button>

      {isOpen && (
        <div className="pb-4 animate-in fade-in slide-in-from-top-2 duration-200">
          {children}
        </div>
      )}
    </div>
  );
}

// ============================================
// CHECKBOX FILTER - For brands, stores, etc.
// ============================================

interface CheckboxFilterProps {
  options: Array<{ id: string; label: string; count?: number }>;
  selected: string[];
  onChange: (selected: string[]) => void;
  maxVisible?: number;
  searchable?: boolean;
}

export function CheckboxFilter({
  options,
  selected,
  onChange,
  maxVisible = 5,
  searchable = false,
}: CheckboxFilterProps) {
  const [showAll, setShowAll] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");

  const filtered = searchable && searchQuery
    ? options.filter((opt) =>
        opt.label.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : options;

  const visible = showAll ? filtered : filtered.slice(0, maxVisible);
  const hasMore = filtered.length > maxVisible;

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _handleToggle = (id: string) => {
    if (selected.includes(id)) {
      onChange(selected.filter((s) => s !== id));
    } else {
      onChange([...selected, id]);
    }
  };

  return (
    <div className="space-y-2">
      {searchable && options.length > maxVisible && (
        <input
          type="text"
          placeholder="Search..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
        />
      )}

      <div className="space-y-1">
        {visible.map((option) => (
          <label
            key={option.id}
            className="flex items-center gap-3 py-2 px-2 -mx-2 rounded-lg hover:bg-zinc-50 cursor-pointer"
          >
            <div
              className={cn(
                "size-5 rounded border-2 flex items-center justify-center transition-colors",
                selected.includes(option.id)
                  ? "bg-emerald-600 border-emerald-600"
                  : "border-zinc-300"
              )}
            >
              {selected.includes(option.id) && (
                <Check className="size-3 text-white" />
              )}
            </div>
            <span className="flex-1 text-sm text-zinc-700">{option.label}</span>
            {option.count !== undefined && (
              <span className="text-xs text-zinc-400">({option.count})</span>
            )}
          </label>
        ))}
      </div>

      {hasMore && !searchable && (
        <button
          type="button"
          onClick={() => setShowAll(!showAll)}
          className="text-sm text-emerald-600 hover:text-emerald-700 font-medium"
        >
          {showAll ? "Show less" : `Show all ${options.length}`}
        </button>
      )}
    </div>
  );
}

// ============================================
// PRICE RANGE SLIDER
// ============================================

interface PriceRangeFilterProps {
  min: number;
  max: number;
  value: [number, number];
  onChange: (value: [number, number]) => void;
  step?: number;
}

export function PriceRangeFilter({
  min,
  max,
  value,
  onChange,
  step = 100, // cents
}: PriceRangeFilterProps) {
  const formatPrice = (cents: number) => `$${(cents / 100).toFixed(0)}`;

  const handleMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newMin = parseInt(e.target.value, 10);
    onChange([Math.min(newMin, value[1] - step), value[1]]);
  };

  const handleMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newMax = parseInt(e.target.value, 10);
    onChange([value[0], Math.max(newMax, value[0] + step)]);
  };

  const minPercent = ((value[0] - min) / (max - min)) * 100;
  const maxPercent = ((value[1] - min) / (max - min)) * 100;

  return (
    <div className="space-y-4">
      {/* Value display */}
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-zinc-900">{formatPrice(value[0])}</span>
        <span className="text-zinc-400">to</span>
        <span className="font-medium text-zinc-900">{formatPrice(value[1])}</span>
      </div>

      {/* Dual range slider */}
      <div className="relative h-2 rounded-full bg-zinc-200">
        {/* Active range */}
        <div
          className="absolute h-full bg-emerald-500 rounded-full"
          style={{
            left: `${minPercent}%`,
            width: `${maxPercent - minPercent}%`,
          }}
        />

        {/* Min thumb */}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value[0]}
          onChange={handleMinChange}
          className="absolute w-full h-full opacity-0 cursor-pointer pointer-events-auto"
          style={{ zIndex: 3 }}
        />

        {/* Max thumb */}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value[1]}
          onChange={handleMaxChange}
          className="absolute w-full h-full opacity-0 cursor-pointer pointer-events-auto"
          style={{ zIndex: 4 }}
        />

        {/* Visual thumbs */}
        <div
          className="absolute top-1/2 -translate-y-1/2 size-5 bg-white border-2 border-emerald-500 rounded-full shadow-sm pointer-events-none"
          style={{ left: `calc(${minPercent}% - 10px)` }}
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 size-5 bg-white border-2 border-emerald-500 rounded-full shadow-sm pointer-events-none"
          style={{ left: `calc(${maxPercent}% - 10px)` }}
        />
      </div>

      {/* Labels */}
      <div className="flex justify-between text-xs text-zinc-400">
        <span>{formatPrice(min)}</span>
        <span>{formatPrice(max)}</span>
      </div>
    </div>
  );
}

// ============================================
// TOGGLE CHIPS - For dietary filters
// ============================================

interface ToggleChip {
  id: string;
  label: string;
  icon?: React.ReactNode;
}

interface ToggleChipsFilterProps {
  options: ToggleChip[];
  selected: string[];
  onChange: (selected: string[]) => void;
}

export function ToggleChipsFilter({
  options,
  selected,
  onChange,
}: ToggleChipsFilterProps) {
  const handleToggle = (id: string) => {
    if (selected.includes(id)) {
      onChange(selected.filter((s) => s !== id));
    } else {
      onChange([...selected, id]);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => handleToggle(option.id)}
          className={cn(
            "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors",
            selected.includes(option.id)
              ? "bg-emerald-100 text-emerald-700 border-2 border-emerald-500"
              : "bg-zinc-100 text-zinc-600 border-2 border-transparent hover:bg-zinc-200"
          )}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}

// ============================================
// FILTER TRIGGER BUTTON
// ============================================

interface FilterTriggerProps {
  onClick: () => void;
  activeCount?: number;
  className?: string;
}

export function FilterTrigger({ onClick, activeCount = 0, className }: FilterTriggerProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-colors",
        activeCount > 0
          ? "bg-emerald-100 text-emerald-700 border border-emerald-200"
          : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 border border-transparent",
        className
      )}
    >
      <SlidersHorizontal className="size-4" />
      <span>Filter</span>
      {activeCount > 0 && (
        <span className="px-1.5 py-0.5 text-xs bg-emerald-600 text-white rounded-full min-w-[20px] text-center">
          {activeCount}
        </span>
      )}
    </button>
  );
}
