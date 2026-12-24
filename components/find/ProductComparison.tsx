"use client";

/**
 * One item, every store we have a price for, and the cheaper move.
 */

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { ArrowLeft, LocateFixed } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { ErrorBoundary } from "@/components/ui/error";
import { TagBuddy } from "@/components/landing/drawings";
import { ProductPhoto } from "./ComparisonCard";
import { BetterMove, PriceRows } from "./PriceVerdict";
import { toPriceRows, useSightings, useStoreDirectory, type StoreInfo } from "./usePrices";
import { comparePrices, STALE_AFTER_DAYS } from "@/lib/priceCompare";
import { calculateDistance } from "@/lib/geo";
import { APP_URL } from "@/lib/site";

type Position = { lat: number; lng: number };
type LocationState = "off" | "asking" | "on" | "failed";

/** Location is asked for only on a tap, and never leaves the browser. */
function useShopperPosition() {
  const [state, setState] = useState<LocationState>("off");
  const [position, setPosition] = useState<Position | null>(null);

  const ask = () => {
    if (!navigator.geolocation) {
      setState("failed");
      return;
    }
    setState("asking");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPosition({ lat: coords.latitude, lng: coords.longitude });
        setState("on");
      },
      () => setState("failed"),
      { timeout: 10_000, maximumAge: 300_000 },
    );
  };

  return { state, position, ask };
}

function distancesFrom(
  position: Position | null,
  storeIds: string[],
  directory: Map<string, StoreInfo>,
): Record<string, number> {
  const distances: Record<string, number> = {};
  if (!position) return distances;

  for (const storeId of storeIds) {
    const store = directory.get(storeId);
    if (store?.lat === undefined || store.lng === undefined) continue;
    distances[storeId] = calculateDistance(position.lat, position.lng, store.lat, store.lng);
  }
  return distances;
}

function Missing() {
  return (
    <div className="rounded-3xl border border-dashed border-black/20 px-6 py-12 text-center">
      <TagBuddy className="mx-auto size-28" />
      <h1 className="display mt-5 text-2xl">We couldn&rsquo;t find that item.</h1>
      <Link href="/find" className="btn btn-primary mt-7">
        Search prices
      </Link>
    </div>
  );
}

function Prices({ productId }: { productId: string }) {
  const product = useQuery(api.products.getProductWithPrices, {
    productId: productId as Id<"products">,
  });
  const lookup = useQuery(api.products.lookupByUpc, product?.upc ? { upc: product.upc } : "skip");
  const directory = useStoreDirectory();
  const { state, position, ask } = useShopperPosition();
  const [now] = useState(() => Date.now());
  const [nearestFirst, setNearestFirst] = useState(false);

  const comparison = useMemo(
    () =>
      product && directory
        ? comparePrices(toPriceRows(product.storePrices, directory), now)
        : undefined,
    [product, directory, now],
  );
  const storeIds = useMemo(() => comparison?.rows.map((r) => r.storeId) ?? [], [comparison]);
  const sightings = useSightings(productId, storeIds);

  if (product === null) return <Missing />;
  if (!product || !comparison || !directory) {
    return <div aria-hidden className="h-72 animate-pulse rounded-3xl bg-black/[0.05]" />;
  }

  const details = lookup?.found ? lookup.product : undefined;
  const distances = distancesFrom(position, storeIds, directory);
  const hasDistances = Object.keys(distances).length > 0;
  const rows =
    nearestFirst && hasDistances
      ? [...comparison.rows].sort(
          (a, b) => (distances[a.storeId] ?? Infinity) - (distances[b.storeId] ?? Infinity),
        )
      : comparison.rows;

  return (
    <article>
      <header className="flex items-center gap-5">
        <ProductPhoto src={details?.imageUrlSmall ?? details?.imageUrl} alt={product.name} size={112} />
        <div className="min-w-0">
          <h1 className="display text-3xl sm:text-4xl">{product.name}</h1>
          <p className="mt-2 text-zinc-600">
            {[product.brand, product.sizeText].filter(Boolean).join(" · ")}
          </p>
        </div>
      </header>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-black/20 px-6 py-10 text-center">
          <h2 className="display text-2xl">No store price yet.</h2>
          <p className="mx-auto mt-3 max-w-sm text-zinc-600">
            If you see it on a shelf, add what it costs there.
          </p>
          <Link href={APP_URL} className="btn btn-primary mt-6">
            Add a price
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-8">
            <BetterMove comparison={comparison} />
          </div>

          <div className="shelf-tag mt-4 border border-black/10 px-5 pt-7 pb-2 sm:px-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#12141a] pb-4">
              <h2 className="tag-label text-zinc-600">
                {rows.length === 1 ? "One store so far" : `${rows.length} stores`}
              </h2>
              {hasDistances ? (
                <div role="group" aria-label="Sort stores" className="flex gap-1 text-sm">
                  {[
                    ["By price", false],
                    ["Nearest", true],
                  ].map(([label, value]) => (
                    <button
                      key={String(label)}
                      type="button"
                      aria-pressed={nearestFirst === value}
                      onClick={() => setNearestFirst(value as boolean)}
                      className={`rounded-full px-3 py-1.5 font-medium ${
                        nearestFirst === value ? "bg-[#12141a] text-white" : "text-zinc-700"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={ask}
                  disabled={state === "asking"}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--oa-blue-strong)] disabled:opacity-60"
                >
                  <LocateFixed aria-hidden className="size-4" />
                  {state === "asking" ? "Finding you…" : "Show distances"}
                </button>
              )}
            </div>
            <PriceRows rows={rows} now={now} sightings={sightings} distances={distances} />
          </div>

          <p role="status" className="mt-3 text-sm text-zinc-600">
            {state === "failed" &&
              "We couldn’t get your location. Check that your browser allows it for this site."}
          </p>

          <p className="text-sm text-zinc-600">
            Verdicts compare prices seen in the last {STALE_AFTER_DAYS} days. Shelf prices can change
            after they&rsquo;re logged.
          </p>

          <Link href={APP_URL} className="btn btn-quiet mt-6">
            Seen a different price? Add it
          </Link>
        </>
      )}
    </article>
  );
}

export function ProductComparison({ productId }: { productId: string }) {
  return (
    <div className="mx-auto max-w-3xl px-5 pt-28 pb-20 sm:px-8 lg:pt-32 lg:pb-28">
      <Link href="/find" className="text-link mb-8 inline-flex items-center gap-1.5 text-sm">
        <ArrowLeft aria-hidden className="size-4" />
        Search prices
      </Link>

      {/* A malformed id makes the query throw, which lands here. */}
      <ErrorBoundary key={productId} fallback={<Missing />}>
        <Prices productId={productId} />
      </ErrorBoundary>
    </div>
  );
}
