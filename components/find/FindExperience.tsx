"use client";

/**
 * Public price search. No account, no scan: type what you're after and see what
 * has been recorded, as a list or on a shelf.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import { ErrorBoundary } from "@/components/ui/error";
import { Art, Grapes } from "@/components/site/art";
import { APP_URL } from "@/lib/site";
import { basisSuffix, formatPrice, STALE_AFTER_DAYS, timeAgo } from "@/lib/priceCompare";
import { PriceVerdict } from "./PriceVerdict";
import { ProductPhoto } from "./ProductPhoto";
import { useCatalog, type CatalogItem } from "./useCatalog";

const DEBOUNCE_MS = 250;

type View = "list" | "shelf";

/** Keeps the address bar shareable without adding a history entry per letter. */
function syncAddress(query: string) {
  const url = query ? `/find?q=${encodeURIComponent(query)}` : "/find";
  window.history.replaceState(null, "", url);
}

function Row({ item, now }: { item: CatalogItem; now: number }) {
  const price = item.comparison?.rows[0];
  const others = (item.comparison?.rows.length ?? 0) - 1;
  const seen = price && `seen ${timeAgo(price.observedAt, now)}`;

  return (
    <tr className="relative border-t border-oa-rule hover:bg-oa-mist">
      <th scope="row" className="py-3 pr-4 text-left font-medium">
        <span className="flex items-center gap-4">
          <ProductPhoto src={item.imageUrl} alt="" className="size-14" />
          <span className="min-w-0">
            {/* The link covers the whole row. */}
            <Link href={`/find/${item.id}`} className="leading-snug after:absolute after:inset-0">
              {item.name}
            </Link>
            {item.detail && (
              <span className="block text-base font-normal text-oa-soft">{item.detail}</span>
            )}
            {price && (
              <span className="block text-base font-normal text-oa-soft min-[761px]:hidden">
                {price.storeName}, {seen}
              </span>
            )}
          </span>
        </span>
      </th>
      <td className="hidden py-3 pr-4 min-[761px]:table-cell">
        {price && (
          <>
            {price.storeName}
            <span className="block text-base text-oa-soft">
              {others > 0 ? `and ${others} more ${others === 1 ? "store" : "stores"}` : price.street}
            </span>
          </>
        )}
      </td>
      <td className="hidden py-3 pr-4 text-oa-soft min-[761px]:table-cell">
        {price && timeAgo(price.observedAt, now)}
      </td>
      <td className="py-3 text-right">
        {price ? (
          <span className="flex flex-col items-end gap-1.5 min-[1001px]:flex-row min-[1001px]:items-center min-[1001px]:justify-end min-[1001px]:gap-4">
            <span className="font-head text-[27px] leading-tight font-medium tabular-nums">
              {formatPrice(price.priceCents)}
              <span className="text-base">{basisSuffix(price.basis)}</span>
            </span>
            <PriceVerdict price={price} small />
          </span>
        ) : (
          <span className="text-base text-oa-soft">{item.comparison ? "No price yet" : "…"}</span>
        )}
      </td>
    </tr>
  );
}

function PriceList({ items, now }: { items: CatalogItem[]; now: number }) {
  return (
    <div className="site-wrap">
      <table className="w-full border-collapse">
        <thead className="sr-only text-base text-oa-soft min-[761px]:not-sr-only">
          <tr className="text-left [&>th]:pb-2.5 [&>th]:font-medium">
            <th scope="col">Item</th>
            <th scope="col" className="hidden min-[761px]:table-cell">Store</th>
            <th scope="col" className="hidden min-[761px]:table-cell">Last seen</th>
            <th scope="col" className="!text-right">Price</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <Row key={item.id} item={item} now={now} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Shelf({ items }: { items: CatalogItem[] }) {
  const priced = items.filter((item) => item.comparison?.rows.length);

  return (
    <div className="bg-oa-shelf pt-11 pb-14 text-oa-pine">
      <ul className="site-shelves grid grid-cols-2 min-[501px]:grid-cols-3 min-[1001px]:grid-cols-6">
        {priced.map((item) => {
          const price = item.comparison!.rows[0];
          return (
            <li key={item.id}>
              <Link href={`/find/${item.id}`} className="group flex flex-col items-center">
                <ProductPhoto
                  src={item.imageUrl}
                  alt=""
                  className="h-[150px] w-[130px] !items-end transition-transform group-hover:-translate-y-1 [&>img]:object-bottom"
                />
                <span className="flex h-11 justify-center">
                  <span
                    className={`site-tag h-[104px] w-[148px] px-2.5 py-1.5 ${
                      price.verdict === "cheapest" ? "!bg-oa-tag" : ""
                    }`}
                  >
                    <span className="line-clamp-2 text-[15px] leading-[1.15]">{item.name}</span>
                    <span className="block text-[30px] leading-[1.1] font-semibold tracking-[-0.03em]">
                      {(price.priceCents / 100).toFixed(2)}
                      <span className="text-sm tracking-normal">{basisSuffix(price.basis)}</span>
                    </span>
                    <span className="block truncate font-site text-[13px] leading-snug">
                      {price.isStale ? "Old price, " : ""}
                      {price.storeName}
                    </span>
                  </span>
                </span>
                <span aria-hidden className="h-[64px]" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function NothingFound({ query }: { query: string }) {
  return (
    <div className="site-wrap">
      <div className="flex flex-col items-center rounded-3xl bg-oa-mist px-6 py-14 text-center">
        <Art box="-4 0 208 257" className="h-[180px]">
          <Grapes mood="plain" />
        </Art>
        <h2 className="site-head mt-6 text-[34px]">
          {query ? `Nobody has added “${query}” yet` : "No prices here yet"}
        </h2>
        <p className="mt-3 max-w-md">
          {query
            ? "Try a shorter word. Or scan it the next time you see it on a shelf, and the next person will find it."
            : "Search for something you buy, or add the first price from your store."}
        </p>
        <Link href={APP_URL} className="site-btn mt-6 bg-oa-plum text-white">
          Add a price
        </Link>
      </div>
    </div>
  );
}

function Results({ query, view }: { query: string; view: View }) {
  const { items, now } = useCatalog(query);

  if (!items) {
    return (
      <div aria-hidden className="site-wrap space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-2xl bg-oa-mist" />
        ))}
      </div>
    );
  }
  if (!items.length) return <NothingFound query={query} />;

  const priced = items.filter((item) => item.comparison?.rows.length).length;

  return (
    <>
      {view === "shelf" && priced > 0 ? (
        <Shelf items={items} />
      ) : (
        <PriceList items={items} now={now} />
      )}
      <p className="site-wrap mt-5 text-base text-oa-soft" aria-live="polite">
        {items.length} {items.length === 1 ? "item" : "items"}, {priced} with a price. After{" "}
        {STALE_AFTER_DAYS} days a price is marked old until somebody looks again.
      </p>
    </>
  );
}

export function FindExperience({ initialQuery }: { initialQuery: string }) {
  const [input, setInput] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery.trim());
  const [view, setView] = useState<View>("list");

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
    <div className="pb-[70px]">
      <div className="site-wrap flex flex-wrap items-end justify-between gap-6 pt-[34px] pb-[30px]">
        <h1 className="site-head site-h1 max-w-[10em]">What groceries are going for</h1>
        <div className="w-full min-w-0 min-[761px]:w-[430px]">
          <p className="mb-4">
            Shoppers report these from the shelf. No store can pay to change them.
          </p>
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              const next = input.trim();
              setQuery(next);
              syncAddress(next);
            }}
            className="site-search border-2 border-oa-plum"
          >
            <label htmlFor="find-input" className="sr-only">
              Search for an item
            </label>
            <input
              id="find-input"
              type="search"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              autoComplete="off"
              enterKeyHint="search"
              placeholder="Red grapes"
            />
            <button type="submit" className="site-btn bg-oa-pear text-oa-leaf">
              Find
            </button>
          </form>
        </div>
      </div>

      <div className="site-wrap pb-6">
        <div role="group" aria-label="View" className="inline-flex gap-1 rounded-[13px] bg-oa-lilac p-1">
          {(
            [
              ["list", "Price list"],
              ["shelf", "On the shelf"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={view === value}
              onClick={() => setView(value)}
              className="site-btn !min-h-[46px] !rounded-[9px] aria-pressed:bg-oa-plum aria-pressed:text-white"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Keyed so a failed search clears as soon as the words change. */}
      <ErrorBoundary
        key={query}
        fallback={
          <p className="site-wrap">Prices aren’t loading right now. Try again in a little while.</p>
        }
      >
        <Results query={query} view={view} />
      </ErrorBoundary>
    </div>
  );
}
