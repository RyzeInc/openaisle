"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { formatPriceBasis, type PriceBasis } from "@/lib/priceBasisInference";
import { UNITS } from "@/lib/units";

const priceBasisChipVariants = cva(
  "inline-flex items-center gap-1 rounded-full font-medium transition-colors",
  {
    variants: {
      kind: {
        each: "bg-emerald-100 text-emerald-700",
        weight: "bg-amber-100 text-amber-700",
        volume: "bg-blue-100 text-blue-700",
        other: "bg-violet-100 text-violet-700",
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
      kind: "each",
      size: "default",
      interactive: false,
    },
  }
);

const chipKind = (basis: PriceBasis) => {
  if (basis === "each") return "each";
  const { kind } = UNITS[basis] ?? {};
  return kind === "weight" || kind === "volume" ? kind : "other";
};

const kindIcons = { each: "📦", weight: "⚖️", volume: "💧", other: "#️⃣" };

export interface PriceBasisChipProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, "onClick">,
    Omit<VariantProps<typeof priceBasisChipVariants>, "kind"> {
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
          kind: chipKind(basis),
          size, 
          interactive: !!onClick,
        }), 
        className
      )}
      {...props}
    >
      {showIcon && <span aria-hidden="true">{kindIcons[chipKind(basis)]}</span>}
      <span>{formatPriceBasis(basis)}</span>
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
