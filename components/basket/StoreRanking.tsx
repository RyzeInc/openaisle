"use client";

import { ChevronRight, ScanLine } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistance } from "@/lib/geo";
import { streetLabel } from "@/lib/priceCompare";
import type { StoreComparison } from "@/lib/basket/compareStores";
import { count, money, type BasketStore } from "./types";

/** What the whole list costs at every store that has a price for some of it. */
export function StoreRanking({
  comparison: { stores: baskets, best, savingCents },
  stores,
  onSelect,
  onScan,
}: {
  comparison: StoreComparison;
  stores: Map<string, BasketStore>;
  onSelect: (storeId: string) => void;
  onScan: () => void;
}) {
  const name = (id: string) => stores.get(id)?.name ?? "that store";
  if (baskets.length === 0) return <NoPrices onScan={onScan} />;
  const itemCount = baskets[0].itemCount;

  return (
    <section aria-label="Your basket at every store" className="px-4 py-4">
      {best ? (
        <p className="rounded-2xl bg-emerald-50 p-4 text-emerald-950">
          <strong className="font-semibold">{name(best.storeId)}</strong> is cheapest for the whole list. It saves you{" "}
          <span className="price-figure">{money(savingCents)}</span> over the most expensive store with every price.
        </p>
      ) : (
        <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-950">
          {baskets.length === 1
            ? "Only one store has prices for this list so far, so there’s nothing to compare it with yet."
            : "We can’t name a cheapest store yet. That takes two stores with a recent price for everything. The most complete come first."}
        </p>
      )}

      <ol className="mt-3 space-y-2">
        {baskets.map((basket) => {
          const store = stores.get(basket.storeId);
          const missing = basket.itemCount - basket.pricedCount;
          const versus = basket.versusFirst;
          const place = [streetLabel(store?.address), store?.distance !== undefined && formatDistance(store.distance)].filter(Boolean).join(" · ");
          const notes = [
            missing > 0 && `${missing} without a price`,
            basket.oldCount > 0 && count(basket.oldCount, "old price"),
            basket.otherAmountCount > 0 && `${count(basket.otherAmountCount, "price")} for another or unknown size`,
          ].filter(Boolean);
          return (
            <li key={basket.storeId}>
              <button
                type="button"
                onClick={() => onSelect(basket.storeId)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl border p-4 text-left hover:bg-zinc-50",
                  basket === best ? "border-2 border-emerald-600" : "border-zinc-200",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-zinc-900">{store?.name}</span>
                  {place && <span className="block truncate text-xs text-zinc-600">{place}</span>}
                  <span className="mt-1 block text-sm text-zinc-700">
                    {basket.pricedCount} of {count(itemCount, "item")} priced
                  </span>
                  {notes.length > 0 && <span className="block text-xs text-amber-800">{notes.join(" · ")}</span>}
                  {versus && (
                    <span className="mt-1 block text-xs text-zinc-700">
                      {versus.deltaCents === 0
                        ? "Same as "
                        : `${money(Math.abs(versus.deltaCents))} ${versus.deltaCents > 0 ? "more" : "less"} than `}
                      {name(baskets[0].storeId)}
                      {versus.items < itemCount && ` on the ${count(versus.items, "item")} both have`}
                    </span>
                  )}
                </span>
                <span className="price-figure shrink-0 text-lg text-zinc-900">{money(basket.totalCents)}</span>
                <ChevronRight className="size-5 shrink-0 text-zinc-400" aria-hidden />
              </button>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-xs text-zinc-600">
        Totals compare the same amount at each store, like a dozen eggs or a pound of chicken, before any sale. What you pay depends on
        the package you pick.
      </p>
    </section>
  );
}

export function NoPrices({ onScan }: { onScan: () => void }) {
  return (
    <div className="mx-4 my-4 rounded-2xl bg-zinc-50 p-5">
      <h2 className="font-semibold text-zinc-900">No store prices for this list yet</h2>
      <p className="mt-1 text-sm text-zinc-700">
        Scan a receipt or a shelf tag, and those prices show up here for you and everyone else who shops there.
      </p>
      <button
        type="button"
        onClick={onScan}
        className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700"
      >
        <ScanLine className="size-4" aria-hidden />
        Add prices
      </button>
    </div>
  );
}
