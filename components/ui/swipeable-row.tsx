"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Trash2 } from "lucide-react";

interface SwipeableRowProps {
  children: React.ReactNode;
  onDelete?: () => void;
  deleteThreshold?: number;
  /** Describes what gets deleted, for the revealed button's accessible name. */
  deleteLabel?: string;
  className?: string;
}

/**
 * SwipeableRow - Swipe-to-delete wrapper for list items
 *
 * Swipe left to reveal delete action, then either release past the threshold or
 * tap the revealed button. The revealed control is a real <button> so a partial
 * swipe is not a dead end — the gesture is an accelerator, never the only way
 * through. Callers should still offer a non-gesture control of their own for
 * keyboard users, since the button only exists once a swipe is in progress.
 */
export function SwipeableRow({
  children,
  onDelete,
  deleteThreshold = 80,
  deleteLabel = "item",
  className,
}: SwipeableRowProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [translateX, setTranslateX] = React.useState(0);
  const [isDragging, setIsDragging] = React.useState(false);
  const startXRef = React.useRef(0);
  const currentXRef = React.useRef(0);

  const handleTouchStart = React.useCallback((e: React.TouchEvent) => {
    startXRef.current = e.touches[0].clientX;
    currentXRef.current = e.touches[0].clientX;
    setIsDragging(true);
  }, []);

  const handleTouchMove = React.useCallback((e: React.TouchEvent) => {
    if (!isDragging) return;
    
    currentXRef.current = e.touches[0].clientX;
    const diff = currentXRef.current - startXRef.current;
    
    // Only allow swiping left (negative diff)
    if (diff < 0) {
      // Add resistance as user swipes further
      const resistance = Math.min(Math.abs(diff), 150);
      setTranslateX(-resistance);
    } else {
      setTranslateX(0);
    }
  }, [isDragging]);

  const handleTouchEnd = React.useCallback(() => {
    setIsDragging(false);
    
    if (Math.abs(translateX) >= deleteThreshold && onDelete) {
      // Animate out and delete
      setTranslateX(-300);
      setTimeout(() => {
        onDelete();
      }, 200);
    } else {
      // Snap back
      setTranslateX(0);
    }
  }, [translateX, deleteThreshold, onDelete]);

  // Mouse support for desktop testing
  const handleMouseDown = React.useCallback((e: React.MouseEvent) => {
    startXRef.current = e.clientX;
    currentXRef.current = e.clientX;
    setIsDragging(true);
  }, []);

  const handleMouseMove = React.useCallback((e: React.MouseEvent) => {
    if (!isDragging) return;
    
    currentXRef.current = e.clientX;
    const diff = currentXRef.current - startXRef.current;
    
    if (diff < 0) {
      const resistance = Math.min(Math.abs(diff), 150);
      setTranslateX(-resistance);
    } else {
      setTranslateX(0);
    }
  }, [isDragging]);

  const handleMouseUp = React.useCallback(() => {
    if (!isDragging) return;
    setIsDragging(false);
    
    if (Math.abs(translateX) >= deleteThreshold && onDelete) {
      setTranslateX(-300);
      setTimeout(() => {
        onDelete();
      }, 200);
    } else {
      setTranslateX(0);
    }
  }, [isDragging, translateX, deleteThreshold, onDelete]);

  // Global mouse up handler
  React.useEffect(() => {
    const handleGlobalMouseUp = () => {
      if (isDragging) {
        handleMouseUp();
      }
    };

    window.addEventListener("mouseup", handleGlobalMouseUp);
    return () => window.removeEventListener("mouseup", handleGlobalMouseUp);
  }, [isDragging, handleMouseUp]);

  const showDelete = translateX < -20;

  return (
    <div 
      ref={containerRef}
      className={cn("relative overflow-hidden", className)}
    >
      {/* Delete action revealed by the swipe — tappable, not just decorative */}
      <button
        type="button"
        onClick={onDelete}
        tabIndex={showDelete ? 0 : -1}
        aria-hidden={!showDelete}
        aria-label={`Delete ${deleteLabel}`}
        className={cn(
          "absolute inset-y-0 right-0 flex items-center justify-end bg-red-500 transition-opacity",
          showDelete
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        )}
        style={{ width: Math.max(Math.abs(translateX), 80) }}
      >
        <span className="flex items-center gap-2 px-4 text-white">
          <Trash2 className="size-5" />
          {Math.abs(translateX) >= deleteThreshold && (
            <span className="text-sm font-medium">Release to delete</span>
          )}
        </span>
      </button>

      {/* Main content */}
      <div
        className={cn(
          "relative bg-white",
          isDragging ? "" : "transition-transform duration-200"
        )}
        style={{ transform: `translateX(${translateX}px)` }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseUp}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Checkbox for multi-select mode
 */
interface SelectableCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}

export function SelectableCheckbox({
  checked,
  onChange,
  className,
}: SelectableCheckboxProps) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={cn(
        "size-6 rounded-full border-2 flex items-center justify-center transition-colors",
        checked
          ? "bg-emerald-500 border-emerald-500 text-white"
          : "border-zinc-300 bg-white",
        className
      )}
    >
      {checked && (
        <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M2 6L5 9L10 3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}
