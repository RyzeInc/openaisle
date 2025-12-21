"use client";

import { useEffect, useMemo } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useOwnerKey } from "@/lib/useOwnerKey";
import { useLocalStoreIds } from "@/lib/useLocalStoreIds";

function money(cents: number) {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}$${(abs / 100).toFixed(2)}`;
}

export default function BasketTab() {
  const ownerKey = useOwnerKey();
  const ensureSeeded = useMutation(api.stores.ensureSeeded);

  const { currentStoreId, compareStoreId, setCurrent, setCompare } = useLocalStoreIds();

  useEffect(() => {
    ensureSeeded({}).catch(() => {});
  }, [ensureSeeded]);

  const stores = useQuery(api.stores.listStores, {});
  const view = useQuery(
    api.baskets.getBasketView,
    ownerKey
      ? {
          ownerKey,
          currentStoreId: (currentStoreId as Id<"stores"> | null) ?? undefined,
          compareStoreId: (compareStoreId as Id<"stores"> | null) ?? undefined,
        }
      : "skip"
  );

  const storeOptions = useMemo(() => {
    const list = stores ?? [];
    // sort: chain_default first then alphabetically
    return [...list].sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "chain_default" ? -1 : 1;
      return `${a.chainName} ${a.name}`.localeCompare(`${b.chainName} ${b.name}`);
    });
  }, [stores]);

  const currentLabel = useMemo(() => {
    const s = storeOptions.find((x) => x._id === currentStoreId);
    return s ? `${s.chainName}` : "Select store";
  }, [storeOptions, currentStoreId]);

  const compareLabel = useMemo(() => {
    const s = storeOptions.find((x) => x._id === compareStoreId);
    return s ? `${s.chainName}` : "Compare to…";
  }, [storeOptions, compareStoreId]);

  return (
    <main className="min-h-dvh bg-zinc-50 text-zinc-950 p-4 pb-28">
      <div className="max-w-xl mx-auto">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Basket</h1>

          <div className="flex gap-2">
            <select
              value={currentStoreId ?? ""}
              onChange={(e) => setCurrent(e.target.value || null)}
              className="rounded-xl border border-black/10 bg-white px-3 py-2 text-sm"
              aria-label="Current store"
            >
              <option value="">{currentLabel}</option>
              {storeOptions.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.chainName}{s.kind === "location" ? ` — ${s.name}` : ""}
                </option>
              ))}
            </select>

            <select
              value={compareStoreId ?? ""}
              onChange={(e) => setCompare(e.target.value || null)}
              className="rounded-xl border border-black/10 bg-white px-3 py-2 text-sm"
              aria-label="Compare store"
            >
              <option value="">{compareLabel}</option>
              {storeOptions.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.chainName}{s.kind === "location" ? ` — ${s.name}` : ""}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-black/10 bg-white p-4 shadow-sm">
          {!view ? (
            <div className="text-sm text-zinc-500">Loading basket…</div>
          ) : (
            <div className="flex items-end justify-between gap-4">
              <div>
                <div className="text-xs uppercase tracking-wide text-zinc-500">Total</div>
                <div className="text-3xl font-semibold">{money(view.totals.current)}</div>
                {compareStoreId && (
                  <div className="mt-1 text-sm text-zinc-600">
                    Compare: {money(view.totals.compare)}{" "}
                    <span className={view.totals.delta <= 0 ? "text-emerald-600" : "text-rose-600"}>
                      ({view.totals.delta <= 0 ? "save " : "spend "} {money(Math.abs(view.totals.delta))})
                    </span>
                  </div>
                )}
              </div>

              <div className="text-xs text-zinc-500 text-right">
                {currentStoreId ? "Store selected" : "Pick a store to total prices"}
              </div>
            </div>
          )}
        </div>

        <div className="mt-4">
          {!view ? null : view.lines.length === 0 ? (
            <div className="rounded-2xl border border-black/10 bg-white p-6 text-sm text-zinc-600">
              Scan something to start building your basket.
            </div>
          ) : (
            <ul className="divide-y divide-black/5 rounded-2xl border border-black/10 bg-white">
              {view.lines.map((line: any) => (
                <li key={line.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{line.name}</div>
                      <div className="text-xs text-zinc-500">
                        {line.brand ? `${line.brand} • ` : ""}qty {line.quantity}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-sm font-semibold">{line.currentPrice ?? "—"}</div>
                      {compareStoreId && (
                        <div className="text-xs text-zinc-500">
                          {line.comparePrice ?? "—"}{" "}
                          {line.delta ? (
                            <span className={String(line.delta).startsWith("-") ? "text-emerald-600" : "text-rose-600"}>
                              ({line.delta})
                            </span>
                          ) : null}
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
          Note: unit-price items (like $/lb produce) will need quantity units (lb/ea) to total correctly — that’s the next step.
        </p>
      </div>
    </main>
  );
}
