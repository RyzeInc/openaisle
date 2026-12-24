"use client";

/**
 * The two parts of the landing page that read real records: one comparison and
 * the public ledger. Neither invents a number. When there's nothing to show,
 * they say so, and the comparison falls back to a labelled example.
 */

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { ErrorBoundary } from "@/components/ui/error";
import { BarcodeRule } from "@/components/landing/illustrations";
import { ComparisonCard } from "./ComparisonCard";
import { usePricesByProduct, useSightings, useStoreDirectory } from "./usePrices";
import {
  basisSuffix,
  biggestGap,
  comparePrices,
  formatPrice,
  type ComparableProduct,
  type Comparison,
} from "@/lib/priceCompare";
import { APP_URL } from "@/lib/site";

/** Products sold at two or more stores for different prices, widest first. */
function useComparables(): { products: ComparableProduct[]; loaded: boolean; upcs: Map<string, string> } {
  const top = useQuery(api.market.getTopProducts, { limit: 200 });
  const directory = useStoreDirectory();

  const candidates = useMemo(
    () =>
      (top ?? [])
        // Price rows can outlive their product. Those come back with no UPC, and
        // would otherwise crowd real products out of the shortlist.
        .filter((p) => p.upc && p.storeCount >= 2 && p.spread > 0)
        .sort((a, b) => b.spread - a.spread)
        .slice(0, 12),
    [top],
  );
  const ids = useMemo(() => candidates.map((p) => p.productId), [candidates]);
  const byProduct = usePricesByProduct(ids, directory);

  const products = useMemo(
    () => [...byProduct].map(([productId, { name, rows }]) => ({ productId, name, rows })),
    [byProduct],
  );
  const upcs = useMemo(
    () => new Map(candidates.map((p) => [p.productId, p.upc ?? ""])),
    [candidates],
  );

  return {
    products,
    upcs,
    loaded: top !== undefined && (ids.length === 0 || byProduct.size === ids.length),
  };
}

/* ── One comparison ─────────────────────────────────────────────────────── */

// Ages in the example are relative to this, so it reads the same forever.
const EXAMPLE_NOW = 0;
const DAY_MS = 86_400_000;
const EXAMPLE = comparePrices(
  [
    { storeId: "a", storeName: "Corner Market", priceCents: 349, observedAt: EXAMPLE_NOW },
    { storeId: "b", storeName: "Station Foods", priceCents: 369, observedAt: EXAMPLE_NOW - DAY_MS },
    {
      storeId: "c",
      storeName: "Main Street Grocery",
      priceCents: 429,
      observedAt: EXAMPLE_NOW - 2 * DAY_MS,
    },
  ],
  EXAMPLE_NOW,
);

function ExampleComparison({ noRecordYet = false }: { noRecordYet?: boolean }) {
  return (
    <>
      <ComparisonCard
        label="Example"
        name="Whole milk"
        detail="1 gallon"
        comparison={EXAMPLE}
        now={EXAMPLE_NOW}
        sightings={{ a: 4, b: 3, c: 2 }}
      />
      {noRecordYet && (
        <p className="mt-4 text-center text-sm text-zinc-600">
          The stores and prices above are made up. No item has recent prices from two stores yet.{" "}
          <Link href={APP_URL} className="text-link">
            Add the first
          </Link>
        </p>
      )}
    </>
  );
}

function RealComparison({
  productId,
  upc,
  name,
  comparison,
  now,
}: {
  productId: string;
  upc: string;
  name: string;
  comparison: Comparison;
  now: number;
}) {
  const lookup = useQuery(api.products.lookupByUpc, upc ? { upc } : "skip");
  const sightings = useSightings(
    productId,
    comparison.rows.slice(0, 3).map((r) => r.storeId),
  );
  const product = lookup?.found ? lookup.product : undefined;

  return (
    <ComparisonCard
      label="From the public record"
      name={name}
      detail={[product?.brand, product?.sizeText].filter(Boolean).join(" · ")}
      imageUrl={product?.imageUrlSmall ?? product?.imageUrl}
      comparison={comparison}
      now={now}
      sightings={sightings}
      href={`/find/${productId}`}
    />
  );
}

function FeaturedComparison() {
  const { products, loaded, upcs } = useComparables();
  const [now] = useState(() => Date.now());

  const featured = products
    .map((product) => ({ product, comparison: comparePrices(product.rows, now) }))
    .filter(({ comparison }) => comparison.best)
    .sort(
      (a, b) =>
        b.comparison.rankedCount - a.comparison.rankedCount ||
        b.comparison.savingCents - a.comparison.savingCents,
    )[0];

  if (!featured) return <ExampleComparison noRecordYet={loaded} />;

  return (
    <RealComparison
      productId={featured.product.productId}
      upc={upcs.get(featured.product.productId) ?? ""}
      name={featured.product.name}
      comparison={featured.comparison}
      now={now}
    />
  );
}

export function LiveComparison() {
  return (
    <ErrorBoundary fallback={<ExampleComparison />}>
      <FeaturedComparison />
    </ErrorBoundary>
  );
}

/* ── The public ledger ──────────────────────────────────────────────────── */

function LedgerPaper({ children }: { children: React.ReactNode }) {
  return (
    <div className="receipt-paper mx-auto w-full max-w-md rounded-t-xl px-6 py-8 text-[#12141a] sm:px-9">
      <p className="tag-label text-center text-zinc-600">OpenAisle · public ledger</p>
      {children}
    </div>
  );
}

function LedgerBody() {
  const stats = useQuery(api.market.getHeadlineStats, {});
  const { products, loaded } = useComparables();
  const [now] = useState(() => Date.now());
  const gap = biggestGap(products, now);

  // Labels always render; values show a dash until the backend answers.
  const lines: [string, number | undefined][] = [
    ["Prices recorded", stats?.totalObservations],
    ["Products tracked", stats?.totalProducts],
    ["Store locations", stats?.totalLocations],
    ["Logged in the last 24 hours", stats?.obs24h],
  ];

  return (
    <LedgerPaper>
      <dl className="mt-6 space-y-3 border-y-2 border-dashed border-black/15 py-5">
        {lines.map(([label, value]) => (
          <div key={label} className="flex items-baseline gap-2">
            <dt className="text-sm text-zinc-700">{label}</dt>
            <span aria-hidden className="flex-1 border-b-2 border-dotted border-black/15" />
            <dd className="price-figure text-xl">{value?.toLocaleString() ?? "—"}</dd>
          </div>
        ))}
      </dl>

      <div className="pt-5 text-center">
        <p className="tag-label text-zinc-600">Biggest price gap this week</p>
        {gap ? (
          <>
            <p className="price-figure mt-3 text-5xl text-[var(--oa-green-ink)]">
              {formatPrice(gap.gapCents)}
              <span className="text-xl">{basisSuffix(gap.basis)}</span>
            </p>
            <p className="mt-2 font-semibold">{gap.name}</p>
            <p className="mt-1 text-sm text-zinc-600">
              {formatPrice(gap.low.priceCents)} at {gap.low.storeName}
              {gap.low.street && ` (${gap.low.street})`}, {formatPrice(gap.high.priceCents)} at{" "}
              {gap.high.storeName}
              {gap.high.street && ` (${gap.high.street})`}
            </p>
            <Link href={`/find/${gap.productId}`} className="text-link mt-3 inline-block text-sm">
              See the record
            </Link>
          </>
        ) : (
          <p className="mx-auto mt-3 max-w-xs text-sm text-zinc-600">
            {loaded
              ? "Nothing to report yet. A gap shows here once two stores have logged the same item this week."
              : "Checking the record…"}
          </p>
        )}
      </div>

      <BarcodeRule className="mx-auto mt-7 h-7 w-44 text-zinc-800" />
    </LedgerPaper>
  );
}

export function Ledger() {
  return (
    <ErrorBoundary
      fallback={
        <LedgerPaper>
          <p className="mt-6 text-center text-sm text-zinc-600">
            The ledger isn&rsquo;t loading right now. Try again in a little while.
          </p>
        </LedgerPaper>
      }
    >
      <LedgerBody />
    </ErrorBoundary>
  );
}
