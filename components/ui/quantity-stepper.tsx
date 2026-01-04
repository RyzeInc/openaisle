"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Minus, Plus, Trash2 } from "lucide-react";

const quantityStepperVariants = cva(
  "inline-flex items-center rounded-full border transition-colors",
  {
    variants: {
      variant: {
        default: "border-zinc-200 bg-white",
        primary: "border-emerald-200 bg-emerald-50",
      },
      size: {
        sm: "h-7",
        default: "h-8",
        lg: "h-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

const stepperButtonClass = cva(
  "flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
  {
    variants: {
      position: {
        left: "rounded-l-full",
        right: "rounded-r-full",
      },
      size: {
        sm: "w-7 h-7",
        default: "w-8 h-8",
        lg: "w-9 h-9",
      },
    },
  }
);

export interface QuantityStepperProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "onChange">,
    VariantProps<typeof quantityStepperVariants> {
  /** Current quantity value */
  value: number;
  /** Minimum value (default: 0, which triggers removal) */
  min?: number;
  /** Maximum value (default: 99) */
  max?: number;
  /** Called when quantity changes */
  onChange?: (value: number) => void;
  /** Called when quantity reaches 0 (remove action) */
  onRemove?: () => void;
  /** Whether the stepper is disabled */
  disabled?: boolean;
  /** Show delete icon when at min value */
  showRemoveIcon?: boolean;
}

/**
 * QuantityStepper - Inline quantity control for cart items
 * Features:
 * - +/- buttons with tactile feedback
 * - Trash icon when at quantity 1 (configurable)
 * - Supports keyboard input
 * - Optimistic UI friendly
 */
export function QuantityStepper({
  value,
  min = 0,
  max = 99,
  onChange,
  onRemove,
  disabled = false,
  showRemoveIcon = true,
  variant,
  size,
  className,
  ...props
}: QuantityStepperProps) {
  const canDecrement = value > min;
  const canIncrement = value < max;
  const willRemove = value === 1 && min === 0;

  const handleDecrement = () => {
    if (!canDecrement) return;
    
    if (willRemove && onRemove) {
      onRemove();
    } else {
      onChange?.(value - 1);
    }
  };

  const handleIncrement = () => {
    if (!canIncrement) return;
    onChange?.(value + 1);
  };

  const sizeValue = size ?? "default";

  return (
    <div
      className={cn(quantityStepperVariants({ variant, size }), className)}
      {...props}
    >
      <button
        type="button"
        onClick={handleDecrement}
        disabled={disabled || !canDecrement}
        className={cn(
          stepperButtonClass({ position: "left", size: sizeValue }),
          "text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 disabled:cursor-not-allowed"
        )}
        aria-label={willRemove ? "Remove item" : "Decrease quantity"}
      >
        {willRemove && showRemoveIcon ? (
          <Trash2 className="size-3.5 text-rose-500" />
        ) : (
          <Minus className="size-3.5" />
        )}
      </button>

      <span
        className={cn(
          "flex items-center justify-center font-semibold tabular-nums text-zinc-900",
          {
            sm: "min-w-6 text-xs",
            default: "min-w-8 text-sm",
            lg: "min-w-9 text-base",
          }[sizeValue]
        )}
        aria-live="polite"
        aria-atomic="true"
      >
        {value}
      </span>

      <button
        type="button"
        onClick={handleIncrement}
        disabled={disabled || !canIncrement}
        className={cn(
          stepperButtonClass({ position: "right", size: sizeValue }),
          "text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 disabled:cursor-not-allowed"
        )}
        aria-label="Increase quantity"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}
