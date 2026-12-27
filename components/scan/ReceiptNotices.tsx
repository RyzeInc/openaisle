"use client";

import * as React from "react";
import { AlertCircle, History } from "lucide-react";
import type { KnownStore, StoreCheck } from "@/lib/receipt/storeCheck";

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

const label = (store: KnownStore) => (store.address ? `${store.name}, ${store.address.split(",")[0]}` : store.name);

/** The receipt names another store than the one picked. Nothing saves until it's settled. */
export function WrongStoreNotice({
  check,
  selected,
  stores,
  adding,
  onUse,
  onAdd,
  onKeep,
}: {
  check: Extract<StoreCheck, { status: "differs" }>;
  selected: KnownStore;
  stores: KnownStore[];
  adding: boolean;
  onUse: (storeId: string) => void;
  onAdd: () => void;
  onKeep: () => void;
}) {
  const [best, ...rest] = check.candidates;
  const others = [...rest, ...stores.filter((s) => s.id !== selected.id && !check.candidates.includes(s))];
  // Another address of a chain we have is still a store we don't have.
  const canAdd = !check.certain;
  return (
    <Notice icon={<AlertCircle />} title={check.sameChain ? "Is this another location?" : `This receipt says ${check.receiptStore}`}>
      <p className="mt-1 text-sm text-amber-900/80">
        You picked {label(selected)}. Which store should these prices go to?
      </p>
      <div className="mt-3 space-y-2">
        {best && (
          <button type="button" className={primary} onClick={() => onUse(best.id)}>
            Use {label(best)}
          </button>
        )}
        {canAdd && (
          <button type="button" className={best ? secondary : primary} onClick={onAdd} disabled={adding}>
            {adding ? "Adding…" : best ? "Add the store on the receipt" : `Add ${check.receiptStore} and use it`}
          </button>
        )}
        <button type="button" className={secondary} onClick={onKeep}>
          Keep {label(selected)}
        </button>
        {others.length > 0 && (
          <select
            aria-label="Choose another store"
            value=""
            onChange={(e) => e.target.value && onUse(e.target.value)}
            className="h-12 w-full rounded-xl border border-black/10 bg-white px-3 text-base text-black"
          >
            <option value="">Choose another store…</option>
            {others.map((store) => (
              <option key={store.id} value={store.id}>
                {label(store)}
              </option>
            ))}
          </select>
        )}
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
