/**
 * The front door: search before you go. A plain GET form to /find, so it works
 * before JavaScript loads and needs no account.
 */

import Form from "next/form";
import Link from "next/link";
import { Search } from "lucide-react";

const SUGGESTIONS = ["milk", "grapes", "eggs", "coffee"];

export function SearchForm() {
  return (
    <div>
      <Form
        action="/find"
        role="search"
        className="flex items-center gap-2 rounded-full border-2 border-[#12141a] bg-white p-1.5 shadow-[6px_6px_0_0_#f5a524] focus-within:border-[var(--oa-blue-strong)]"
      >
        <Search aria-hidden className="ml-3 size-5 shrink-0 text-zinc-500" />
        <label htmlFor="home-search" className="sr-only">
          Search grocery prices
        </label>
        <input
          id="home-search"
          name="q"
          type="search"
          autoComplete="off"
          placeholder="Milk, grapes, detergent…"
          className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none placeholder:text-zinc-500"
        />
        <button type="submit" className="btn btn-primary !px-5 sm:!px-7">
          {/* One span, so the button's flex gap doesn't double the space */}
          <span>
            Find<span className="hidden sm:inline"> a price</span>
          </span>
        </button>
      </Form>

      <p className="mt-5 flex flex-wrap items-center gap-2 text-sm text-zinc-600">
        Try
        {SUGGESTIONS.map((term) => (
          <Link
            key={term}
            href={`/find?q=${term}`}
            className="rounded-full border border-black/15 bg-white px-3 py-1 hover:border-[var(--oa-blue-strong)] hover:text-[var(--oa-blue-strong)]"
          >
            {term}
          </Link>
        ))}
      </p>
    </div>
  );
}
