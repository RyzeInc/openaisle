/**
 * A street at dusk with a few lights on, and what the neighbors are saying.
 */

import { Apple, Grapes, Milk } from "./art";

const GROUND = 420;

type Window = { x: number; y: number; lit?: boolean; person?: string };

function Pane({ x, y, lit, person }: Window) {
  return (
    <g>
      <rect x={x} y={y} width="32" height="38" fill={lit ? "#ffe6a3" : "#45567f"} />
      {person && (
        <>
          <path d={`M${x + 5} ${y + 38} c0 -14 22 -14 22 0 Z`} fill={person} />
          <circle cx={x + 16} cy={y + 19} r="8" fill={person} />
        </>
      )}
      <path d={`M${x + 16} ${y} v${person ? 8 : 38}`} stroke="#0003" strokeWidth="2" />
      <rect x={x - 3} y={y + 38} width="38" height="5" fill="#0002" />
    </g>
  );
}

function House({
  x,
  width,
  height,
  wall,
  shade,
  roof,
  windows,
  chimney = false,
}: {
  x: number;
  width: number;
  height: number;
  wall: string;
  shade: string;
  roof: string;
  windows: Window[];
  chimney?: boolean;
}) {
  const top = GROUND - height;
  const middle = x + width / 2;

  return (
    <g>
      {chimney && <rect x={x + width * 0.7} y={top - 62} width="22" height="48" fill={shade} />}
      <rect x={x} y={top} width={width} height={height} fill={wall} />
      <rect x={x + width - 20} y={top} width="20" height={height} fill={shade} />
      <path d={`M${x - 14} ${top} L${middle} ${top - 58} L${x + width + 14} ${top} Z`} fill={roof} />
      {windows.map((w) => (
        <Pane key={`${w.x}-${w.y}`} {...w} x={x + w.x} y={top + w.y} />
      ))}
      <path d={`M${middle - 17} ${GROUND} v-44 a17 17 0 0 1 34 0 v44 Z`} fill={roof} />
      <circle cx={middle + 9} cy={GROUND - 24} r="2.5" fill="#ffe6a3" />
    </g>
  );
}

function Tree({ x, scale }: { x: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${GROUND}) scale(${scale})`}>
      <rect x="-5" y="-40" width="10" height="40" fill="#4a3d56" />
      <circle cy="-74" r="38" fill="#3d6b66" />
      <path d="M12 -110 a38 38 0 0 1 0 72 a52 52 0 0 0 0 -72" fill="#315852" />
    </g>
  );
}

function Shop() {
  return (
    <g>
      <rect x="1010" y="262" width="236" height="158" fill="#e0c79b" />
      <rect x="1226" y="262" width="20" height="158" fill="#c3a878" />
      <rect x="1002" y="250" width="252" height="14" fill="#8a6250" />
      <text x="1118" y="294" textAnchor="middle" fontWeight="600" fontSize="24" fill="#4c3329">
        Maple Market
      </text>
      <rect x="1028" y="330" width="120" height="66" fill="#ffe6a3" />
      <g transform="translate(1040 356) scale(.3)">
        <Apple />
      </g>
      <g transform="translate(1082 346) scale(.22)">
        <Milk />
      </g>
      <g transform="translate(1116 350) scale(.22)">
        <Grapes />
      </g>
      <rect x="1166" y="330" width="44" height="90" fill="#ffe6a3" />
      <path d="M1188 330 v90" stroke="#8a6250" strokeWidth="3" />
      {Array.from({ length: 8 }, (_, i) => (
        <path
          key={i}
          d={`M${1018 + i * 25} 306 h25 v22 a12.5 12.5 0 0 1 -25 0 Z`}
          fill={i % 2 ? "#fff" : "#c9505a"}
        />
      ))}
    </g>
  );
}

const POSTS = [
  { text: "Eggs are $2.49 at Dot’s", by: "Mellow Maple Sprout, this morning", at: "9% 16%" },
  { text: "Milk’s $1 less at Maple Market", by: "Brave Fox Stride, yesterday", at: "40% 11%" },
  { text: "Grapes hit $1.98 again", by: "Sunny Finch Scoop, an hour ago", at: "79% 30%" },
];

function Bubble({ text, by, at, tail = true }: (typeof POSTS)[number] & { tail?: boolean }) {
  const [left, top] = at.split(" ");
  return (
    <li
      className="site-bubble rounded-2xl bg-white px-[18px] py-[13px] text-left text-oa-night"
      style={{ left, top }}
    >
      <p className="leading-[1.3] font-semibold">{text}</p>
      <p className="text-[15px] text-[#4c587a]">{by}</p>
      {tail && (
        <svg aria-hidden width="26" height="22" viewBox="0 0 26 22">
          <path d="M0 0 H26 L10 22 Z" fill="#fff" />
        </svg>
      )}
    </li>
  );
}

export function Street() {
  return (
    <>
      {/* On a phone the posts stack above the houses instead of floating over them. */}
      <ul className="site-wrap space-y-2.5 pt-[34px] pb-5 min-[761px]:hidden [&>li]:!top-0 [&>li]:!left-0">
        <Bubble {...POSTS[0]} tail={false} />
        <Bubble {...POSTS[1]} />
      </ul>

      <div className="site-street font-head">
        <svg aria-hidden viewBox="0 0 1280 500" preserveAspectRatio="xMidYMax slice">
          <path d="M0 330 C200 250 420 310 640 270 S1080 230 1280 300 V430 H0 Z" fill="#2c3d69" />
          <Tree x={22} scale={1} />
          <Tree x={258} scale={0.8} />
          <House
            x={56} width={176} height={184} wall="#d29a90" shade="#b87f77" roof="#7d4a58" chimney
            windows={[
              { x: 24, y: 26 },
              { x: 112, y: 26, lit: true, person: "#7d4a58" },
              { x: 24, y: 92, lit: true },
              { x: 112, y: 92 },
            ]}
          />
          <House
            x={284} width={150} height={142} wall="#94adc6" shade="#7c95ae" roof="#46597f"
            windows={[
              { x: 20, y: 26, lit: true, person: "#46597f" },
              { x: 92, y: 26 },
            ]}
          />
          <Tree x={462} scale={0.95} />
          <House
            x={500} width={206} height={210} wall="#dcc096" shade="#c2a57b" roof="#8a6250" chimney
            windows={[
              { x: 24, y: 28 },
              { x: 84, y: 28, lit: true },
              { x: 144, y: 28 },
              { x: 24, y: 98, lit: true, person: "#8a6250" },
              { x: 84, y: 98 },
              { x: 144, y: 98, lit: true },
            ]}
          />
          <House
            x={742} width={150} height={150} wall="#a4c0a9" shade="#8aa790" roof="#4b6b62" chimney
            windows={[
              { x: 20, y: 28, lit: true },
              { x: 92, y: 28 },
            ]}
          />
          <Tree x={940} scale={1.1} />
          <Shop />
          <rect y={GROUND} width="1280" height="80" fill="#1f2b4d" />
          <path d="M0 464 H1280" stroke="#ffe6a3" strokeWidth="4" strokeDasharray="44 34" />
        </svg>
        <ul className="hidden font-site min-[761px]:block [&>li:last-child]:hidden min-[1001px]:[&>li:last-child]:block">
          {POSTS.map((post) => (
            <Bubble key={post.text} {...post} />
          ))}
        </ul>
      </div>
    </>
  );
}
