"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { MapPin } from "lucide-react";

const storeChipVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "bg-zinc-100 text-zinc-700",
        selected: "bg-emerald-100 text-emerald-800",
        compare: "bg-blue-100 text-blue-800",
        muted: "bg-zinc-50 text-zinc-500",
      },
      size: {
        sm: "px-2 py-0.5 text-[10px]",
        default: "px-2.5 py-1",
        lg: "px-3 py-1.5 text-sm",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface StoreChipProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof storeChipVariants> {
  storeName: string;
  chainName?: string;
  showIcon?: boolean;
}

/**
 * StoreChip - Compact store indicator
 * Shows chain name (if different from store name) + store name
 * Used in search results, basket items, and store selection UI
 */
export function StoreChip({
  storeName,
  chainName,
  showIcon = false,
  variant,
  size,
  className,
  ...props
}: StoreChipProps) {
  const displayName = chainName && chainName !== storeName 
    ? `${chainName} · ${storeName}` 
    : storeName;

  return (
    <span
      className={cn(storeChipVariants({ variant, size }), className)}
      {...props}
    >
      {showIcon && <MapPin className="size-3 shrink-0" />}
      <span className="truncate max-w-[120px]">{displayName}</span>
    </span>
  );
}
