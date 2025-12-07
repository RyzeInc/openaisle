// app/search/page.tsx
"use client";

import { useMemo, useState } from "react";
import {
  Authenticated,
  Unauthenticated,
  useQuery,
} from "convex/react";
import { api } from "@/convex/_generated/api";
import { SignInButton, UserButton } from "@clerk/nextjs";
import {
  SearchEngine,
  SearchItem,
  Filters,
  SortOption,
} from "../../lib/searchEngine";

function SearchContent() {
  const rawItems = useQuery(api.items.list, {}) as SearchItem[] | undefined;

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | undefined>();
  const [brand, setBrand] = useState<string | undefined>();
  const [sortBy, setSortBy] = useState<SortOption>("relevance");

  const engine = useMemo(
    () => new SearchEngine(rawItems ?? []),
    [rawItems],
  );

  const filters: Filters = {
    category,
    brand,
  };

  const results = engine.search(query, filters, sortBy);

  const categories = Array.from(
    new Set((rawItems ?? []).map((i) => i.category)),
  );
  const brands = Array.from(
    new Set((rawItems ?? []).map((i) => i.brand)),
  );

  return (
    <main className="min-h-screen p-4 max-w-3xl mx-auto flex flex-col gap-4">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Search items</h1>
          <p className="text-sm text-gray-600">
            Type anything you know: brand, flavor, department. We&apos;ll work
            around typos and word order.
          </p>
        </div>
        <UserButton />
      </header>

      {/* Accessible search form */}
      <form
        className="space-y-2"
        onSubmit={(e) => e.preventDefault()}
        role="search"
        aria-label="Search grocery items"
      >
        <label htmlFor="search-input" className="block text-sm font-medium">
          Search for products
        </label>
        <input
          id="search-input"
          type="search"
          className="w-full border rounded px-3 py-2 text-base"
          placeholder="e.g. Lays BBQ, grapes, oat milk…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="flex flex-wrap gap-2 mt-2">
          <select
            value={category ?? ""}
            onChange={(e) => setCategory(e.target.value || undefined)}
            aria-label="Filter by department"
            className="border rounded px-2 py-1 text-sm"
          >
            <option value="">All departments</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={brand ?? ""}
            onChange={(e) => setBrand(e.target.value || undefined)}
            aria-label="Filter by brand"
            className="border rounded px-2 py-1 text-sm"
          >
            <option value="">All brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as SortOption)
            }
            aria-label="Sort results"
            className="border rounded px-2 py-1 text-sm"
          >
            <option value="relevance">Best match</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </select>
        </div>
      </form>

      {/* Results status for screen readers */}
      <p
        role="status"
        aria-live="polite"
        className="text-xs text-gray-600"
      >
        {rawItems === undefined
          ? "Loading items…"
          : `${results.length} result${
              results.length === 1 ? "" : "s"
            }`}
      </p>

      {/* Results list */}
      <section aria-label="Search results">
        {results.length === 0 && rawItems && (
          <p className="text-sm text-gray-600">
            No matching items yet. Try different words or check spelling.
          </p>
        )}

        <ul className="space-y-2">
          {results.map((item) => (
            <li
              key={item._id}
              className="border rounded p-3 flex flex-col gap-1"
            >
              <div className="font-semibold">{item.name}</div>
              <div className="text-xs text-gray-700">
                {item.brand} · {item.category} · {item.size}
              </div>
              <div className="text-sm">
                ${item.price.toFixed(2)}
                {item.pricePerUnit != null && (
                  <span className="text-gray-600">
                    {" "}
                    (${item.pricePerUnit.toFixed(2)}/unit)
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

export default function SearchPage() {
  return (
    <>
      <Authenticated>
        <SearchContent />
      </Authenticated>

      <Unauthenticated>
        <main className="min-h-screen p-4 max-w-3xl mx-auto flex flex-col justify-center gap-4">
          <h1 className="text-2xl font-semibold">
            Sign in to search OpenAisle items
          </h1>
          <p className="text-sm text-gray-600">
            You need an account to search the crowdsourced item database.
          </p>
          <SignInButton />
        </main>
      </Unauthenticated>
    </>
  );
}
