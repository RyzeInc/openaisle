"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Animation utilities for grocery-grade UX
 * 
 * Features:
 * - Fade in/out for list items
 * - Slide transitions for sheets
 * - Scale for buttons (active states)
 * - Stagger for list loading
 */

// CSS class sets for common animations (use with Tailwind's animate utilities)
export const animations = {
  // Fade animations
  fadeIn: "animate-in fade-in duration-200",
  fadeOut: "animate-out fade-out duration-150",
  
  // Slide animations
  slideInFromBottom: "animate-in slide-in-from-bottom-4 duration-300",
  slideInFromTop: "animate-in slide-in-from-top-4 duration-300",
  slideInFromRight: "animate-in slide-in-from-right-4 duration-300",
  slideInFromLeft: "animate-in slide-in-from-left-4 duration-300",
  slideOutToBottom: "animate-out slide-out-to-bottom-4 duration-200",
  
  // Scale animations
  scaleIn: "animate-in zoom-in-95 duration-200",
  scaleOut: "animate-out zoom-out-95 duration-150",
  
  // Combined
  fadeSlideIn: "animate-in fade-in slide-in-from-bottom-2 duration-200",
  fadeScaleIn: "animate-in fade-in zoom-in-95 duration-200",
} as const;

/**
 * Animated list item wrapper with stagger support
 */
export function AnimatedListItem({
  children,
  index = 0,
  staggerDelay = 50,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  index?: number;
  staggerDelay?: number;
}) {
  const delay = index * staggerDelay;
  
  return (
    <div
      className={cn(
        "animate-in fade-in slide-in-from-bottom-2 duration-300 fill-mode-both",
        className
      )}
      style={{ animationDelay: `${delay}ms` }}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Animated presence wrapper for enter/exit animations
 */
export function AnimatedPresence({
  show,
  children,
  className,
  enterAnimation = animations.fadeIn,
  exitAnimation = animations.fadeOut,
}: {
  show: boolean;
  children: React.ReactNode;
  className?: string;
  enterAnimation?: string;
  exitAnimation?: string;
}) {
  const [shouldRender, setShouldRender] = React.useState(show);
  const [isExiting, setIsExiting] = React.useState(false);

  React.useEffect(() => {
    if (show) {
      setShouldRender(true);
      setIsExiting(false);
    } else if (shouldRender) {
      setIsExiting(true);
      // Wait for exit animation to complete
      const timer = setTimeout(() => {
        setShouldRender(false);
        setIsExiting(false);
      }, 200); // Match exit animation duration
      return () => clearTimeout(timer);
    }
  }, [show, shouldRender]);

  if (!shouldRender) return null;

  return (
    <div className={cn(isExiting ? exitAnimation : enterAnimation, className)}>
      {children}
    </div>
  );
}

/**
 * Collapsible animated container
 */
export function AnimatedCollapse({
  open,
  children,
  className,
}: {
  open: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const contentRef = React.useRef<HTMLDivElement>(null);
  const [height, setHeight] = React.useState<number | "auto">(open ? "auto" : 0);

  React.useEffect(() => {
    if (open) {
      const contentHeight = contentRef.current?.scrollHeight ?? 0;
      setHeight(contentHeight);
      // After animation, set to auto for dynamic content
      const timer = setTimeout(() => setHeight("auto"), 300);
      return () => clearTimeout(timer);
    } else {
      // First set explicit height, then collapse
      const contentHeight = contentRef.current?.scrollHeight ?? 0;
      setHeight(contentHeight);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setHeight(0));
      });
    }
  }, [open]);

  return (
    <div
      className={cn("overflow-hidden transition-[height] duration-300 ease-out", className)}
      style={{ height: typeof height === "number" ? `${height}px` : height }}
    >
      <div ref={contentRef}>{children}</div>
    </div>
  );
}

/**
 * Button with haptic feedback placeholder
 * (Actual haptics require native integration)
 */
export function HapticButton({
  children,
  hapticType = "light",
  className,
  onClick,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  hapticType?: "light" | "medium" | "heavy" | "success" | "error";
}) {
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    // Trigger haptic feedback if available
    if ("vibrate" in navigator) {
      const patterns: Record<string, number | number[]> = {
        light: 10,
        medium: 25,
        heavy: 50,
        success: [10, 30, 10],
        error: [50, 100, 50],
      };
      navigator.vibrate(patterns[hapticType] ?? 10);
    }
    
    onClick?.(e);
  };

  return (
    <button
      className={cn(
        "active:scale-[0.98] transition-transform duration-75",
        className
      )}
      onClick={handleClick}
      {...props}
    >
      {children}
    </button>
  );
}

/**
 * Pull-to-refresh indicator (visual only)
 */
export function PullToRefreshIndicator({
  progress,
  isRefreshing,
  className,
}: {
  progress: number; // 0 to 1
  isRefreshing: boolean;
  className?: string;
}) {
  const rotation = Math.min(progress * 360, 360);
  
  return (
    <div
      className={cn(
        "flex items-center justify-center py-4 transition-opacity",
        progress > 0 || isRefreshing ? "opacity-100" : "opacity-0",
        className
      )}
    >
      <div
        className={cn(
          "size-6 border-2 border-zinc-300 border-t-blue-600 rounded-full",
          isRefreshing && "animate-spin"
        )}
        style={{
          transform: isRefreshing ? undefined : `rotate(${rotation}deg)`,
        }}
      />
    </div>
  );
}

/**
 * Loading spinner
 */
export function Spinner({
  size = "md",
  className,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizes = {
    sm: "size-4 border-2",
    md: "size-6 border-2",
    lg: "size-8 border-3",
  };

  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn(
        "border-zinc-200 border-t-blue-600 rounded-full animate-spin",
        sizes[size],
        className
      )}
    />
  );
}

/**
 * Shimmer effect overlay for loading states
 */
export function ShimmerOverlay({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "absolute inset-0 overflow-hidden",
        className
      )}
      aria-hidden="true"
    >
      <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/50 to-transparent" />
    </div>
  );
}
