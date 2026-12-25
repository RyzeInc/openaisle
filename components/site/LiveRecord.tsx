"use client";

/**
 * The few lines on the public pages that state real numbers. Each one reads
 * the live record and says nothing it can't back up while that loads or fails.
 */

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { ErrorBoundary } from "@/components/ui/error";
import { useComparedCount } from "@/components/find/usePrices";
import { APP_URL } from "@/lib/site";

function Count() {
  const stats = useQuery(api.market.getHeadlineStats, {});
  return stats ? `${stats.totalObservations.toLocaleString("en-US")} real prices` : "real prices";
}

/** "30 real prices", or just "real prices" until the count is known. */
export function PriceCount() {
  return (
    <ErrorBoundary fallback="real prices">
      <Count />
    </ErrorBoundary>
  );
}

function Totals() {
  const stats = useQuery(api.market.getHeadlineStats, {});
  const compared = useComparedCount();

  const totals: [string, number | undefined][] = [
    ["prices", stats?.totalObservations],
    ["products", stats?.totalProducts],
    ["store locations", stats?.totalLocations],
  ];

  return (
    <div className="mt-12 grid grid-cols-1 items-center gap-x-[52px] gap-y-7 min-[761px]:grid-cols-2">
      <dl className="flex flex-wrap gap-x-11 gap-y-[18px]">
        {totals.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt>{label}</dt>
            <dd className="font-head text-[60px] leading-none font-semibold tracking-[-0.04em]">
              {value?.toLocaleString("en-US") ?? "–"}
            </dd>
          </div>
        ))}
      </dl>
      <div>
        <p className="site-head text-[30px] !leading-[1.15]">
          {compared === undefined
            ? "Every one was added by a person who saw the tag."
            : compared === 0
              ? "Nothing here has been priced at two stores yet. The first real comparison could be yours."
              : `${compared} ${compared === 1 ? "item has" : "items have"} been priced at more than one store so far.`}
        </p>
        {compared ? (
          <Link href="/find" className="site-btn mt-5 bg-oa-pine text-white">
            Compare prices
          </Link>
        ) : (
          <Link href={APP_URL} className="site-btn mt-5 bg-oa-pine text-white">
            Add a price
          </Link>
        )}
      </div>
    </div>
  );
}

export function RecordTotals() {
  return (
    <ErrorBoundary
      fallback={<p className="mt-12">The live totals aren’t loading right now. Try again in a little while.</p>}
    >
      <Totals />
    </ErrorBoundary>
  );
}
