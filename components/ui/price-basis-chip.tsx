"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import type { PriceBasis } from "@/lib/priceBasisInference";

const priceBasisChipVariants = cva(
  "inline-flex items-center gap-1 rounded-full font-medium transition-colors",
  {
    variants: {
      basis: {
        each: "bg-emerald-100 text-emerald-700",
        lb: "bg-amber-100 text-amber-700",
        oz: "bg-blue-100 text-blue-700",
        fl_oz: "bg-blue-100 text-blue-700",
        gal: "bg-cyan-100 text-cyan-700",
        ct: "bg-violet-100 text-violet-700",
        "100ct": "bg-violet-100 text-violet-700",
        kg: "bg-amber-100 text-amber-700",
        g: "bg-blue-100 text-blue-700",
      },
      size: {
        sm: "px-2 py-0.5 text-[10px]",
        default: "px-2.5 py-1 text-xs",
        lg: "px-3 py-1.5 text-sm",
      },
      interactive: {
        true: "cursor-pointer hover:ring-2 hover:ring-offset-1",
        false: "",
      },
    },
    defaultVariants: {
      basis: "each",
      size: "default",
      interactive: false,
    },
  }
);

export const basisLabels: Record<PriceBasis, string> = {
  each: "Each",
  lb: "Per lb",
  oz: "Per oz",
  fl_oz: "Per fl oz",
  gal: "Per gal",
  ct: "Per ct",
  "100ct": "Per 100 ct",
  kg: "Per kg",
  g: "Per g",
};

const basisIcons: Record<PriceBasis, string> = {
  each: "📦",
  lb: "⚖️",
  oz: "⚖️",
  fl_oz: "💧",
  gal: "🪣",
  ct: "#️⃣",
  "100ct": "#️⃣",
  kg: "⚖️",
  g: "⚖️",
};

export interface PriceBasisChipProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, "onClick">,
    VariantProps<typeof priceBasisChipVariants> {
  /** The price basis to display */
  basis: PriceBasis;
  /** Show icon */
  showIcon?: boolean;
  /** Callback when clicked (for editing) */
  onClick?: () => void;
}

/**
 * PriceBasisChip - Shows how an item is priced (Each, Per lb, Per oz, etc.)
 * 
 * Used in:
 * - Scan confirmation screen
 * - Search results
 * - Basket items
 */
export function PriceBasisChip({
  basis,
  size,
  showIcon = false,
  onClick,
  className,
  ...props
}: PriceBasisChipProps) {
  const Component = onClick ? "button" : "span";
  
  return (
    <Component
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        priceBasisChipVariants({ 
          basis, 
          size, 
          interactive: !!onClick,
        }), 
        className
      )}
      {...props}
    >
      {showIcon && <span aria-hidden="true">{basisIcons[basis]}</span>}
      <span>{basisLabels[basis]}</span>
      {onClick && (
        <svg 
          className="size-3 ml-0.5 opacity-60" 
          fill="none" 
          viewBox="0 0 24 24" 
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      )}
    </Component>
  );
}
