"use client";

import { cn } from "@/lib/utils";
import type { StoreBasket } from "@/lib/basket/compareStores";
import { money, type BasketStore } from "./types";

/** All stores, or the same list as one store prices it. */
export function StoreChips({
  baskets,
  stores,
  selected,
  bestId,
  onSelect,
}: {
  baskets: StoreBasket[];
  stores: Map<string, BasketStore>;
  selected: string | null;
  bestId?: string;
  onSelect: (storeId: string | null) => void;
}) {
  const chip = (active: boolean) =>
    cn(
      "flex min-h-14 shrink-0 flex-col justify-center rounded-2xl border px-3.5 py-2 text-left transition-colors",
      active ? "border-emerald-700 bg-emerald-700 text-white" : "border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50",
    );
  return (
    <div role="group" aria-label="Show prices at" className="scrollbar-hide flex gap-2 overflow-x-auto px-4 py-3">
      <button type="button" aria-pressed={selected === null} onClick={() => onSelect(null)} className={chip(selected === null)}>
        <span className="text-sm font-semibold">All stores</span>
      </button>
      {baskets.map((basket) => {
        const active = basket.storeId === selected;
        return (
          <button key={basket.storeId} type="button" aria-pressed={active} onClick={() => onSelect(basket.storeId)} className={chip(active)}>
            <span className="max-w-40 truncate text-xs font-medium">{stores.get(basket.storeId)?.name}</span>
            <span className="flex items-baseline gap-1.5">
              <span className="price-figure text-base">{money(basket.totalCents)}</span>
              <span className={cn("text-xs", active ? "text-white/90" : "text-zinc-600")}>
                {basket.storeId === bestId ? "cheapest" : `${basket.pricedCount} of ${basket.itemCount}`}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
