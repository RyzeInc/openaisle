"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface IllustrationProps {
  className?: string;
}

/**
 * Empty shopping basket illustration
 */
export function EmptyBasketIllustration({ className }: IllustrationProps) {
  return (
    <svg
      className={cn("w-32 h-32", className)}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Basket body */}
      <path
        d="M25 50 L95 50 L85 95 L35 95 Z"
        fill="#F4EFE6"
        stroke="#1a1a1a"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Basket handle */}
      <path
        d="M40 50 C40 30, 80 30, 80 50"
        fill="none"
        stroke="#1a1a1a"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Basket grid lines */}
      <path
        d="M45 55 L40 90 M60 55 L60 90 M75 55 L80 90"
        stroke="#1a1a1a"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.3"
      />
      <path
        d="M30 65 L90 65 M32 80 L88 80"
        stroke="#1a1a1a"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.3"
      />
      {/* Decorative sparkle */}
      <circle cx="98" cy="40" r="3" fill="#10b981" />
      <circle cx="20" cy="55" r="2" fill="#10b981" opacity="0.6" />
    </svg>
  );
}

/**
 * Empty search results illustration
 */
export function EmptySearchIllustration({ className }: IllustrationProps) {
  return (
    <svg
      className={cn("w-32 h-32", className)}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Magnifying glass circle */}
      <circle
        cx="52"
        cy="52"
        r="28"
        fill="#F4EFE6"
        stroke="#1a1a1a"
        strokeWidth="2"
      />
      {/* Inner circle detail */}
      <circle
        cx="52"
        cy="52"
        r="20"
        fill="none"
        stroke="#1a1a1a"
        strokeWidth="1"
        strokeOpacity="0.2"
      />
      {/* Handle */}
      <path
        d="M72 72 L95 95"
        stroke="#1a1a1a"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {/* Question mark or subtle X */}
      <path
        d="M45 48 C45 42, 52 40, 55 44 C58 48, 52 52, 52 56"
        stroke="#1a1a1a"
        strokeWidth="2"
        strokeLinecap="round"
        strokeOpacity="0.4"
      />
      <circle cx="52" cy="62" r="1.5" fill="#1a1a1a" fillOpacity="0.4" />
      {/* Decorative elements */}
      <circle cx="100" cy="30" r="3" fill="#10b981" />
      <circle cx="25" cy="85" r="2" fill="#10b981" opacity="0.6" />
    </svg>
  );
}

/**
 * Search prompt / start searching illustration
 */
export function SearchPromptIllustration({ className }: IllustrationProps) {
  return (
    <svg
      className={cn("w-32 h-32", className)}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Product boxes/items */}
      <rect
        x="20"
        y="45"
        width="25"
        height="35"
        rx="4"
        fill="#F4EFE6"
        stroke="#1a1a1a"
        strokeWidth="2"
      />
      <rect
        x="48"
        y="35"
        width="25"
        height="45"
        rx="4"
        fill="#F4EFE6"
        stroke="#1a1a1a"
        strokeWidth="2"
      />
      <rect
        x="76"
        y="50"
        width="25"
        height="30"
        rx="4"
        fill="#F4EFE6"
        stroke="#1a1a1a"
        strokeWidth="2"
      />
      {/* Product details */}
      <rect x="24" y="52" width="17" height="3" rx="1" fill="#1a1a1a" opacity="0.2" />
      <rect x="24" y="58" width="12" height="2" rx="1" fill="#1a1a1a" opacity="0.15" />
      <rect x="52" y="42" width="17" height="3" rx="1" fill="#1a1a1a" opacity="0.2" />
      <rect x="52" y="48" width="12" height="2" rx="1" fill="#1a1a1a" opacity="0.15" />
      <rect x="80" y="57" width="17" height="3" rx="1" fill="#1a1a1a" opacity="0.2" />
      <rect x="80" y="63" width="12" height="2" rx="1" fill="#1a1a1a" opacity="0.15" />
      {/* Magnifying glass hovering */}
      <circle
        cx="90"
        cy="28"
        r="14"
        fill="white"
        stroke="#1a1a1a"
        strokeWidth="2"
      />
      <path
        d="M100 38 L108 46"
        stroke="#1a1a1a"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Sparkles */}
      <circle cx="30" cy="25" r="2.5" fill="#10b981" />
      <circle cx="15" cy="70" r="2" fill="#10b981" opacity="0.6" />
    </svg>
  );
}

/**
 * Empty feed / no posts illustration
 */
export function EmptyFeedIllustration({ className }: IllustrationProps) {
  return (
    <svg
      className={cn("w-32 h-32", className)}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Chat bubble stack */}
      <rect
        x="20"
        y="30"
        width="60"
        height="40"
        rx="8"
        fill="#F4EFE6"
        stroke="#1a1a1a"
        strokeWidth="2"
      />
      <path
        d="M35 70 L30 82 L45 70"
        fill="#F4EFE6"
        stroke="#1a1a1a"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Message lines */}
      <rect x="28" y="40" width="35" height="3" rx="1.5" fill="#1a1a1a" opacity="0.2" />
      <rect x="28" y="48" width="44" height="3" rx="1.5" fill="#1a1a1a" opacity="0.15" />
      <rect x="28" y="56" width="28" height="3" rx="1.5" fill="#1a1a1a" opacity="0.1" />
      {/* Second bubble behind */}
      <rect
        x="40"
        y="55"
        width="60"
        height="35"
        rx="8"
        fill="white"
        stroke="#1a1a1a"
        strokeWidth="2"
      />
      <rect x="48" y="65" width="35" height="3" rx="1.5" fill="#1a1a1a" opacity="0.2" />
      <rect x="48" y="73" width="44" height="3" rx="1.5" fill="#1a1a1a" opacity="0.15" />
      {/* Sparkle */}
      <circle cx="105" cy="35" r="3" fill="#10b981" />
      <circle cx="15" cy="50" r="2" fill="#10b981" opacity="0.6" />
    </svg>
  );
}

/**
 * Barcode scanner illustration
 */
export function ScannerIllustration({ className }: IllustrationProps) {
  return (
    <svg
      className={cn("w-32 h-32", className)}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Phone outline */}
      <rect
        x="30"
        y="15"
        width="60"
        height="90"
        rx="8"
        fill="#F4EFE6"
        stroke="#1a1a1a"
        strokeWidth="2"
      />
      {/* Screen */}
      <rect
        x="36"
        y="25"
        width="48"
        height="65"
        rx="4"
        fill="white"
        stroke="#1a1a1a"
        strokeWidth="1"
      />
      {/* Barcode */}
      <rect x="44" y="45" width="2" height="25" fill="#1a1a1a" />
      <rect x="49" y="45" width="4" height="25" fill="#1a1a1a" />
      <rect x="56" y="45" width="2" height="25" fill="#1a1a1a" />
      <rect x="61" y="45" width="3" height="25" fill="#1a1a1a" />
      <rect x="67" y="45" width="2" height="25" fill="#1a1a1a" />
      <rect x="72" y="45" width="4" height="25" fill="#1a1a1a" />
      {/* Scan line */}
      <path
        d="M40 57 L80 57"
        stroke="#10b981"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Home indicator */}
      <rect x="52" y="95" width="16" height="4" rx="2" fill="#1a1a1a" opacity="0.3" />
      {/* Sparkles */}
      <circle cx="95" cy="25" r="3" fill="#10b981" />
      <circle cx="20" cy="85" r="2" fill="#10b981" opacity="0.6" />
    </svg>
  );
}

/**
 * Loading/skeleton placeholder illustration
 */
export function LoadingIllustration({ className }: IllustrationProps) {
  return (
    <svg
      className={cn("w-32 h-32 animate-pulse", className)}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Circular loader */}
      <circle
        cx="60"
        cy="60"
        r="35"
        fill="none"
        stroke="#e5e5e5"
        strokeWidth="6"
      />
      <path
        d="M60 25 A35 35 0 0 1 95 60"
        fill="none"
        stroke="#10b981"
        strokeWidth="6"
        strokeLinecap="round"
      />
      {/* Center dot */}
      <circle cx="60" cy="60" r="4" fill="#1a1a1a" opacity="0.2" />
    </svg>
  );
}
