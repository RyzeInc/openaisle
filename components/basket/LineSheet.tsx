"use client";

import { useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { isStale, timeAgo } from "@/lib/priceCompare";
import { tagText } from "@/lib/basket/compareStores";
import { AddablePhoto } from "@/components/ui/product-image";
import { DealLine } from "@/components/ui/deal-line";
import { useAddProductPhoto } from "@/lib/useAddProductPhoto";
import { Overlay, SHEET } from "./Overlay";
import { money, type BasketLine, type BasketStore } from "./types";

/** One item at every store, and which product was counted there. */
export function LineSheet({
  line,
  stores,
  now,
  onClose,
  onChoose,
  onProduct,
  onScan,
  onRemove,
}: {
  line: BasketLine;
  stores: Map<string, BasketStore>;
  now: number;
  onClose: () => void;
  onChoose: (productId: string | undefined) => void;
  onProduct: (productId: string) => void;
  onScan: () => void;
  onRemove: () => void;
}) {
  const { addPhoto, adding } = useAddProductPhoto();
  const [added, setAdded] = useState<string>();

  const doubt = (o: BasketLine["offers"][number]) => (isStale(o.observedAt, now) ? 2 : 0) + (o.sameAmount ? 0 : 1);
  const offers = [...line.offers].sort((a, b) => doubt(a) - doubt(b) || a.costCents - b.costCents);
  const action = "flex min-h-12 w-full items-center justify-between rounded-xl bg-zinc-100 px-4 py-2 text-left font-medium text-zinc-900 hover:bg-zinc-200";

  return (
    <Overlay label={line.name} onClose={onClose} className={`${SHEET} px-5 pb-[calc(20px+env(safe-area-inset-bottom))]`}>
        <div className="sticky top-0 z-10 -mx-5 flex items-start gap-3 bg-white px-5 pb-3 pt-5">
          {line.productId && (
            <AddablePhoto
              src={line.imageUrl ?? added}
              alt={line.name}
              size="md"
              className="shrink-0 rounded-xl"
              adding={adding}
              onAdd={line.upc ? (file) => void addPhoto({ name: line.name, brand: line.brand, sizeText: line.sizeText, upc: line.upc! }, file).then(setAdded) : undefined}
            />
          )}
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold leading-tight">{line.name}</h2>
            <p className="mt-0.5 text-sm text-zinc-600">
              {line.productId ? [line.brand, line.sizeText].filter(Boolean).join(" · ") : ["Any brand", line.amountLabel].filter(Boolean).join(" · ")}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100">
            <X className="size-5" />
          </button>
        </div>

        {offers.length === 0 ? (
          <p className="rounded-xl bg-zinc-50 p-4 text-sm text-zinc-700">Nobody has added a price for this yet.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {offers.map((offer) => (
              <li key={offer.storeId} className="flex items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-zinc-900">{stores.get(offer.storeId)?.name}</p>
                  {!line.productId && (
                    <p className="text-sm text-zinc-700">
                      {[offer.brand, offer.productName].filter((part, i) => part && !(i === 0 && offer.productName.toLowerCase().includes(part.toLowerCase()))).join(" ")}
                    </p>
                  )}
                  <p className={cn("text-xs", doubt(offer) ? "text-amber-800" : "text-zinc-600")}>
                    {[tagText(offer), !offer.sameAmount && "size may differ", `seen ${timeAgo(offer.observedAt, now)}`].filter(Boolean).join(" · ")}
                  </p>
                  <DealLine price={offer} className="text-xs" />
                  {!line.productId && (
                    <button type="button" onClick={() => onChoose(offer.productId)} className="-ml-2 min-h-11 px-2 text-sm font-medium text-emerald-700 hover:underline">
                      Only this product
                    </button>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <p className="price-figure text-lg">{money(offer.costCents)}</p>
                  {line.amountLabel && <p className="text-xs text-zinc-600">{line.amountLabel}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 space-y-2">
          {line.anyBrand && (
            <button type="button" onClick={() => onChoose(undefined)} className={action}>
              <span>
                Any brand is fine
                <span className="block text-sm font-normal text-zinc-600">Compare “{line.anyBrand}” instead of this product</span>
              </span>
            </button>
          )}
          {line.productId && (
            <button type="button" onClick={() => onProduct(line.productId!)} className={action}>
              Product details <ChevronRight className="size-5 text-zinc-500" aria-hidden />
            </button>
          )}
          <button type="button" onClick={onScan} className={action}>
            Add a price <ChevronRight className="size-5 text-zinc-500" aria-hidden />
          </button>
          <button type="button" onClick={onRemove} className="min-h-12 w-full rounded-xl text-sm font-medium text-red-700 hover:bg-red-50">
            Remove from basket
          </button>
        </div>
    </Overlay>
  );
}
