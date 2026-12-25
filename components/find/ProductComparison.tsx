"use client";

/**
 * One item, every store we have a price for, and the cheaper move.
 */

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { ErrorBoundary } from "@/components/ui/error";
import { Art, Grapes } from "@/components/site/art";
import { NavLinks, Wordmark } from "@/components/site/SiteShell";
import { SearchBox } from "@/components/site/ui";
import {
  basisSuffix,
  comparePrices,
  formatPrice,
  STALE_AFTER_DAYS,
  timeAgo,
  type Comparison,
  type JudgedPrice,
} from "@/lib/priceCompare";
import { calculateDistance, formatDistance } from "@/lib/geo";
import { APP_URL } from "@/lib/site";
import { PriceVerdict } from "./PriceVerdict";
import { ProductPhoto } from "./ProductPhoto";
import { useCatalog } from "./useCatalog";
import { toPriceRows, useSightings, useStoreDirectory, type StoreInfo } from "./usePrices";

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

/* ── Other items, down the side ─────────────────────────────────────────── */

function OtherItems({ productId }: { productId: string }) {
  const { items } = useCatalog("");
  const priced = (items ?? []).filter((item) => item.comparison?.rows.length).slice(0, 8);
  if (!priced.length) return null;

  return (
    <>
      <h2 className="mx-3 mt-11 mb-2.5 font-head text-lg font-medium">Recently added</h2>
      <ul>
        {priced.map((item) => (
          <li key={item.id}>
            <Link
              href={`/find/${item.id}`}
              aria-current={item.id === productId ? "page" : undefined}
              className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-white/60 aria-[current=page]:bg-white aria-[current=page]:font-semibold"
            >
              <ProductPhoto src={item.imageUrl} alt="" className="size-10" />
              <span className="line-clamp-2 min-w-0 flex-1 text-[17px] leading-tight">{item.name}</span>
              <span className="font-head text-[19px] font-medium">
                {formatPrice(item.comparison!.rows[0].priceCents)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

/* ── The item ───────────────────────────────────────────────────────────── */

function Missing() {
  return (
    <div className="flex flex-col items-center py-16 text-center">
      <Art box="-4 0 208 257" className="h-[180px]">
        <Grapes mood="shocked" />
      </Art>
      <h1 className="site-head mt-6 text-[40px]">We couldn’t find that item</h1>
      <Link href="/find" className="site-btn mt-6 bg-oa-plum text-white">
        See every price
      </Link>
    </div>
  );
}

function headlinePrice({ best, worst, rows }: Comparison) {
  const top = rows[0];
  return best && worst
    ? `${formatPrice(best.priceCents)} to ${formatPrice(worst.priceCents)}${basisSuffix(best.basis)}`
    : `${formatPrice(top.priceCents)}${basisSuffix(top.basis)}`;
}

function StoreTable({
  rows,
  now,
  sightings,
  distances,
}: {
  rows: JudgedPrice[];
  now: number;
  /** storeId → how many times this item has been logged there. */
  sightings: Record<string, number>;
  /** storeId → miles from the shopper, when they've shared a location. */
  distances: Record<string, number>;
}) {
  return (
    <table className="w-full border-collapse">
      <thead className="sr-only text-base text-oa-soft min-[1001px]:not-sr-only">
        <tr className="text-left [&>th]:pb-2 [&>th]:font-medium">
          <th scope="col">Store</th>
          <th scope="col" className="hidden min-[1001px]:table-cell">Last seen</th>
          <th scope="col" className="hidden min-[1001px]:table-cell">Reported</th>
          <th scope="col" className="!text-right">Price</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const count = sightings[row.storeId];
          const times = count ? (count === 1 ? "once" : `${count} times`) : "";
          const miles = distances[row.storeId];
          const seen = timeAgo(row.observedAt, now);
          const where = [row.street, miles !== undefined && `${formatDistance(miles)} away`]
            .filter(Boolean)
            .join(", ");

          return (
            <tr key={row.storeId} className="border-t border-oa-rule">
              <th scope="row" className="py-3.5 pr-4 text-left text-[19px] font-semibold">
                {row.storeName}
                {where && <span className="block text-base font-normal text-oa-soft">{where}</span>}
                <span className="block text-base font-normal text-oa-soft min-[1001px]:hidden">
                  Seen {seen}
                  {times && `, reported ${times}`}
                </span>
                {row.note && (
                  <span className="block text-base font-normal text-oa-soft">On the tag: {row.note}</span>
                )}
              </th>
              <td className="hidden py-3.5 pr-4 text-oa-soft min-[1001px]:table-cell">{seen}</td>
              <td className="hidden py-3.5 pr-4 text-oa-soft min-[1001px]:table-cell">{times}</td>
              <td className="py-3.5">
                <span className="flex flex-col items-end gap-1.5 min-[1001px]:flex-row min-[1001px]:items-center min-[1001px]:justify-end min-[1001px]:gap-4">
                  <span className="font-head text-[27px] leading-tight font-medium tabular-nums">
                    {formatPrice(row.priceCents)}
                    <span className="text-base">{basisSuffix(row.basis)}</span>
                  </span>
                  <PriceVerdict price={row} />
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** What it would take for the top price to be believed. */
function TrustNote({ row, count }: { row: JudgedPrice; count?: number }) {
  const [lead, rest] = row.isStale
    ? [
        "This one needs a fresh look.",
        `Nobody has checked it in over ${STALE_AFTER_DAYS} days. If you’re in the store, scan the tag.`,
      ]
    : count && count > 1
      ? [`Reported ${count} times at ${row.storeName}.`, "Every new look keeps it honest."]
      : ["One person has seen this so far.", "A second look makes it easier to trust."];

  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[18px] bg-oa-mist px-5 py-4">
      <p className="min-w-[200px] flex-1 leading-[1.4]">
        <strong className="font-semibold">{lead}</strong> {rest}
      </p>
      <Link href={APP_URL} className="site-link">
        See a different price? Add it
      </Link>
    </div>
  );
}

/** Always offer the better move: same item, where it costs less. */
function BetterMove({
  comparison: { best, worst, savingCents },
  photo,
}: {
  comparison: Comparison;
  photo?: string;
}) {
  if (!best || !worst) return null;
  const place = (row: JudgedPrice) => (row.street ? `${row.storeName} on ${row.street}` : row.storeName);

  return (
    <section className="mt-10 grid grid-cols-1 items-center gap-9 rounded-[26px] bg-oa-sky p-7 text-oa-sea min-[1001px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] min-[1001px]:p-10">
      <div>
        <h2 className="site-head text-[clamp(32px,3.6vw,46px)]">
          Same item. {formatPrice(savingCents)} less.
        </h2>
        <p className="mt-3 text-[19px]">
          It costs less at {place(best)} than at {place(worst)}.
        </p>
      </div>
      <div className="grid grid-cols-[1fr_60px_1fr] items-center text-center">
        {[worst, null, best].map((row) =>
          row ? (
            <div key={row.storeId}>
              <ProductPhoto src={photo} alt="" className="mx-auto h-[100px] w-[90px]" />
              <p className="mt-2.5 mb-1 font-head text-[36px] leading-none font-semibold">
                {formatPrice(row.priceCents)}
              </p>
              <p className="mb-2 font-medium">{row.storeName}</p>
              <PriceVerdict price={row} />
            </div>
          ) : (
            <svg key="arrow" aria-hidden viewBox="0 0 80 40">
              <path
                d="M4 20 H72 M58 6 L74 20 L58 34"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ),
        )}
      </div>
    </section>
  );
}

function Item({ productId }: { productId: string }) {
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
    return <div aria-hidden className="mt-9 h-80 animate-pulse rounded-3xl bg-oa-mist" />;
  }

  const details = lookup?.found ? lookup.product : undefined;
  const photo = details?.imageUrl ?? details?.imageUrlSmall ?? undefined;
  const distances = distancesFrom(position, storeIds, directory);
  const hasDistances = Object.keys(distances).length > 0;
  const top = comparison.rows[0];
  const rows =
    nearestFirst && hasDistances
      ? [...comparison.rows].sort(
          (a, b) => (distances[a.storeId] ?? Infinity) - (distances[b.storeId] ?? Infinity),
        )
      : comparison.rows;

  return (
    <article>
      <header className="my-8 flex flex-col gap-6 min-[501px]:flex-row min-[501px]:items-center min-[501px]:gap-[34px]">
        <div className="flex h-[220px] w-[200px] shrink-0 items-center justify-center rounded-[52%_48%_46%_54%/55%_46%_54%_45%] bg-oa-blush">
          <ProductPhoto src={photo} alt="" className="h-[150px] w-[130px]" />
        </div>
        <div className="min-w-0">
          <h1 className="font-head text-2xl leading-tight font-medium">{product.name}</h1>
          <p className="text-oa-soft">{[product.brand, product.sizeText].filter(Boolean).join(", ")}</p>
          <p className="site-head mt-2 text-[clamp(44px,5.4vw,70px)]">
            {top ? headlinePrice(comparison) : "No price yet"}
          </p>
          <p className="mt-2 text-[19px] text-oa-soft">
            {!top
              ? "If you see it on a shelf, add what it costs there."
              : comparison.best
                ? `At ${comparison.rankedCount} stores. It updates whenever someone checks a shelf.`
                : `${top.storeName}, seen ${timeAgo(top.observedAt, now)}`}
          </p>
          {!top && (
            <Link href={APP_URL} className="site-btn mt-5 bg-oa-plum text-white">
              Add a price
            </Link>
          )}
        </div>
      </header>

      {top && (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-head text-[22px] font-medium">
              {rows.length === 1 ? "One store so far" : `${rows.length} stores`}
            </h2>
            {hasDistances ? (
              <div role="group" aria-label="Sort stores" className="flex gap-1 rounded-[11px] bg-oa-lilac p-1">
                {(
                  [
                    ["By price", false],
                    ["Nearest", true],
                  ] as const
                ).map(([label, value]) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={nearestFirst === value}
                    onClick={() => setNearestFirst(value)}
                    className="min-h-11 rounded-lg px-4 text-base font-medium aria-pressed:bg-oa-plum aria-pressed:text-white"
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
                className="site-link disabled:opacity-60"
              >
                {state === "asking" ? "Finding you…" : "Show how far each one is"}
              </button>
            )}
          </div>
          <p role="status" className="text-base text-oa-soft empty:hidden">
            {state === "failed" &&
              "We couldn’t get your location. Check that your browser allows it for this site."}
            {state === "on" && !hasDistances && "We don’t have map locations for these stores."}
          </p>

          <StoreTable rows={rows} now={now} sightings={sightings} distances={distances} />
          <TrustNote row={top} count={sightings[top.storeId]} />
          <BetterMove comparison={comparison} photo={photo} />
          <p className="mt-5 text-base text-oa-soft">
            Verdicts compare prices seen in the last {STALE_AFTER_DAYS} days. Shelf prices can change
            after they’re reported.
          </p>
        </>
      )}
    </article>
  );
}

export function ProductComparison({ productId }: { productId: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] min-[1001px]:min-h-screen min-[1001px]:grid-cols-[310px_minmax(0,1fr)]">
      <aside className="hidden bg-oa-lilac px-[18px] pt-[26px] pb-10 min-[1001px]:block">
        <Wordmark className="ml-3" />
        <ErrorBoundary fallback={<></>}>
          <OtherItems productId={productId} />
        </ErrorBoundary>
      </aside>

      <div className="px-5 pt-3.5 pb-14 min-[761px]:px-[clamp(28px,4vw,56px)] min-[761px]:pt-[22px]">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 font-medium">
          <Wordmark className="min-[1001px]:hidden" />
          <div className="order-last w-full min-[1001px]:order-none min-[1001px]:w-[340px]">
            <SearchBox id="item-search" outlined />
          </div>
          <nav aria-label="Main">
            <ul className="flex gap-[18px] text-base min-[761px]:gap-[22px] min-[761px]:text-[17px]">
              <NavLinks wide={false} />
            </ul>
          </nav>
        </div>

        {/* A malformed id makes the query throw, which lands here. */}
        <ErrorBoundary key={productId} fallback={<Missing />}>
          <Item productId={productId} />
        </ErrorBoundary>
      </div>
    </div>
  );
}
