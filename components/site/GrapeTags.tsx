/**
 * A bunch of grapes tied to five blank price tags: the question OpenAisle
 * started with. Drawn twice, because the wide version is unreadable on a phone.
 */

import { Grapes } from "./art";

const INK = "#2c2140";
const LABEL =
  "A bunch of grapes tied to five price tags, for Aldi, Publix, Trader Joe’s, Fresh Market and Walmart. Every tag shows a question mark.";

function Tag({
  x,
  y,
  turn,
  store,
  scale = 1,
  flip = false,
}: {
  x: number;
  y: number;
  turn: number;
  store: string;
  scale?: number;
  /** Puts the punched end on the right. */
  flip?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale}) rotate(${turn})`}>
      <g transform={flip ? "translate(36 0) scale(-1 1)" : undefined}>
        <path
          d="M-78 -40 L-54 -58 H92 a8 8 0 0 1 8 8 V48 a8 8 0 0 1 -8 8 H-54 L-78 38 Z"
          fill="#fff"
          stroke={INK}
          strokeWidth="2.5"
        />
        <circle cx="-58" cy="-1" r="7" fill="#e9e0f5" stroke={INK} strokeWidth="2.5" />
      </g>
      <text x="18" y="-20" textAnchor="middle" fontSize={store.length > 10 ? 21 : 23} fontWeight="600" fill={INK}>
        {store}
      </text>
      <text x="18" y="38" textAnchor="middle" fontSize="50" fontWeight="600" fill="#8a5bb0">
        ?
      </text>
    </g>
  );
}

function Strings({ from, to }: { from: [number, number]; to: [number, number][] }) {
  const [x0, y0] = from;
  return (
    <path
      d={to.map(([x, y]) => `M${x0} ${y0} Q${(x0 + x) / 2} ${Math.max(y, y0) + 34} ${x} ${y}`).join(" ")}
      fill="none"
      stroke={INK}
      strokeWidth="2.5"
    />
  );
}

export function GrapeTags() {
  return (
    <>
      <svg
        role="img"
        aria-label={LABEL}
        viewBox="0 0 1280 500"
        className="mx-auto -mt-[22px] hidden w-full max-w-[1400px] font-head min-[761px]:block"
      >
        <Strings from={[640, 250]} to={[[324, 124], [344, 366], [1002, 92], [1062, 277], [950, 414]]} />
        <ellipse cx="640" cy="478" rx="150" ry="12" fill="#cdbde3" />
        <g transform="translate(470 18) scale(1.7)">
          <Grapes />
        </g>
        <Tag x={230} y={134} turn={-5} store="Aldi" flip />
        <Tag x={250} y={360} turn={4} store="Publix" flip />
        <Tag x={1060} y={98} turn={5} store="Trader Joe’s" />
        <Tag x={1120} y={274} turn={-4} store="Fresh Market" />
        <Tag x={1008} y={418} turn={3} store="Walmart" />
      </svg>

      <svg role="img" aria-label={LABEL} viewBox="0 0 390 420" className="block w-full font-head min-[761px]:hidden">
        <Strings from={[195, 190]} to={[[120, 62], [272, 62], [84, 232], [306, 232], [196, 352]]} />
        <g transform="translate(97 66) scale(.98)">
          <Grapes />
        </g>
        <Tag x={76} y={60} scale={0.68} turn={-5} store="Aldi" flip />
        <Tag x={312} y={62} scale={0.68} turn={5} store="Trader Joe’s" />
        <Tag x={54} y={262} scale={0.6} turn={4} store="Publix" flip />
        <Tag x={318} y={262} scale={0.6} turn={-4} store="Fresh Market" />
        <Tag x={192} y={368} scale={0.68} turn={2} store="Walmart" />
      </svg>
    </>
  );
}
