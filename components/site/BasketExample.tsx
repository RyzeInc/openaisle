"use client";

/**
 * A working example of the basket: change the amounts and every store's total
 * moves. The stores and prices are made up, and the page says so. A real list
 * lives in the app.
 */

import { useState, type ReactNode } from "react";
import { rankBaskets } from "@/lib/basketExample";
import { formatPrice } from "@/lib/priceCompare";
import { Art, Bananas, Bread, Eggs, Grapes, Milk } from "./art";

const ITEMS: { name: string; unit: string; start: number; box: string; art: ReactNode }[] = [
  { name: "Whole milk", unit: "gallon", start: 1, box: "0 0 170 232", art: <Milk /> },
  { name: "Eggs", unit: "dozen", start: 1, box: "0 34 174 88", art: <Eggs /> },
  { name: "Red grapes", unit: "lb", start: 2, box: "0 0 200 232", art: <Grapes color="red" /> },
  { name: "White bread", unit: "loaf", start: 1, box: "0 0 184 130", art: <Bread /> },
  { name: "Bananas", unit: "lb", start: 3, box: "30 -8 138 132", art: <Bananas /> },
];

/** Cents, in the order of ITEMS. Null where nobody has priced it. */
const STORES = [
  { name: "Maple Market", miles: 0.8, prices: [329, 279, 198, 189, 59] },
  { name: "Dot’s Foods", miles: 1.4, prices: [349, 249, 249, 219, 55] },
  { name: "Corner Fresh", miles: 2.1, prices: [379, 319, 279, 249, 59] },
  { name: "Big Lane", miles: 1.1, prices: [429, 429, 399, 349, 79] },
  { name: "Fern Street Grocery", miles: 2.6, prices: [389, 339, 299, null, 69] },
];

const MOST = 9;

function Step({ label, sign, onClick }: { label: string; sign: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="size-11 rounded-[10px] bg-oa-lilac font-head text-2xl leading-none font-medium hover:bg-[#dccfee]"
    >
      {sign}
    </button>
  );
}

export function BasketExample({ children }: { children: ReactNode }) {
  const [amounts, setAmounts] = useState(ITEMS.map((item) => item.start));
  const { ranked, itemCount, savingCents, best, worst } = rankBaskets(STORES, amounts);

  const change = (index: number, by: number) =>
    setAmounts((now) => now.map((n, i) => (i === index ? Math.min(MOST, Math.max(0, n + by)) : n)));

  return (
    <div className="site-wrap grid grid-cols-1 items-start gap-9 py-[52px] min-[761px]:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] min-[761px]:gap-14">
      <section>
        <h2 className="site-head mb-4 text-4xl">An example list</h2>
        <ul>
          {ITEMS.map(({ name, unit, box, art }, i) => (
            <li
              key={name}
              className="grid grid-cols-[60px_minmax(0,1fr)_auto] items-center gap-3.5 border-t border-oa-rule py-[13px]"
            >
              <Art box={box} className="mx-auto size-[52px]">
                {art}
              </Art>
              <span className="font-head text-[21px] leading-tight font-medium">
                {name}
                <span className="block font-site text-base font-normal text-oa-soft">{unit}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Step label={`One less: ${name}`} sign="−" onClick={() => change(i, -1)} />
                <output
                  aria-label={`Amount of ${name}`}
                  className="min-w-[30px] text-center font-head text-[21px] font-semibold"
                >
                  {amounts[i]}
                </output>
                <Step label={`One more: ${name}`} sign="+" onClick={() => change(i, 1)} />
              </span>
            </li>
          ))}
        </ul>
        {children}
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1">
          <h2 className="site-head text-4xl">Cheapest first</h2>
          <p className="text-oa-soft">Example prices and stores</p>
        </div>
        <ol className="grid gap-3">
          {ranked.map(({ name, miles, totalCents, missing }, i) => {
            const complete = missing === 0;
            const cheapest = complete && itemCount > 0 && totalCents === best.totalCents;
            return (
              <li
                key={name}
                className={`grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-4 rounded-[18px] px-5 py-[17px] ${
                  cheapest ? "bg-[#cdeed8]" : complete ? "bg-oa-mist" : "bg-[#f3f1f6]"
                }`}
              >
                <span
                  aria-hidden
                  className="flex size-11 items-center justify-center rounded-full bg-white font-head text-xl font-semibold"
                >
                  {complete ? i + 1 : "?"}
                </span>
                <span className="font-head text-[22px] leading-tight font-medium">
                  {name}
                  <span className="mt-[3px] block font-site text-base font-normal">
                    {itemCount === 0
                      ? "Nothing on the list yet"
                      : complete
                        ? `${itemCount === 1 ? "1 item" : `All ${itemCount} items`}, ${miles} mi`
                        : `${itemCount - missing} of ${itemCount} items priced`}
                  </span>
                </span>
                <span className="text-right font-head text-[30px] leading-none font-semibold tracking-[-0.03em]">
                  {formatPrice(totalCents)}
                  {itemCount > 0 && (
                    <span className="mt-[5px] block font-site text-base font-medium tracking-normal">
                      {!complete
                        ? "so far"
                        : cheapest
                          ? "Cheapest"
                          : `+${formatPrice(totalCents - best.totalCents)}`}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
        <div className="mt-[22px] rounded-[18px] bg-oa-tag px-6 py-[22px]" aria-live="polite">
          <p className="site-head text-[28px]">
            {itemCount ? `${formatPrice(savingCents)} stays in your pocket` : "Add an item to compare"}
          </p>
          <p className="mt-1.5">
            {itemCount
              ? `That’s the gap between ${best.name} and ${worst.name} for this exact list.`
              : "The totals show up as soon as the list has something on it."}
          </p>
        </div>
      </section>
    </div>
  );
}
