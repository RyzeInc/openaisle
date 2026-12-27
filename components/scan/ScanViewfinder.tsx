"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * The scan area: four corner brackets. The ref goes on the box itself, because
 * the scanner measures it to know which part of the camera picture to read.
 */
export function FocusFrame({ ref }: { ref: React.Ref<HTMLDivElement> }) {
  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute left-1/2 top-[24%] h-[36%] w-[88%] max-w-[420px] -translate-x-1/2"
    >
      {["left-0 top-0", "right-0 top-0 rotate-90", "bottom-0 right-0 rotate-180", "bottom-0 left-0 -rotate-90"].map(
        (corner) => (
          <svg
            key={corner}
            viewBox="0 0 44 44"
            className={cn("absolute size-11 text-white/85 drop-shadow", corner)}
            fill="none"
            stroke="currentColor"
            strokeWidth={5}
            strokeLinecap="round"
          >
            <path d="M3 41V29A26 26 0 0 1 29 3H41" />
          </svg>
        ),
      )}
    </div>
  );
}

/** Round camera control. White with a green icon while switched on. */
export function RoundButton({
  on = false,
  className,
  ...props
}: React.ComponentProps<"button"> & { on?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-full transition-colors [&_svg]:size-5",
        on ? "bg-white text-emerald-600" : "bg-black/45 text-white backdrop-blur-md",
        className,
      )}
      {...props}
    />
  );
}

export type ScanMode = "shelf" | "receipt";

/** What the camera is for. Stays in the same place in both. */
export function ModeSwitch({ mode, onChange, unfinished = 0 }: { mode: ScanMode; onChange: (mode: ScanMode) => void; unfinished?: number }) {
  return (
    <div role="group" aria-label="What to scan" className="flex h-12 rounded-full bg-black/45 p-1 backdrop-blur-md">
      {(["shelf", "receipt"] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={mode === option}
          onClick={() => mode !== option && onChange(option)}
          className={cn(
            "relative w-24 rounded-full text-sm font-semibold transition-colors",
            mode === option ? "bg-white text-black" : "text-white",
          )}
        >
          {option === "shelf" ? "Shelf" : "Receipt"}
          {option === "receipt" && mode === "shelf" && unfinished > 0 && (
            <span className="absolute right-2 top-1.5 size-2 rounded-full bg-[#f5a524]">
              <span className="sr-only">, one to finish</span>
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
