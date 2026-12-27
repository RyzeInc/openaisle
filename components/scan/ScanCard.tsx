"use client";

import * as React from "react";
import { Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { AddablePhoto } from "@/components/ui/product-image";

/** How far a drag has to go before letting go counts as a swipe. */
const SWIPE_PX = 60;

export interface ScanCardProps {
  /** Frosted glass with a spinner, until there's a product to show. */
  loading: boolean;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  /** For a product without a photo: gets the one the shopper took. */
  onAddPhoto?: (file: File) => void;
  addingPhoto?: boolean;
  price?: {
    amount: string;
    detail?: string;
    /** The sale, when there is one. */
    deal?: React.ReactNode;
    /** False shows amber: the reader wasn't certain. */
    sure: boolean;
  };
  /** Shown where the price goes when there isn't one. */
  message?: string;
  action?: {
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
    busy?: boolean;
  };
  /** Another way forward, for when the first one doesn't work. */
  secondary?: { label: string; onClick: () => void };
  /** Tap the card or swipe it up. */
  onOpen?: () => void;
  /** Swipe down or the X. */
  onDismiss: () => void;
}

/**
 * The window that slides up over the live camera when a barcode is found.
 */
export function ScanCard({
  loading,
  title,
  subtitle,
  imageUrl,
  onAddPhoto,
  addingPhoto,
  price,
  message,
  action,
  secondary,
  onOpen,
  onDismiss,
}: ScanCardProps) {
  const [shown, setShown] = React.useState(false);
  const [drag, setDrag] = React.useState<number | null>(null);
  const startY = React.useRef<number | null>(null);
  const swiped = React.useRef(false);

  // Starts below the screen, then slides in.
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const dismiss = () => {
    setShown(false);
    window.setTimeout(onDismiss, 180);
  };

  const endDrag = (cancelled: boolean) => {
    const moved = drag ?? 0;
    startY.current = null;
    setDrag(null);
    if (cancelled) return;
    if (moved > SWIPE_PX) dismiss();
    else if (moved < -SWIPE_PX / 2) onOpen?.();
  };

  const photo = (
    <AddablePhoto
      src={imageUrl}
      alt={imageUrl ? "" : title}
      onAdd={onAddPhoto}
      adding={addingPhoto}
      className="size-24 shrink-0 rounded-2xl bg-white"
    />
  );
  // Adding a photo is its own button, so it can't sit inside the other one.
  const canAdd = !imageUrl && !!onAddPhoto;
  const details = (
    <>
      {!canAdd && photo}
      <span className="min-w-0 flex-1 self-center pr-8">
        <span className="line-clamp-2 text-[17px] font-bold leading-snug text-zinc-900">{title}</span>
        {subtitle && <span className="mt-0.5 block truncate text-[15px] text-zinc-500">{subtitle}</span>}
        {price ? (
          <>
            <span className="mt-1.5 flex items-center gap-2">
              <span className={cn("size-3.5 shrink-0 rounded-full", price.sure ? "bg-emerald-500" : "bg-amber-500")} />
              <span className="text-xl font-bold text-zinc-900">{price.amount}</span>
              {price.detail && <span className="truncate text-sm text-zinc-500">{price.detail}</span>}
            </span>
            {price.deal}
          </>
        ) : (
          message && <span className="mt-1.5 block text-sm leading-snug text-zinc-600">{message}</span>
        )}
      </span>
    </>
  );

  return (
    <section
      aria-label="Scanned product"
      aria-live="polite"
      aria-busy={loading}
      className={cn(
        "absolute inset-x-2 bottom-2 z-20 mx-auto max-w-[480px] touch-none select-none rounded-[36px] shadow-2xl",
        loading ? "bg-white/45 backdrop-blur-2xl" : "bg-white",
        drag === null && "transition-[transform,background-color] duration-300 ease-out motion-reduce:transition-none",
      )}
      style={{ transform: `translateY(${shown ? `${drag ?? 0}px` : "calc(100% + 1rem)"})` }}
      onPointerDown={(e) => {
        startY.current = e.clientY;
        swiped.current = false;
      }}
      onPointerMove={(e) => {
        if (startY.current === null) return;
        const moved = e.clientY - startY.current;
        if (Math.abs(moved) < 8 && drag === null) return;
        if (!swiped.current) {
          swiped.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        setDrag(Math.max(-40, moved)); // Only a little give upwards.
      }}
      onPointerUp={() => endDrag(false)}
      onPointerCancel={() => endDrag(true)}
      onClickCapture={(e) => {
        // The finger lifting after a swipe isn't a tap on a button.
        if (!swiped.current) return;
        e.preventDefault();
        e.stopPropagation();
        swiped.current = false;
      }}
    >
      <div className={cn("mx-auto h-1.5 w-10 translate-y-2.5 rounded-full", loading ? "bg-white/80" : "bg-zinc-300")} />
      <button
        type="button"
        onClick={dismiss}
        aria-label="Close and scan something else"
        className="absolute right-2 top-2 z-10 flex size-11 items-center justify-center rounded-full text-zinc-500"
      >
        <X className="size-5" />
      </button>

      {loading ? (
        <div className="flex h-36 items-center justify-center" role="status">
          <Loader2 className="size-9 animate-spin text-zinc-700" />
          <span className="sr-only">{title}</span>
        </div>
      ) : (
        <div className="p-4 pt-6">
          <div className="flex gap-4">
            {canAdd && photo}
            {onOpen ? (
              <button type="button" onClick={onOpen} aria-label={`${title}. Open details`} className="flex min-w-0 flex-1 gap-4 text-left">
                {details}
              </button>
            ) : (
              <div className="flex min-w-0 flex-1 gap-4">{details}</div>
            )}
          </div>
          {action && (
            <button
              type="button"
              onClick={action.onClick}
              disabled={action.busy}
              className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-black text-[15px] font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-60 [&_svg]:size-5"
            >
              {action.busy ? <Loader2 className="animate-spin" /> : action.icon}
              {action.label}
            </button>
          )}
          {secondary && (
            <button type="button" onClick={secondary.onClick} className="mt-1 h-11 w-full rounded-full text-[15px] font-semibold text-zinc-600">
              {secondary.label}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
