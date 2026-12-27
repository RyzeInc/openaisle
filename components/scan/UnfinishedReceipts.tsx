"use client";

import { Receipt, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface UnfinishedReceipt {
  id: string;
  title: string;
  detail: string;
  onOpen: () => void;
  onDiscard: () => void;
}

/** Receipts kept on this phone. */
export function UnfinishedReceipts({ receipts, className }: { receipts: UnfinishedReceipt[]; className?: string }) {
  if (!receipts.length) return null;
  return (
    <div className={cn("space-y-2", className)}>
      {receipts.map(({ id, title, detail, onOpen, onDiscard }) => (
        <div key={id} className="flex items-center rounded-2xl bg-white text-black shadow-lg">
          <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 p-3 text-left">
            <Receipt className="size-5 shrink-0 text-[#6c47ff]" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{title}</span>
              <span className="block text-xs text-black/60">{detail}</span>
            </span>
          </button>
          <button type="button" onClick={onDiscard} aria-label={`Throw away: ${title}`} className="flex size-11 shrink-0 items-center justify-center text-black/50">
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
