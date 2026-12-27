"use client";

import * as React from "react";
import { History, MapPin } from "lucide-react";
import type { KnownStore, ReceiptStore } from "@/lib/receipt/storeCheck";
import { storeName, storeStreet } from "@/lib/storeHere";

const primary = "h-12 w-full rounded-xl bg-[#6c47ff] px-4 text-sm font-semibold text-white disabled:opacity-60";
const secondary = "h-12 w-full rounded-xl bg-black/5 px-4 text-sm font-semibold text-black/70 disabled:opacity-60";

function Notice({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section role="alert" className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-4">
      <h3 className="flex items-start gap-2 font-semibold text-amber-900 [&_svg]:mt-0.5 [&_svg]:size-5 [&_svg]:shrink-0">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

const label = (store: KnownStore) => {
  const street = storeStreet(store.address);
  return street ? `${storeName(store)}, ${street}` : storeName(store);
};

/** The phone's own list opens right where this is tapped. */
function StoreList({
  found,
  current,
  stores,
  onUse,
  onAdd,
  children,
}: {
  found: ReceiptStore;
  current?: KnownStore | null;
  stores: KnownStore[];
  onUse: (storeId: string) => void;
  onAdd?: () => void;
  children: React.ReactNode;
}) {
  const others = stores.filter((s) => !found.candidates.includes(s)).sort((a, b) => label(a).localeCompare(label(b)));
  const options = (list: KnownStore[]) =>
    list.map((s) => (
      <option key={s.id} value={s.id} disabled={s.id === current?.id}>
        {label(s)}
      </option>
    ));
  return (
    <span className="relative block has-[:focus-visible]:outline-2">
      {children}
      <select
        aria-label={current ? "Change store" : "Choose a store"}
        value=""
        onChange={(e) => (e.target.value === "add" ? onAdd?.() : e.target.value && onUse(e.target.value))}
        className="absolute inset-0 size-full cursor-pointer text-base opacity-0"
      >
        <option value="">Choose a store…</option>
        {onAdd && <option value="add">Add the {found.printed} on the receipt</option>}
        {found.candidates.length > 0 && <optgroup label={found.printed ?? "Likely"}>{options(found.candidates)}</optgroup>}
        {others.length > 0 && <optgroup label="Other stores">{options(others)}</optgroup>}
      </select>
    </span>
  );
}

/**
 * Which store the receipt's prices go to. One quiet line when the receipt says
 * so itself. Otherwise it asks, and nothing saves until it's answered.
 */
export function ReceiptStoreNotice({
  found,
  store,
  settled,
  stores,
  adding,
  onUse,
  onAdd,
}: {
  found: ReceiptStore;
  store: KnownStore | null;
  settled: boolean;
  stores: KnownStore[];
  adding: boolean;
  onUse: (storeId: string) => void;
  onAdd: () => void;
}) {
  // Another address of a chain we have is still a store we don't have.
  const canAdd = !!found.printed && !found.certain;
  const list = { found, stores, onUse, onAdd: canAdd ? onAdd : undefined };

  if (settled && store) {
    return (
      <div className="mt-3 flex min-h-11 items-center gap-2 text-sm text-black">
        <MapPin className="size-4 shrink-0 text-black/50" />
        <span className="min-w-0 flex-1 truncate">{label(store)}</span>
        <StoreList {...list} current={store}>
          <span className="flex h-11 items-center px-2 font-semibold text-[#5a37e0]">Change</span>
        </StoreList>
      </div>
    );
  }
  return (
    <Notice icon={<MapPin />} title={store ? `Is this from ${label(store)}?` : "Which store is this from?"}>
      <div className="mt-3 space-y-2">
        {store ? (
          <button type="button" className={primary} onClick={() => onUse(store.id)}>
            Yes
          </button>
        ) : (
          canAdd && (
            <button type="button" className={primary} onClick={onAdd} disabled={adding}>
              {adding ? "Adding…" : `Add ${found.printed}`}
            </button>
          )
        )}
        <StoreList {...list}>
          <span className={`${secondary} flex items-center justify-center`}>{store ? "Another store" : "Choose from the list"}</span>
        </StoreList>
      </div>
    </Notice>
  );
}

export interface EarlierReceipt {
  batchId?: string;
  own: boolean;
  savedAt: number;
  savedCount?: number;
}

export function SameReceiptNotice({ earlier, onLeave, onSaveAgain }: { earlier: EarlierReceipt; onLeave: () => void; onSaveAgain: () => void }) {
  const day = new Date(earlier.savedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const prices = earlier.savedCount ? ` with ${earlier.savedCount} ${earlier.savedCount === 1 ? "price" : "prices"}` : "";
  return (
    <Notice icon={<History />} title={earlier.own ? "You already saved this receipt" : "This receipt is already saved"}>
      <p className="mt-1 text-sm text-amber-900/80">
        It was saved on {day}
        {prices}.{" "}
        {earlier.own ? "Saving it again replaces what you saved then, so nothing counts twice." : "Someone else scanned it. Saving it again would count every price twice."}
      </p>
      <div className="mt-3 space-y-2">
        <button type="button" className={primary} onClick={onLeave}>
          Leave it as it is
        </button>
        <button type="button" className={secondary} onClick={onSaveAgain}>
          {earlier.own ? "Go through it again" : "It's a different receipt"}
        </button>
      </div>
    </Notice>
  );
}
