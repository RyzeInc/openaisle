/**
 * How a price is shown everywhere on the public site: a verdict in one glance,
 * then the store and how old the sighting is.
 *
 * Presentational only, so the labelled example on the landing page and real
 * records can never look different from each other.
 */

import { ArrowRight } from "lucide-react";
import {
  basisSuffix,
  formatPrice,
  timeAgo,
  type Comparison,
  type JudgedPrice,
} from "@/lib/priceCompare";
import { formatDistance } from "@/lib/geo";

const CHIPS = {
  cheapest: {
    label: "Cheapest",
    chip: "bg-emerald-50 text-[var(--oa-green-ink)]",
    dot: "bg-[var(--oa-green)]",
  },
  typical: {
    label: "Typical",
    chip: "bg-amber-50 text-[var(--oa-amber-ink)]",
    dot: "bg-[var(--oa-amber)]",
  },
  high: { label: "High", chip: "bg-red-50 text-[var(--oa-red)]", dot: "bg-[var(--oa-red)]" },
  old: { label: "Old price", chip: "bg-zinc-100 text-zinc-600", dot: "bg-zinc-400" },
} as const;

export function VerdictChip({ price }: { price: Pick<JudgedPrice, "verdict" | "isStale"> }) {
  const key = price.isStale ? "old" : price.verdict;
  if (!key) return null;
  const { label, chip, dot } = CHIPS[key];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${chip}`}
    >
      <span aria-hidden className={`size-2 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

export function PriceRows({
  rows,
  now,
  sightings = {},
  distances = {},
}: {
  rows: JudgedPrice[];
  now: number;
  /** storeId → how many times this price has been logged there. */
  sightings?: Record<string, number>;
  /** storeId → miles from the shopper, when they've shared a location. */
  distances?: Record<string, number>;
}) {
  return (
    <ul className="divide-y divide-dashed divide-black/15">
      {rows.map((row) => {
        const count = sightings[row.storeId];
        const miles = distances[row.storeId];
        const details = [
          `seen ${timeAgo(row.observedAt, now)}`,
          count ? `logged ${count === 1 ? "once" : `${count} times`}` : null,
          miles === undefined ? null : `${formatDistance(miles)} away`,
        ].filter(Boolean);

        return (
          <li key={row.storeId} className="grid grid-cols-[1fr_auto] items-center gap-4 py-4">
            <div className="min-w-0">
              <p className="font-semibold">
                {row.storeName}
                {row.street && <span className="font-normal text-zinc-600"> · {row.street}</span>}
              </p>
              <p className="mt-0.5 text-sm text-zinc-600">{details.join(" · ")}</p>
              {row.note && <p className="mt-0.5 text-sm text-zinc-600">On the tag: {row.note}</p>}
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <p className={`price-figure text-2xl ${row.isStale ? "text-zinc-500" : ""}`}>
                {formatPrice(row.priceCents)}
                <span className="text-sm">{basisSuffix(row.basis)}</span>
              </p>
              <VerdictChip price={row} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function storeLabel(row: JudgedPrice) {
  return row.street ? `${row.storeName} on ${row.street}` : row.storeName;
}

/** Always offer the better move: same item, where it costs less. */
export function BetterMove({ comparison }: { comparison: Comparison }) {
  const { best, worst, savingCents } = comparison;
  if (!best || !worst) return null;

  return (
    <p className="flex items-start gap-3 rounded-xl bg-emerald-50 p-4 text-[var(--oa-green-ink)]">
      <ArrowRight aria-hidden className="mt-0.5 size-5 shrink-0" />
      <span>
        <strong>
          Same item, {formatPrice(savingCents)}
          {basisSuffix(best.basis)} less
        </strong>{" "}
        at {storeLabel(best)} than at {storeLabel(worst)}.
      </span>
    </p>
  );
}
