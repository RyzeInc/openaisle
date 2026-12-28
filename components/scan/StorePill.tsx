"use client";

import { ChevronDown, MapPin } from "lucide-react";
import { storeName, storeStreet, type PlacedStore } from "@/lib/storeHere";

const pill = "flex h-11 min-w-0 items-center rounded-full bg-black/45 backdrop-blur-md";

function Name({ store, asking }: { store: PlacedStore; asking?: boolean }) {
  const street = storeStreet(store.address);
  return (
    <span className="min-w-0 text-left leading-tight">
      <span className="block truncate text-sm font-semibold">
        {asking ? `At ${storeName(store)}?` : storeName(store)}
      </span>
      {street && <span className="block truncate text-[11px] text-white/75">{street}</span>}
    </span>
  );
}

/**
 * The store prices go to. Asks only when the phone can't tell, and only once
 * something has been scanned: opening the camera shouldn't start with a question.
 */
export function StorePill({
  store,
  guess,
  looking,
  quiet,
  onYes,
  onChange,
}: {
  store: PlacedStore | null;
  guess: PlacedStore | null;
  looking: boolean;
  /** Nothing scanned yet. */
  quiet: boolean;
  onYes: (storeId: string) => void;
  onChange: () => void;
}) {
  if (store) {
    return (
      <button type="button" onClick={onChange} aria-label={`${storeName(store)}. Change store`} className={`${pill} gap-2 px-4`}>
        <Name store={store} />
        <ChevronDown className="size-4 shrink-0 text-white/70" />
      </button>
    );
  }
  if (quiet) {
    return (
      <button type="button" onClick={onChange} aria-label="Choose your store" className={`${pill} w-11 justify-center`}>
        <MapPin className="size-5" />
      </button>
    );
  }
  if (looking) {
    return (
      <button type="button" onClick={onChange} className={`${pill} gap-2 px-4 text-sm text-white/85`}>
        <MapPin className="size-4 shrink-0 animate-pulse" />
        <span className="truncate">Finding your store…</span>
      </button>
    );
  }
  if (guess) {
    return (
      <div role="group" aria-label={`Are you at ${storeName(guess)}?`} className={`${pill} gap-1 pl-4`}>
        <Name store={guess} asking />
        <button type="button" onClick={() => onYes(guess.id)} className="ml-2 h-11 shrink-0 rounded-full bg-white px-4 text-sm font-semibold text-black">
          Yes
        </button>
        <button type="button" onClick={onChange} aria-label="No, choose another store" className="h-11 shrink-0 px-3 pr-4 text-sm font-semibold">
          No
        </button>
      </div>
    );
  }
  return (
    <button type="button" onClick={onChange} className="flex h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-black">
      <MapPin className="size-4" />
      Choose your store
    </button>
  );
}
