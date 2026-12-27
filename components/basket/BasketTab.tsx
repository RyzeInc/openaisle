"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { Trash2, X } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { compareStores } from "@/lib/basket/compareStores";
import { calculateDistance } from "@/lib/geo";
import { streetLabel } from "@/lib/priceCompare";
import { useOwnerKey } from "@/lib/useOwnerKey";
import { useUserLocation } from "@/lib/useUserLocation";
import { cn } from "@/lib/utils";
import { CheckoutSummary } from "@/components/checkout/CheckoutSummary";
import { BarcodeRule } from "@/components/landing/illustrations";
import { useTabs } from "@/components/tabs/TabShell";
import { ErrorBoundary } from "@/components/ui/error";
import { EmptyBasketIllustration } from "@/components/ui/illustrations";
import { SkeletonBasketRow } from "@/components/ui/skeleton";
import { SwipeableRow } from "@/components/ui/swipeable-row";
import { useToast } from "@/components/ui/toast";
import { AddToList } from "./AddToList";
import { InfoButton, InfoMenu } from "./InfoMenu";
import { LineRow } from "./LineRow";
import { LineSheet } from "./LineSheet";
import { Overlay, SHEET } from "./Overlay";
import { StoreChips } from "./StoreChips";
import { NoPrices, StoreRanking } from "./StoreRanking";
import { count, money, type BasketStore } from "./types";

type ItemId = Id<"basketItems">;

/**
 * A shopping list that belongs to no store. Items can be plain words ("eggs")
 * or one exact product, and the same list is priced at every store. Picking a
 * store here only changes what's shown: it isn't saved, and the store you scan
 * at never changes it.
 */
function BasketContent() {
  const { ownerKey, ready } = useOwnerKey();
  const { addToast } = useToast();
  const { setActiveTab } = useTabs();
  const router = useRouter();
  const here = useUserLocation();
  const [now] = useState(() => Date.now());

  const [view, setView] = useState<"list" | "stores">("list");
  const [storeId, setStoreId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [showInfo, setShowInfo] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const addList = useMutation(api.baskets.addList);
  const chooseProduct = useMutation(api.baskets.chooseProduct);
  const updateQuantity = useMutation(api.baskets.updateQuantity);
  const removeItem = useMutation(api.baskets.removeItem);
  const clearBasket = useMutation(api.baskets.clearBasket);

  // Wait for `ready`, not `ownerKey`, which stays undefined when signed in.
  const data = useQuery(api.baskets.getBasketComparison, ready ? { ownerKey } : "skip");
  const lines = useMemo(() => data?.lines ?? [], [data]);

  const stores = useMemo(() => {
    const all = data?.stores ?? [];
    return new Map<string, BasketStore>(
      all.map((store) => {
        // Two branches of one chain can share a name, so add the street.
        const street = all.some((s) => s.id !== store.id && s.name === store.name) ? streetLabel(store.address) : undefined;
        const distance = here && store.lat != null && store.lng != null ? calculateDistance(here.lat, here.lng, store.lat, store.lng) : undefined;
        return [store.id, { ...store, name: street ? `${store.name}, ${street}` : store.name, distance }];
      }),
    );
  }, [data, here]);

  const comparison = useMemo(() => compareStores(lines, now), [lines, now]);
  // A store that no longer prices anything on the list has nothing to show.
  const store = (storeId && stores.get(storeId)) || null;
  const basket = store && comparison.stores.find((s) => s.storeId === store.id);
  const openLine = lines.find((line) => line.id === openId);

  /** Runs a change, and says so when it didn't work. */
  const attempt = useCallback(
    async (change: () => Promise<unknown>, failed: string) => {
      try {
        await change();
        return true;
      } catch (error) {
        console.error(`[Basket] ${failed}:`, error);
        addToast({ type: "error", title: failed, message: "Please try again" });
        return false;
      }
    },
    [addToast],
  );

  const add = (text: string) =>
    attempt(async () => {
      const { added, names, full } = await addList({ ownerKey, text });
      if (full) addToast({ type: "error", title: "Your basket is full", message: `Added ${count(added, "item")}. Remove some to add more.` });
      else if (added > 0) addToast({ type: "success", title: added === 1 ? `${names[0]} added` : `${added} items added` });
    }, "Couldn't add that");

  const remove = (id: string) => {
    setOpenId(null);
    return attempt(() => removeItem({ itemId: id as ItemId, ownerKey }), "Couldn't remove it");
  };
  const removeSelected = async () => {
    const ids = [...selected];
    if (await attempt(() => Promise.all(ids.map((id) => removeItem({ itemId: id as ItemId, ownerKey }))), "Couldn't remove them all")) stopSelecting();
  };
  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };
  const toggle = (id: string) =>
    setSelected((before) => {
      const next = new Set(before);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const showStore = (id: string | null) => {
    setStoreId(id);
    setView("list");
  };
  const scan = () => {
    setOpenId(null);
    setActiveTab("scan");
  };

  const reviewItems = store
    ? lines.map((line) => {
        const offer = line.offers.find((o) => o.storeId === store.id);
        const name = offer && !line.productId ? `${line.name}: ${offer.productName}` : line.name;
        return { id: line.id, name, quantity: line.quantity, priceCents: offer?.costCents };
      })
    : [];

  const copyList = () =>
    attempt(async () => {
      const text = [
        `Shopping list: ${store?.name}`,
        ...reviewItems.map((item) => `${item.quantity} × ${item.name}${item.priceCents === undefined ? "" : `, ${money(item.priceCents * item.quantity)}`}`),
        `About ${money(basket?.totalCents ?? 0)}`,
      ].join("\n");
      await navigator.clipboard.writeText(text);
      addToast({ type: "success", title: "List copied" });
    }, "Couldn't copy the list");

  const loading = data === undefined;
  const empty = !loading && lines.length === 0;
  const missing = basket ? basket.itemCount - basket.pricedCount : 0;

  return (
    <main className="min-h-dvh bg-white pb-28 text-zinc-950">
      <div className="mx-auto max-w-xl">
        <header className="sticky top-0 z-40 border-b border-zinc-100 bg-white px-4 pb-3 pt-4">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-3xl font-bold tracking-tight">Basket</h1>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setView("list");
                  if (selecting) stopSelecting();
                  else setSelecting(true);
                }}
                disabled={lines.length === 0}
                className="h-11 px-2 font-medium text-emerald-700 disabled:opacity-40"
              >
                {selecting ? "Done" : "Select"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                disabled={lines.length === 0}
                aria-label="Clear basket"
                className="flex size-11 items-center justify-center rounded-full text-emerald-700 hover:bg-emerald-50 disabled:opacity-40"
              >
                <Trash2 className="size-6" strokeWidth={1.5} />
              </button>
              <div className="relative">
                <InfoButton onClick={() => setShowInfo(true)} />
                <InfoMenu isOpen={showInfo} onClose={() => setShowInfo(false)} onAnalytics={() => router.push("/market")} onHowTo={() => router.push("/about")} />
              </div>
            </div>
          </div>

          {lines.length > 0 && !selecting && (
            <div role="group" aria-label="View" className="mt-3 grid grid-cols-2 gap-1 rounded-2xl bg-zinc-100 p-1">
              {(["list", "stores"] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={view === id}
                  onClick={() => setView(id)}
                  className={cn("h-11 rounded-xl text-sm font-semibold", view === id ? "bg-white text-zinc-950 shadow-sm" : "text-zinc-600")}
                >
                  {id === "list" ? "My list" : "Compare stores"}
                </button>
              ))}
            </div>
          )}
          {selecting && (
            <div className="mt-3 flex items-center justify-between">
              <span className="text-sm text-zinc-700">{selected.size} selected</span>
              <button type="button" onClick={() => void removeSelected()} disabled={selected.size === 0} className="h-11 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white disabled:opacity-40">
                Remove
              </button>
            </div>
          )}
        </header>

        {loading && (
          <div className="divide-y divide-zinc-100">
            {Array.from({ length: 5 }, (_, i) => (
              <SkeletonBasketRow key={i} />
            ))}
          </div>
        )}

        {!loading && view === "stores" && !empty && <StoreRanking comparison={comparison} stores={stores} onSelect={showStore} onScan={scan} />}

        {!loading && (view === "list" || empty) && (
          <>
            {!selecting && <AddToList onAdd={add} have={lines.map((line) => line.name)} />}

            {empty && (
              <div className="px-6 py-10 text-center">
                <div className="mb-4 flex justify-center">
                  <EmptyBasketIllustration />
                </div>
                <h2 className="text-lg font-semibold">What do you need?</h2>
                <p className="mt-1 text-sm text-zinc-600">
                  Type it, or paste a whole list. You don’t have to pick a brand or a store: we’ll show what it costs at each one.
                </p>
              </div>
            )}

            {!selecting && comparison.stores.length > 0 && (
              <StoreChips baskets={comparison.stores} stores={stores} selected={store?.id ?? null} bestId={comparison.best?.storeId} onSelect={setStoreId} />
            )}

            <div className="divide-y divide-zinc-100">
              {lines.map((line) => (
                <SwipeableRow key={line.id} onDelete={() => void remove(line.id)} deleteLabel={line.name}>
                  <LineRow
                    line={line}
                    store={store}
                    stores={stores}
                    now={now}
                    selecting={selecting}
                    selected={selected.has(line.id)}
                    onToggle={() => toggle(line.id)}
                    onOpen={() => setOpenId(line.id)}
                    onQuantity={(quantity) => void attempt(() => updateQuantity({ itemId: line.id, quantity, ownerKey }), "Couldn't change how many")}
                    onRemove={() => void remove(line.id)}
                  />
                </SwipeableRow>
              ))}
            </div>

            {!empty && comparison.stores.length === 0 && <NoPrices onScan={scan} />}

            {store && basket && (
              <div className="space-y-3 border-t border-zinc-100 px-4 py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-semibold">Estimate at {store.name}</h2>
                    <p className={cn("text-sm", missing > 0 ? "text-amber-800" : "text-zinc-600")}>
                      {missing > 0 ? `Without ${count(missing, "item")} nobody has priced there` : `All ${count(basket.itemCount, "item")}`}
                    </p>
                  </div>
                  <p className="price-figure shrink-0 text-3xl">{money(basket.totalCents)}</p>
                </div>
                <button type="button" onClick={() => setShowReview(true)} className="h-12 w-full rounded-full bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700">
                  Review shopping list
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {openLine && (
        <LineSheet
          key={openLine.id}
          line={openLine}
          stores={stores}
          now={now}
          onClose={() => setOpenId(null)}
          onChoose={(productId) =>
            void attempt(() => chooseProduct({ itemId: openLine.id, productId: productId as Id<"products"> | undefined, ownerKey }), "Couldn't change it")
          }
          onProduct={(productId) => router.push(`/product/${productId}`)}
          onScan={scan}
          onRemove={() => void remove(openLine.id)}
        />
      )}

      {showReview && store && basket && (
        <Overlay label="Review shopping list" onClose={() => setShowReview(false)} className={`${SHEET} pb-[calc(24px+env(safe-area-inset-bottom))]`}>
          <div aria-hidden className="sticky top-0 z-20 h-1.5 bg-[var(--oa-amber)]" />
          <div className="sticky top-1.5 z-10 flex items-center justify-between border-b border-zinc-100 bg-white px-4 py-3">
            <h2 className="text-lg font-semibold">Shopping list</h2>
            <button type="button" onClick={() => setShowReview(false)} aria-label="Close" className="-mr-2 flex size-11 items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100">
              <X className="size-5" />
            </button>
          </div>
          <div className="p-4">
            <CheckoutSummary
              items={reviewItems}
              store={{ id: store.id, name: store.name, address: store.address ?? "", distance: store.distance }}
              subtotalCents={basket.totalCents}
              estimatedTotalCents={basket.totalCents}
              onChangeStore={() => {
                setShowReview(false);
                setView("stores");
              }}
              onCopyList={() => void copyList()}
            />
            <BarcodeRule className="mt-6 h-5 w-full text-zinc-300" />
          </div>
        </Overlay>
      )}

      {confirmClear && (
        <Overlay
          label="Clear your basket?"
          role="alertdialog"
          onClose={() => setConfirmClear(false)}
          className="left-1/2 top-1/2 w-[min(22rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl p-5 shadow-xl"
        >
          <h2 className="font-semibold">Clear your basket?</h2>
          <p className="mt-1.5 text-sm text-zinc-600">This removes {count(lines.length, "item")}. It can’t be undone.</p>
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={() => setConfirmClear(false)} className="h-11 flex-1 rounded-xl border border-zinc-200 text-sm font-medium hover:bg-zinc-50">
              Keep it
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmClear(false);
                stopSelecting();
                void attempt(() => clearBasket({ ownerKey }), "Couldn't clear your basket");
              }}
              className="h-11 flex-1 rounded-xl bg-red-600 text-sm font-semibold text-white hover:bg-red-700"
            >
              Clear basket
            </button>
          </div>
        </Overlay>
      )}
    </main>
  );
}

export default function BasketTab() {
  return (
    <ErrorBoundary>
      <BasketContent />
    </ErrorBoundary>
  );
}
