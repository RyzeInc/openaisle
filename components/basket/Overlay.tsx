"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

/**
 * A sheet or a question over the whole app. It's drawn outside the tab, because
 * inside one, "fixed" follows the scrolled list and opens out of sight.
 */
export function Overlay({
  label,
  role = "dialog",
  onClose,
  className,
  children,
}: {
  label: string;
  role?: "dialog" | "alertdialog";
  onClose: () => void;
  className: string;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[60] text-zinc-950">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden />
      <div ref={panel} tabIndex={-1} role={role} aria-modal="true" aria-label={label} className={cn("absolute overscroll-contain bg-white outline-none", className)}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export const SHEET = "inset-x-0 bottom-0 mx-auto max-h-[85dvh] max-w-xl overflow-y-auto rounded-t-3xl";
