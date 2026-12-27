"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { isStale, timeAgo } from "@/lib/priceCompare";
import { pickOffer, tagText } from "@/lib/basket/compareStores";
import { DealLine } from "@/components/ui/deal-line";
import { ProductImage } from "@/components/ui/product-image";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { count, money, type BasketLine, type BasketStore } from "./types";

/** One item: its best price anywhere, or what it costs at the store shown. */
export function LineRow({
  line,
  store,
  stores,
  now,
  selecting,
  selected,
  onToggle,
  onOpen,
  onQuantity,
  onRemove,
}: {
  line: BasketLine;
  store: BasketStore | null;
  stores: Map<string, BasketStore>;
  now: number;
  selecting: boolean;
  selected: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
}) {
  const offer = store ? line.offers.find((o) => o.storeId === store.id) : pickOffer(line.offers, now);
  const old = !!offer && isStale(offer.observedAt, now);
  const detail = line.productId ? [line.brand, line.sizeText].filter(Boolean).join(" · ") : line.amountLabel;

  return (
    <article className={cn("flex gap-3 bg-white px-4 py-3", selected && "bg-emerald-50")}>
      {selecting && (
        <button
          type="button"
          role="checkbox"
          aria-checked={selected}
          aria-label={`Select ${line.name}`}
          onClick={onToggle}
          className="-ml-2 flex size-11 shrink-0 items-center justify-center self-center"
        >
          <span className={cn("flex size-6 items-center justify-center rounded-full border-2", selected ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-400")}>
            {selected && <Check className="size-4" aria-hidden />}
          </span>
        </button>
      )}
      <div className="min-w-0 flex-1">
        <button type="button" onClick={selecting ? onToggle : onOpen} className="flex w-full items-start gap-3 text-left">
          {(line.imageUrl || (store && offer?.imageUrl)) && (
            <ProductImage src={line.imageUrl ?? offer?.imageUrl} alt="" size="sm" className="shrink-0 rounded-lg" />
          )}
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 block font-medium leading-tight text-zinc-900">{line.name}</span>
            {detail && <span className="mt-0.5 block text-sm text-zinc-600">{detail}</span>}
            {offer && store && !line.productId && <span className="mt-1 line-clamp-2 block text-sm text-zinc-800">{offer.productName}</span>}
            <span className={cn("mt-1 block text-xs", old || (offer && !offer.sameAmount) ? "text-amber-800" : "text-zinc-600")}>
              {!offer
                ? store
                  ? `No price at ${store.name} yet`
                  : "No prices yet"
                : store
                  ? [offer.costCents !== offer.priceCents && tagText(offer), !offer.sameAmount && "size may differ", `seen ${timeAgo(offer.observedAt, now)}`].filter(Boolean).join(" · ")
                  : [
                      `${old ? "Old price at" : "Lowest at"} ${stores.get(offer.storeId)?.name}`,
                      !offer.sameAmount && "size may differ",
                      line.offers.length > 1 && count(line.offers.length, "store"),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
            </span>
            {offer && <DealLine price={offer} className="mt-0.5 text-xs" />}
          </span>
        </button>
      </div>
      <div className="flex shrink-0 flex-col items-end justify-between gap-2">
        <span className="price-figure text-base leading-tight text-zinc-900">{offer ? money(offer.costCents * line.quantity) : <span aria-hidden>—</span>}</span>
        {!selecting && <QuantityStepper value={line.quantity} onChange={onQuantity} onRemove={onRemove} size="lg" aria-label={`How many: ${line.name}`} role="group" />}
      </div>
    </article>
  );
}
