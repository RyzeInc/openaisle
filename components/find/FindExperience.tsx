"use client";

/**
 * Public price search. No account, no scan: type what you're after and see what
 * has been recorded, store by store.
 */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { Search } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { ErrorBoundary } from "@/components/ui/error";
import { TagBuddy } from "@/components/landing/drawings";
import { ProductPhoto } from "./ComparisonCard";
import { VerdictChip } from "./PriceVerdict";
import { usePricesByProduct, useStoreDirectory } from "./usePrices";
import {
  basisSuffix,
  comparePrices,
  formatPrice,
  timeAgo,
  type Comparison,
} from "@/lib/priceCompare";
import { APP_URL } from "@/lib/site";

const DEBOUNCE_MS = 250;

type CatalogProduct = {
  _id: string;
  name: string;
  brand?: string;
  sizeText?: string;
  imageUrl?: string;
};

/** Keeps the address bar shareable without adding a history entry per letter. */
function syncAddress(query: string) {
  const url = query ? `/find?q=${encodeURIComponent(query)}` : "/find";
  window.history.replaceState(null, "", url);
}

function ResultRow({
  product,
  comparison,
  now,
}: {
  product: CatalogProduct;
  /** Undefined while this product's prices are still loading. */
  comparison?: Comparison;
  now: number;
}) {
  const headline = comparison?.rows[0];
  const storeCount = comparison?.rows.length ?? 0;

  return (
    <li>
      <Link
        href={`/find/${product._id}`}
        className="flex items-center gap-4 rounded-2xl border border-black/10 bg-white p-4 transition-colors hover:border-[var(--oa-blue-strong)]"
      >
        <ProductPhoto src={product.imageUrl} alt="" size={64} />

        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-snug">{product.name}</span>
          <span className="block text-sm text-zinc-600">
            {[product.brand, product.sizeText].filter(Boolean).join(" · ")}
          </span>
          {headline && (
            <span className="mt-1 block text-sm text-zinc-600">
              {headline.storeName}
              {headline.street && `, ${headline.street}`} · seen {timeAgo(headline.observedAt, now)}
              {storeCount > 1 && ` · ${storeCount} stores`}
            </span>
          )}
        </span>

        <span className="flex shrink-0 flex-col items-end gap-1.5 text-right">
          {headline ? (
            <>
              <span className={`price-figure text-2xl ${headline.isStale ? "text-zinc-500" : ""}`}>
                {formatPrice(headline.priceCents)}
                <span className="text-sm">{basisSuffix(headline.basis)}</span>
              </span>
              <VerdictChip price={headline} />
            </>
          ) : (
            <span className="text-sm text-zinc-500">{comparison ? "No price yet" : "…"}</span>
          )}
        </span>
      </Link>
    </li>
  );
}

function Skeleton() {
  return (
    <ul className="space-y-3" aria-hidden>
      {[0, 1, 2].map((i) => (
        <li key={i} className="h-24 animate-pulse rounded-2xl bg-black/[0.05]" />
      ))}
    </ul>
  );
}

function NothingFound({ query }: { query: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-black/20 px-6 py-12 text-center">
      <TagBuddy className="mx-auto size-28" />
      <h2 className="display mt-5 text-2xl">
        {query ? `No one has logged “${query}” yet.` : "No prices here yet."}
      </h2>
      <p className="mx-auto mt-3 max-w-sm text-zinc-600">
        {query
          ? "Try a shorter word, or add the price next time you see it on a shelf."
          : "Search for something you buy, or add the first price from your store."}
      </p>
      <Link href={APP_URL} className="btn btn-primary mt-7">
        Add a price
      </Link>
    </div>
  );
}

function Results({ query }: { query: string }) {
  const catalog = useQuery(api.products.searchProductsCatalog, { query, limit: 30 });
  const directory = useStoreDirectory();
  const ids = useMemo(() => (catalog ?? []).map((p) => p._id as string), [catalog]);
  const prices = usePricesByProduct(ids, directory);
  const [now] = useState(() => Date.now());

  if (catalog === undefined || directory === undefined) return <Skeleton />;

  const results = catalog
    .map((product, order) => {
      const record = prices.get(product._id);
      return {
        product,
        order,
        comparison: record ? comparePrices(record.rows, now) : undefined,
      };
    })
    // Items with a price come first; otherwise keep the search ranking.
    .sort(
      (a, b) =>
        Number(!!b.comparison?.rows.length) - Number(!!a.comparison?.rows.length) ||
        a.order - b.order,
    );

  if (!results.length) return <NothingFound query={query} />;

  const priced = results.filter((r) => r.comparison?.rows.length).length;

  return (
    <>
      <p className="mb-4 text-sm text-zinc-600" aria-live="polite">
        {results.length} {results.length === 1 ? "item" : "items"}
        {!query && " recently added"} · {priced} with a recorded price
      </p>
      <ul className="space-y-3">
        {results.map(({ product, comparison }) => (
          <ResultRow key={product._id} product={product} comparison={comparison} now={now} />
        ))}
      </ul>
    </>
  );
}

export function FindExperience({ initialQuery }: { initialQuery: string }) {
  const [input, setInput] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery.trim());

  useEffect(() => {
    const next = input.trim();
    if (next === query) return;

    const timer = setTimeout(() => {
      setQuery(next);
      syncAddress(next);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [input, query]);

  return (
    <div className="mx-auto max-w-3xl px-5 pt-28 pb-20 sm:px-8 lg:pt-32 lg:pb-28">
      <h1 className="display text-4xl sm:text-5xl">Find a price near you.</h1>
      <p className="mt-3 text-zinc-700">
        Prices logged by shoppers, with the store and when it was seen. No account needed.
      </p>

      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          const next = input.trim();
          setQuery(next);
          syncAddress(next);
        }}
        className="mt-7 flex items-center gap-2 rounded-full border-2 border-[#12141a] bg-white py-1.5 pr-1.5 pl-4 focus-within:border-[var(--oa-blue-strong)]"
      >
        <Search aria-hidden className="size-5 shrink-0 text-zinc-500" />
        <label htmlFor="find-input" className="sr-only">
          Search grocery prices
        </label>
        <input
          id="find-input"
          type="search"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          autoComplete="off"
          enterKeyHint="search"
          placeholder="Milk, grapes, detergent…"
          className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none placeholder:text-zinc-500"
        />
        <button type="submit" className="btn btn-primary !px-5">
          Search
        </button>
      </form>

      <div className="mt-8">
        {/* Keyed so a failed search clears as soon as the words change. */}
        <ErrorBoundary
          key={query}
          fallback={
            <p className="rounded-2xl border border-black/10 bg-white p-6 text-center text-zinc-600">
              Prices aren&rsquo;t loading right now. Try again in a little while.
            </p>
          }
        >
          <Results query={query} />
        </ErrorBoundary>
      </div>
    </div>
  );
}
