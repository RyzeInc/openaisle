"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Plus } from "lucide-react";
import { QuantityStepper } from "./quantity-stepper";

const addButtonVariants = cva(
  "inline-flex items-center justify-center rounded-full font-medium transition-all active:scale-95",
  {
    variants: {
      variant: {
        default: "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm",
        outline: "border-2 border-emerald-600 text-emerald-600 hover:bg-emerald-50",
        ghost: "text-emerald-600 hover:bg-emerald-50",
      },
      size: {
        sm: "h-7 px-2.5 text-xs gap-1",
        default: "h-8 px-3 text-sm gap-1.5",
        lg: "h-9 px-4 text-base gap-2",
        icon: "size-8",
        "icon-sm": "size-7",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface AddStepperProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "onChange">,
    VariantProps<typeof addButtonVariants> {
  /** Current quantity (0 = show Add button, >0 = show stepper) */
  quantity: number;
  /** Called when quantity changes */
  onChange?: (quantity: number) => void;
  /** Called when item is removed (quantity → 0) */
  onRemove?: () => void;
  /** Label for the add button */
  addLabel?: string;
  /** Whether to show icon-only add button */
  iconOnly?: boolean;
  /** Whether controls are disabled */
  disabled?: boolean;
  /** Maximum quantity */
  max?: number;
}

/**
 * AddStepper - One-tap add that transforms into quantity stepper
 * 
 * Key grocery UX pattern:
 * - Initial state: "Add" button (or just + icon)
 * - After adding: Shows quantity stepper with +/-
 * - Removing last item reverts to Add button
 * 
 * This avoids forcing users to product detail pages just to add items.
 */
export function AddStepper({
  quantity,
  onChange,
  onRemove,
  addLabel = "Add",
  iconOnly = false,
  disabled = false,
  max = 99,
  variant,
  size,
  className,
  ...props
}: AddStepperProps) {
  const handleAdd = () => {
    onChange?.(1);
  };

  const handleQuantityChange = (newQuantity: number) => {
    onChange?.(newQuantity);
  };

  const handleRemove = () => {
    onChange?.(0);
    onRemove?.();
  };

  // Show stepper when quantity > 0
  if (quantity > 0) {
    const stepperSize = size === "lg" ? "lg" : size === "sm" || size === "icon-sm" ? "sm" : "default";
    
    return (
      <div className={className} {...props}>
        <QuantityStepper
          value={quantity}
          onChange={handleQuantityChange}
          onRemove={handleRemove}
          disabled={disabled}
          max={max}
          size={stepperSize}
          variant="primary"
        />
      </div>
    );
  }

  // Show Add button when quantity is 0
  const sizeValue = iconOnly ? (size === "sm" ? "icon-sm" : "icon") : size;

  return (
    <div className={className} {...props}>
      <button
        type="button"
        onClick={handleAdd}
        disabled={disabled}
        className={cn(
          addButtonVariants({ variant, size: sizeValue }),
          "disabled:opacity-50 disabled:cursor-not-allowed"
        )}
        aria-label={`Add ${addLabel} to basket`}
      >
        <Plus className={cn("shrink-0", iconOnly ? "size-4" : "size-3.5")} />
        {!iconOnly && <span>{addLabel}</span>}
      </button>
    </div>
  );
}
