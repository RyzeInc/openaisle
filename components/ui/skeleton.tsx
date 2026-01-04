"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type SkeletonProps = React.HTMLAttributes<HTMLDivElement>;

/**
 * Base skeleton animation component
 */
function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-zinc-200", className)}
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

export { Skeleton, SkeletonText, SkeletonSearchRow, SkeletonBasketRow, SkeletonCard };
