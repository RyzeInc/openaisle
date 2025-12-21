"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";

import { useOwnerKey } from "@/lib/useOwnerKey";
import { useLocalStoreIds } from "@/lib/useLocalStoreIds";

/**
 * BasketTab (compile-safe version)
 * - Does NOT require api.stores or api.baskets to exist yet.
 * - Uses existing api.items.list to show something real.
 * - Keeps "compare store" selection locally (until you expand useLocalStoreIds).
 */

function formatMoneyUSD(cents: number) {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}$${(abs / 100).toFixed(2)}`;
}

type StoreChoice = {
  id: string;
  label: string;
};

const STORE_CHOICES: StoreChoice[] = [
  { id: "publix", label: "Publix" },
  { id: "wholefoods", label: "Whole Foods" },
  { id: "walmart", label: "Walmart" },
  { id: "target", label: "Target" },
];

export default function BasketTab() {
  const ownerKey = useOwnerKey();
  const { currentStoreId, setCurrent } = useLocalStoreIds();

  // Local compare store (because your hook doesn't support it yet)
  const [compareStoreId, setCompareStoreId] = useState<string>("");

  // If you later add Convex stores/baskets modules, these will “just work”
  // without breaking builds when they don't exist.
  const ensureSeeded = useMutation((api as any).stores?.ensureSeeded);

  // Existing query in your current Convex API: api.items.list
  // We use it as a placeholder for "basket lines" until api.baskets exists.
  const items = useQuery(api.items.list, {});

  useEffect(() => {
    if (!ensureSeeded) return;
    ensureSeeded({}).catch(() => {});
  }, [ensureSeeded]);

  // Simple totals using the existing "items" list.
  // NOTE: This is not yet store-specific. It's an MVP scaffold.
  const derived = useMemo(() => {
    const list: any[] = items ?? [];

    // Your items schema uses `price` as a number (likely dollars).
    // Convert to cents defensively.
    const lines = list.map((it) => {
      const priceDollars = typeof it.price === "number" ? it.price : 0;
      const priceCents = Math.round(priceDollars * 100);
      return {
        id: String(it._id),
        name: it.name ?? it.title ?? "Item",
        brand: it.brand ?? "",
        quantity: it.quantity ?? 1,
        currentCents: priceCents,
      };
    });

    const totalCurrent = lines.reduce((sum, l) => sum + l.currentCents * (l.quantity ?? 1), 0);

    // Comparison total is a placeholder until you have per-store pricing.
    // For now show “—” unless compare store is chosen, then show the same total.
    const totalCompare = compareStoreId ? totalCurrent : 0;
    const delta = compareStoreId ? totalCompare - totalCurrent : 0;

    return { lines, totalCurrent, totalCompare, delta };
  }, [items, compareStoreId]);

  const currentLabel = useMemo(() => {
    if (!currentStoreId) return "Select store";
    const found = STORE_CHOICES.find((s) => s.id === currentStoreId);
    return found?.label ?? "Selected store";
  }, [currentStoreId]);

  const compareLabel = useMemo(() => {
    if (!compareStoreId) return "Compare to…";
    const found = STORE_CHOICES.find((s) => s.id === compareStoreId);
    return found?.label ?? "Compare store";
  }, [compareStoreId]);

  return (
    <main className="min-h-dvh bg-zinc-50 text-zinc-950 p-4 pb-28">
      <div className="max-w-xl mx-auto">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Basket</h1>
            <p className="text-xs text-zinc-500 mt-1">
              Owner: <span className="font-mono">{ownerKey || "…"}</span>
            </p>
          </div>

          <div className="flex gap-2">
            <select
              value={currentStoreId ?? ""}
              onChange={(e) => setCurrent(e.target.value || null)}
              className="rounded-xl border border-black/10 bg-white px-3 py-2 text-sm"
              aria-label="Current store"
            >
              <option value="">{currentLabel}</option>
              {STORE_CHOICES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>

            <select
              value={compareStoreId}
              onChange={(e) => setCompareStoreId(e.target.value)}
              className="rounded-xl border border-black/10 bg-white px-3 py-2 text-sm"
              aria-label="Compare store"
            >
              <option value="">{compareLabel}</option>
              {STORE_CHOICES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-black/10 bg-white p-4 shadow-sm">
          {!items ? (
            <div className="text-sm text-zinc-500">Loading basket…</div>
          ) : (
            <div className="flex items-end justify-between gap-4">
              <div>
                <div className="text-xs uppercase tracking-wide text-zinc-500">Total</div>
                <div className="text-3xl font-semibold">{formatMoneyUSD(derived.totalCurrent)}</div>

                {compareStoreId ? (
                  <div className="mt-1 text-sm text-zinc-600">
                    Compare: {formatMoneyUSD(derived.totalCompare)}{" "}
                    <span className={derived.delta <= 0 ? "text-emerald-600" : "text-rose-600"}>
                      ({derived.delta <= 0 ? "save " : "spend "}
                      {formatMoneyUSD(Math.abs(derived.delta))})
                    </span>
                  </div>
                ) : (
                  <div className="mt-1 text-sm text-zinc-500">Choose a compare store to preview the layout.</div>
                )}
              </div>

              <div className="text-xs text-zinc-500 text-right">
                {currentStoreId ? "Store selected" : "Pick a store to tag price observations later"}
              </div>
            </div>
          )}
        </div>

        <div className="mt-4">
          {!items ? null : derived.lines.length === 0 ? (
            <div className="rounded-2xl border border-black/10 bg-white p-6 text-sm text-zinc-600">
              Scan something to start building your basket.
            </div>
          ) : (
            <ul className="divide-y divide-black/5 rounded-2xl border border-black/10 bg-white">
              {derived.lines.map((line) => (
                <li key={line.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{line.name}</div>
                      <div className="text-xs text-zinc-500">
                        {line.brand ? `${line.brand} • ` : ""}qty {line.quantity}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-sm font-semibold">{formatMoneyUSD(line.currentCents)}</div>
                      {compareStoreId && (
                        <div className="text-xs text-zinc-500">
                          — <span className="text-zinc-400">(store pricing not wired yet)</span>
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="mt-4 text-xs text-zinc-500">
          Next step: replace this placeholder basket view with a Convex-backed per-store basket view (prices by store +
          unit-price handling for produce).
        </p>
      </div>
    </main>
  );
}
