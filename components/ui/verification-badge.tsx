"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

/**
 * Verification levels for price data:
 * 
 * 1. INITIAL (single gray check) - First price input from shelf tag scan
 * 2. RECEIPT_VERIFIED (double gray check) - Same user verified via receipt
 * 3. SECONDARY_SCAN (single green check) - Different user scanned shelf tag
 * 4. FULLY_VERIFIED (double green check) - Secondary user also verified via receipt
 */
export type VerificationLevel = 
  | "initial" 
  | "receipt_verified" 
  | "secondary_scan" 
  | "fully_verified"
  | "unverified";

interface VerificationBadgeProps {
  level: VerificationLevel;
  size?: "sm" | "md" | "lg";
  className?: string;
  showTooltip?: boolean;
}

const sizeMap = {
  sm: "size-3",
  md: "size-4",
  lg: "size-5",
};

const tooltipMap: Record<VerificationLevel, string> = {
  unverified: "Price not yet verified",
  initial: "Scanned from shelf tag",
  receipt_verified: "Verified by receipt",
  secondary_scan: "Confirmed by another shopper",
  fully_verified: "Fully verified by multiple shoppers",
};

/**
 * VerificationBadge - Shows price verification status with checkmarks
 * 
 * Design matches the screenshot:
 * - Single gray checkmark: initial scan
 * - Double gray checkmark: receipt verified by same user
 * - Single green checkmark: secondary user scan
 * - Double green checkmark: fully verified by secondary receipt
 */
export function VerificationBadge({
  level,
  size = "md",
  className,
  showTooltip = true,
}: VerificationBadgeProps) {
  const iconSize = sizeMap[size];
  
  // Determine colors and check count based on level
  const isGreen = level === "secondary_scan" || level === "fully_verified";
  const isDouble = level === "receipt_verified" || level === "fully_verified";
  
  const colorClass = isGreen 
    ? "text-emerald-500" 
    : level === "unverified" 
      ? "text-zinc-300"
      : "text-zinc-400";

  if (level === "unverified") {
    return null; // Don't show anything for unverified
  }

  return (
    <div 
      className={cn("inline-flex items-center", className)}
      title={showTooltip ? tooltipMap[level] : undefined}
    >
      <Check className={cn(iconSize, colorClass, "stroke-[3]")} />
      {isDouble && (
        <Check className={cn(iconSize, colorClass, "stroke-[3] -ml-1.5")} />
      )}
    </div>
  );
}

/**
 * Format timestamp to relative time display
 * Returns: "just now", "5 min ago", "2 hr ago", "yesterday", "3 days ago", "last month"
 */
export function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const delta = now - timestamp;
  
  const minutes = Math.floor(delta / (1000 * 60));
  const hours = Math.floor(delta / (1000 * 60 * 60));
  const days = Math.floor(delta / (1000 * 60 * 60 * 24));
  const weeks = Math.floor(days / 7);
  const months = Math.floor(days / 30);
  
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (hours < 24) return `${hours} hr ago`;
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  if (weeks < 4) return `${weeks} week${weeks > 1 ? "s" : ""} ago`;
  return `last month`;
}

/**
 * Compact time format for list views
 * Returns: "1 min", "2 hr", "3 days", "last week", "last month"
 */
export function formatCompactTime(timestamp: number): string {
  const now = Date.now();
  const delta = now - timestamp;
  
  const minutes = Math.floor(delta / (1000 * 60));
  const hours = Math.floor(delta / (1000 * 60 * 60));
  const days = Math.floor(delta / (1000 * 60 * 60 * 24));
  const weeks = Math.floor(days / 7);
  
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min`;
  if (hours < 24) return `${hours} hr`;
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  if (weeks < 4) return `last week`;
  return "last month";
}

/**
 * TimeStamp component for basket items
 */
interface TimeStampProps {
  timestamp: number;
  className?: string;
  compact?: boolean;
}

export function TimeStamp({ timestamp, className, compact = true }: TimeStampProps) {
  const text = compact ? formatCompactTime(timestamp) : formatRelativeTime(timestamp);
  
  return (
    <span className={cn("text-xs text-zinc-400 flex items-center gap-1", className)}>
      <ClockIcon className="size-3" />
      {text}
    </span>
  );
}

function ClockIcon({ className }: { className?: string }) {
  return (
    <svg 
      viewBox="0 0 16 16" 
      fill="none" 
      className={className}
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <circle cx="8" cy="8" r="6.5" />
      <path d="M8 4.5V8L10.5 10.5" strokeLinecap="round" />
    </svg>
  );
}
