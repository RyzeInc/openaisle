/**
 * A made-up town, for showing what prices on a map look like.
 */

import type { VerdictKey } from "./ui";

const steps = (count: number, path: (i: number) => string) =>
  Array.from({ length: count }, (_, i) => path(i));

const SIDE_STREETS = [
  ...steps(9, (i) => `M-20 ${40 + i * 62} L${470 + i * 18} ${10 + i * 60}`),
  ...steps(8, (i) => `M${40 + i * 62} -20 L${90 + i * 66} ${600 - i * 6}`),
  ...steps(7, (i) => `M${500 + i * 18} ${50 + i * 64} L${955 + i * 8} ${20 + i * 58}`),
  ...steps(6, (i) => `M${560 + i * 68} -20 L${640 + i * 62} ${512 - i * 20}`),
  ...steps(7, (i) => `M${962 + i * 6} ${60 + i * 56} L1300 ${50 + i * 52}`),
  ...steps(5, (i) => `M${1020 + i * 62} -20 L${1040 + i * 60} 405`),
  ...steps(5, (i) => `M-20 ${660 + i * 44} L700 ${590 + i * 52}`),
  ...steps(9, (i) => `M${30 + i * 74} ${612 - i * 8} L${20 + i * 76} 840`),
  ...steps(5, (i) => `M690 ${590 + i * 52} L1085 ${500 + i * 66}`),
  ...steps(6, (i) => `M${745 + i * 62} ${500 - i * 22} L${750 + i * 62} 840`),
  ...steps(6, (i) => `M1050 ${480 + i * 62} L1300 ${470 + i * 62}`),
  ...steps(4, (i) => `M${1130 + i * 50} 400 L${1140 + i * 50} 840`),
].join(" ");

const MAIN_ROADS =
  "M-20 610 C200 560 420 600 640 520 S1040 380 1300 400 M470 -20 C500 160 540 330 640 520 S720 740 700 840 M960 -20 C940 180 980 300 1010 425 S1090 680 1080 840";

const PINS: { store: string; price: string; left: string; top: string; verdict: VerdictKey }[] = [
  { store: "Maple Market", price: "Grapes $1.98", left: "33%", top: "36%", verdict: "good" },
  { store: "Dot’s Foods", price: "Eggs $2.49", left: "72%", top: "27%", verdict: "good" },
  { store: "Big Lane", price: "Milk $4.29", left: "76%", top: "64%", verdict: "high" },
  { store: "Corner Fresh", price: "Bread $2.49", left: "27%", top: "84%", verdict: "typical" },
];

const PIN_LOOKS: Partial<Record<VerdictKey, string>> = {
  good: "bg-[#17633a] text-white",
  high: "bg-[#a03419] text-white",
  typical: "bg-white text-oa-plum",
};

export function TownMap() {
  return (
    <div className="relative h-[620px] overflow-hidden rounded-[22px]">
      <svg
        aria-hidden
        viewBox="0 0 1280 820"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
      >
        <rect width="1280" height="820" fill="#edf0ea" />
        <path
          d="M560 40 L760 25 L800 190 L610 205 Z M1080 520 L1290 500 L1290 680 L1100 700 Z M250 660 L440 640 L450 760 L255 775 Z"
          fill="#cfe4c5"
        />
        <g fill="none">
          <path d={SIDE_STREETS} stroke="#fff" strokeWidth="6" />
          <path
            d="M-20 250 C120 230 170 330 300 335 S470 250 610 300 S830 330 900 250 S1130 170 1300 215"
            stroke="#b5d8ec"
            strokeWidth="34"
          />
          <path d={MAIN_ROADS} stroke="#d5d9d0" strokeWidth="22" />
          <path d={MAIN_ROADS} stroke="#fff" strokeWidth="18" />
        </g>
      </svg>
      <ul>
        {PINS.map(({ store, price, left, top, verdict }) => (
          <li
            key={store}
            className={`absolute -translate-x-1/2 -translate-y-full rounded-xl px-[13px] py-[7px] text-center whitespace-nowrap shadow-[0_3px_10px_rgb(20_30_60/0.28)] ${PIN_LOOKS[verdict]}`}
            style={{ left, top }}
          >
            <span className="block text-sm leading-tight">{store}</span>
            <span className="font-head text-[21px] leading-[1.15] font-semibold">{price}</span>
          </li>
        ))}
      </ul>
      <span
        aria-hidden
        className="absolute top-1/2 left-[47%] size-[22px] rounded-full border-4 border-white bg-[#3b74c4] shadow-[0_1px_6px_#0005]"
      />
    </div>
  );
}
