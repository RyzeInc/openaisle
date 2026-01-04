"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Search, Mic, ScanBarcode, X, Clock } from "lucide-react";

interface SearchInputProps {
  /** Current search query */
  value: string;
  /** Called when query changes */
  onChange: (value: string) => void;
  /** Called when user submits search */
  onSubmit?: () => void;
  /** Called when scan button is pressed */
  onScan?: () => void;
  /** Called when voice button is pressed */
  onVoice?: () => void;
  /** Placeholder text */
  placeholder?: string;
  /** Recent searches for suggestions */
  recentSearches?: string[];
  /** Called when a recent search is selected */
  onRecentSelect?: (query: string) => void;
  /** Called when recent searches should be cleared */
  onClearRecent?: () => void;
  /** Auto-complete suggestions */
  suggestions?: string[];
  /** Called when a suggestion is selected */
  onSuggestionSelect?: (suggestion: string) => void;
  /** Whether input is loading */
  isLoading?: boolean;
  /** Disable the input */
  disabled?: boolean;
  className?: string;
}

/**
 * SearchInput - Modern grocery search bar
 * 
 * Features:
 * - Prominent, large search field
 * - Voice search button (optional)
 * - Barcode scan button
 * - Recent searches dropdown
 * - Auto-complete suggestions
 * - Clear button when has content
 */
export function SearchInput({
  value,
  onChange,
  onSubmit,
  onScan,
  onVoice,
  placeholder = "Search products, brands, UPC...",
  recentSearches = [],
  onRecentSelect,
  onClearRecent,
  suggestions = [],
  onSuggestionSelect,
  isLoading = false,
  disabled = false,
  className,
}: SearchInputProps) {
  const [isFocused, setIsFocused] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const hasValue = value.length > 0;
  const showDropdown = isFocused && (recentSearches.length > 0 || suggestions.length > 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit?.();
    inputRef.current?.blur();
  };

  const handleClear = () => {
    onChange("");
    inputRef.current?.focus();
  };

  const handleRecentClick = (query: string) => {
    onChange(query);
    onRecentSelect?.(query);
    inputRef.current?.blur();
  };

  const handleSuggestionClick = (suggestion: string) => {
    onChange(suggestion);
    onSuggestionSelect?.(suggestion);
    inputRef.current?.blur();
  };

  return (
    <div className={cn("relative", className)}>
      <form onSubmit={handleSubmit} role="search" aria-label="Search products">
        <div
          className={cn(
            "relative flex items-center rounded-2xl border bg-white transition-all",
            isFocused
              ? "border-emerald-500 ring-4 ring-emerald-500/10"
              : "border-zinc-200",
            disabled && "opacity-50 cursor-not-allowed"
          )}
        >
          {/* Search Icon */}
          <div className="pl-4 text-zinc-400">
            <Search className="size-5" />
          </div>

          {/* Input */}
          <input
            ref={inputRef}
            type="search"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setTimeout(() => setIsFocused(false), 150)}
            placeholder={placeholder}
            disabled={disabled}
            className={cn(
              "flex-1 px-3 py-3 text-base bg-transparent outline-none",
              "placeholder:text-zinc-400"
            )}
            aria-label="Search products"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
          />

          {/* Action Buttons */}
          <div className="flex items-center gap-1 pr-2">
            {/* Clear Button */}
            {hasValue && (
              <button
                type="button"
                onClick={handleClear}
                className="p-2 text-zinc-400 hover:text-zinc-600 transition-colors"
                aria-label="Clear search"
              >
                <X className="size-4" />
              </button>
            )}

            {/* Voice Button */}
            {onVoice && (
              <button
                type="button"
                onClick={onVoice}
                className="p-2 text-zinc-400 hover:text-emerald-600 transition-colors"
                aria-label="Voice search"
              >
                <Mic className="size-5" />
              </button>
            )}

            {/* Scan Button */}
            {onScan && (
              <button
                type="button"
                onClick={onScan}
                className="p-2 text-zinc-400 hover:text-emerald-600 transition-colors"
                aria-label="Scan barcode"
              >
                <ScanBarcode className="size-5" />
              </button>
            )}
          </div>

          {/* Loading indicator */}
          {isLoading && (
            <div className="absolute right-14 top-1/2 -translate-y-1/2">
              <div className="size-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            </div>
          )}
        </div>
      </form>

      {/* Dropdown: Recent Searches + Suggestions */}
      {showDropdown && (
        <div
          className={cn(
            "absolute z-50 left-0 right-0 mt-2 rounded-xl border border-zinc-200 bg-white shadow-lg overflow-hidden"
          )}
        >
          {/* Suggestions (when typing) */}
          {suggestions.length > 0 && (
            <div className="py-2">
              {suggestions.map((suggestion, i) => (
                <button
                  key={`suggestion-${i}`}
                  type="button"
                  onClick={() => handleSuggestionClick(suggestion)}
                  className="w-full px-4 py-2.5 text-left text-sm hover:bg-zinc-50 flex items-center gap-3"
                >
                  <Search className="size-4 text-zinc-400" />
                  <span>{suggestion}</span>
                </button>
              ))}
            </div>
          )}

          {/* Recent Searches (when empty) */}
          {!hasValue && recentSearches.length > 0 && (
            <div className="py-2">
              <div className="px-4 py-1 flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500 uppercase tracking-wide">
                  Recent
                </span>
                {onClearRecent && (
                  <button
                    type="button"
                    onClick={onClearRecent}
                    className="text-xs text-emerald-600 hover:text-emerald-700"
                  >
                    Clear
                  </button>
                )}
              </div>
              {recentSearches.slice(0, 5).map((query, i) => (
                <button
                  key={`recent-${i}`}
                  type="button"
                  onClick={() => handleRecentClick(query)}
                  className="w-full px-4 py-2.5 text-left text-sm hover:bg-zinc-50 flex items-center gap-3"
                >
                  <Clock className="size-4 text-zinc-400" />
                  <span>{query}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
