"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Animation style */
  animation?: "pulse" | "shimmer" | "none";
}

/**
 * Base skeleton animation component with shimmer support
 */
function Skeleton({ className, animation = "shimmer", ...props }: SkeletonProps) {
  return (
    <div
      className={cn(
        "rounded-md bg-zinc-200",
        animation === "pulse" && "animate-pulse",
        animation === "shimmer" && "relative overflow-hidden before:absolute before:inset-0 before:-translate-x-full before:animate-[shimmer_1.5s_infinite] before:bg-gradient-to-r before:from-transparent before:via-white/40 before:to-transparent",
        className
      )}
      {...props}
    />
  );
}

/**
 * SkeletonText - Text placeholder with natural width variation
 */
interface SkeletonTextProps extends SkeletonProps {
  lines?: number;
}

function SkeletonText({ lines = 1, className, ...props }: SkeletonTextProps) {
  const widths = ["w-full", "w-5/6", "w-4/5", "w-3/4", "w-2/3"];
  
  return (
    <div className={cn("space-y-2", className)} {...props}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={cn("h-4", widths[i % widths.length])}
        />
      ))}
    </div>
  );
}

/**
 * SkeletonSearchRow - Skeleton for search result items
 * Matches the layout of SearchResultRow component
 */
function SkeletonSearchRow({ className, ...props }: SkeletonProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 p-3 rounded-xl border border-zinc-100 bg-white",
        className
      )}
      {...props}
    >
      {/* Product image placeholder */}
      <Skeleton className="size-14 rounded-lg shrink-0" />
      
      {/* Product info */}
      <div className="flex-1 min-w-0 space-y-2">
        <Skeleton className="h-4 w-3/4" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-12" />
        </div>
        <div className="flex items-center gap-1.5">
          <Skeleton className="h-4 w-14 rounded-full" />
          <Skeleton className="h-4 w-12 rounded-full" />
        </div>
      </div>
      
      {/* Price + Add button */}
      <div className="shrink-0 text-right space-y-2">
        <Skeleton className="h-5 w-14 ml-auto" />
        <Skeleton className="h-8 w-16 rounded-full ml-auto" />
      </div>
    </div>
  );
}

/**
 * SkeletonBasketRow - Skeleton for basket item rows
 */
function SkeletonBasketRow({ className, ...props }: SkeletonProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 p-4",
        className
      )}
      {...props}
    >
      {/* Product image placeholder */}
      <Skeleton className="size-12 rounded-lg shrink-0" />
      
      {/* Product info */}
      <div className="flex-1 min-w-0 space-y-2">
        <Skeleton className="h-4 w-2/3" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-4 w-14 rounded" />
        </div>
      </div>
      
      {/* Quantity + Price */}
      <div className="shrink-0 flex items-center gap-3">
        <Skeleton className="h-8 w-20 rounded-full" />
        <Skeleton className="h-5 w-12" />
      </div>
    </div>
  );
}

/**
 * SkeletonCard - General card skeleton
 */
function SkeletonCard({ className, ...props }: SkeletonProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-zinc-100 bg-white p-4 space-y-3",
        className
      )}
      {...props}
    >
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
      <Skeleton className="h-20 w-full rounded-lg" />
    </div>
  );
}

/**
 * SkeletonProductDetail - Full product detail page skeleton
 */
function SkeletonProductDetail({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("space-y-6", className)} {...props}>
      {/* Image */}
      <Skeleton className="aspect-square w-full rounded-2xl" />

      {/* Product info */}
      <div className="px-4 space-y-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        
        {/* Price */}
        <div className="flex items-center gap-3 pt-2">
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-4 w-16" />
        </div>
      </div>

      {/* Store comparison */}
      <div className="px-4">
        <Skeleton className="h-5 w-32 mb-3" />
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      </div>

      {/* Add to cart */}
      <div className="px-4">
        <Skeleton className="h-14 w-full rounded-2xl" />
      </div>
    </div>
  );
}

/**
 * SkeletonStoreCard - Skeleton for store selection cards
 */
function SkeletonStoreCard({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("flex items-center gap-4 p-4 rounded-2xl border border-zinc-200", className)} {...props}>
      <Skeleton className="shrink-0 size-12 rounded-xl" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-48" />
        <Skeleton className="h-3 w-24" />
      </div>
      <Skeleton className="shrink-0 size-5 rounded" />
    </div>
  );
}

/**
 * SkeletonPriceHistory - Skeleton for price history chart
 */
function SkeletonPriceHistory({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("space-y-3", className)} {...props}>
      <Skeleton className="h-5 w-28" />
      <Skeleton className="h-32 w-full rounded-xl" />
      <div className="flex justify-between">
        <Skeleton className="h-3 w-12" />
        <Skeleton className="h-3 w-12" />
        <Skeleton className="h-3 w-12" />
        <Skeleton className="h-3 w-12" />
      </div>
    </div>
  );
}

/**
 * SkeletonGrid - Grid of product cards
 */
interface SkeletonGridProps extends SkeletonProps {
  count?: number;
  columns?: 2 | 3 | 4;
}

function SkeletonGrid({ count = 6, columns = 2, className, ...props }: SkeletonGridProps) {
  const gridCols = {
    2: "grid-cols-2",
    3: "grid-cols-3",
    4: "grid-cols-4",
  };
  
  return (
    <div className={cn("grid gap-3", gridCols[columns], className)} {...props}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-4 rounded-2xl border border-zinc-200 space-y-3">
          <Skeleton className="aspect-square rounded-xl" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
          <div className="flex items-center justify-between pt-2">
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-8 w-8 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export { 
  Skeleton, 
  SkeletonText, 
  SkeletonSearchRow, 
  SkeletonBasketRow, 
  SkeletonCard,
  SkeletonProductDetail,
  SkeletonStoreCard,
  SkeletonPriceHistory,
  SkeletonGrid,
};
