"use client";

/**
 * A scanned receipt being checked, item by item. The buttons work, so people
 * can feel how little there is to do.
 */

import { useState } from "react";

const LINES = [
  ["WHL MILK GAL", "3.29"],
  ["RED GRPS 1 LB", "1.98"],
  ["WHT BREAD", "1.89"],
  ["BNNA ORG 3LB", "1.77"],
];

const TEETH = Array.from({ length: 14 }, (_, i) => `L${i * 20 + 10} 14 L${i * 20 + 20} 0`).join(" ");

function Paper() {
  return (
    <div className="mx-auto w-full max-w-[300px] -rotate-2 drop-shadow-[0_6px_10px_rgb(44_33_64/0.18)]">
      <div className="bg-white px-[26px] pt-7 pb-[18px] font-head leading-[1.75] font-medium">
        <p className="text-center text-[25px] leading-tight font-semibold">Maple Market</p>
        <p className="mb-3.5 text-center text-[15px]">Thank you for shopping</p>
        {LINES.map(([item, price]) => (
          <p key={item} className="flex justify-between">
            <span>{item}</span>
            <span>{price}</span>
          </p>
        ))}
        <p className="mt-2.5 flex justify-between border-t-2 border-dashed border-oa-plum pt-1.5 text-2xl font-semibold">
          <span>Total</span>
          <span>8.93</span>
        </p>
      </div>
      <svg aria-hidden viewBox="0 0 280 14" className="block w-full">
        <path d={`M0 0 ${TEETH} Z`} fill="#fff" />
      </svg>
    </div>
  );
}

function Mark({ checked }: { checked: boolean }) {
  return (
    <svg
      role="img"
      aria-label={checked ? "Checked" : "Needs a look"}
      viewBox="0 0 36 36"
      className="size-9 shrink-0"
    >
      <circle cx="18" cy="18" r="18" fill={checked ? "#17633a" : "#ffe27a"} />
      {checked ? (
        <path
          d="M10 19 l5.5 5.5 L26.5 13"
          fill="none"
          stroke="#fff"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <>
          <path d="M18 9 v11" stroke="#2c2140" strokeWidth="4" strokeLinecap="round" />
          <circle cx="18" cy="26.5" r="2.6" fill="#2c2140" />
        </>
      )}
    </svg>
  );
}

const ROW = "flex flex-wrap items-center gap-4 rounded-2xl bg-white px-[18px] py-[15px]";
const SMALL_BTN = "site-btn !min-h-11 !text-[17px]";

export function ReceiptExample() {
  const [name, setName] = useState("Bananas, 3 lb");
  const [stage, setStage] = useState<"asking" | "fixing" | "done">("asking");

  return (
    <div className="site-wrap grid grid-cols-1 items-center gap-9 py-[clamp(56px,7vw,92px)] min-[761px]:grid-cols-2 min-[761px]:gap-16">
      <Paper />
      <div>
        <h2 className="site-head site-h2">Already home? Scan the receipt.</h2>
        <p className="mt-4 mb-6 text-xl">
          One photo reads the lines. You check each item before anything is shared, so your neighbors
          get prices they can rely on.
        </p>
        <ul className="grid gap-2.5">
          <li className={ROW}>
            <Mark checked />
            <span className="min-w-[150px] flex-1 font-head text-[21px] leading-tight font-medium">
              Red grapes
              <span className="block font-site text-base font-normal text-oa-soft">
                Read as RED GRPS 1 LB
              </span>
            </span>
            <span className="font-head text-2xl font-semibold">$1.98</span>
          </li>

          <li className={ROW}>
            <Mark checked={stage === "done"} />
            <span className="min-w-[150px] flex-1 font-head text-[21px] leading-tight font-medium">
              {name}
              <span className="block font-site text-base font-normal text-oa-soft">
                Read as BNNA ORG 3LB{stage === "done" ? "" : ". Is that right?"}
              </span>
            </span>
            <span className="font-head text-2xl font-semibold">$1.77</span>

            {stage === "asking" && (
              <span className="flex w-full gap-2 min-[501px]:pl-[52px]">
                <button
                  type="button"
                  onClick={() => setStage("done")}
                  className={`${SMALL_BTN} bg-oa-plum text-white`}
                >
                  Yes, that’s it
                </button>
                <button
                  type="button"
                  onClick={() => setStage("fixing")}
                  className={`${SMALL_BTN} bg-oa-lilac`}
                >
                  Fix it
                </button>
              </span>
            )}
            {stage === "fixing" && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const fixed = String(new FormData(event.currentTarget).get("name")).trim();
                  if (fixed) setName(fixed);
                  setStage("done");
                }}
                className="flex w-full gap-2 min-[501px]:pl-[52px]"
              >
                <input
                  name="name"
                  aria-label="What is this item?"
                  autoFocus
                  maxLength={40}
                  defaultValue="Organic bananas, 3 lb"
                  className="h-11 min-w-0 flex-1 rounded-xl border-2 border-oa-plum bg-white px-3 text-[17px]"
                />
                <button type="submit" className={`${SMALL_BTN} bg-oa-plum text-white`}>
                  Save
                </button>
              </form>
            )}
          </li>
        </ul>
      </div>
    </div>
  );
}
