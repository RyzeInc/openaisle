import type { ReactNode } from "react";

import type { BeanBackground } from "@/lib/beanAvatar";

/**
 * The scenes, patterns and colors that sit behind a Bean, on the same
 * 236 × 236 artboard. The character covers the middle, so the detail that makes
 * a scene recognizable belongs at the sides and top.
 */

const ring = (points: number, radius: number, draw: (x: number, y: number, i: number) => string) =>
  Array.from({ length: points }, (_, i) => {
    const angle = (i / points) * Math.PI * 2 - Math.PI / 2;
    return draw(118 + Math.cos(angle) * radius, 118 + Math.sin(angle) * radius, i);
  }).join("");

const LOBES = 14;
const lobe = 2 * 104 * Math.sin(Math.PI / LOBES) * 0.56;
const round = (value: number) => value.toFixed(2);

const SHAPES = {
  square: "M54 10H182A44 44 0 0 1 226 54V182A44 44 0 0 1 182 226H54A44 44 0 0 1 10 182V54A44 44 0 0 1 54 10Z",
  circle: "M118 8A110 110 0 1 1 118 228A110 110 0 1 1 118 8Z",
  arch: "M18 112A100 102 0 0 1 218 112V204A22 22 0 0 1 196 226H40A22 22 0 0 1 18 204Z",
  blob: "M66 22C100 2 150 4 184 26C222 50 236 96 224 142C213 188 176 228 122 228C66 229 20 202 11 150C2 100 26 46 66 22Z",
  scallop:
    ring(LOBES, 104, (x, y, i) =>
      i ? `A${round(lobe)} ${round(lobe)} 0 0 1 ${round(x)} ${round(y)}` : `M${round(x)} ${round(y)}`,
    ) + `A${round(lobe)} ${round(lobe)} 0 0 1 118 14Z`,
} as const;

interface Backdrop {
  shape: keyof typeof SHAPES;
  /** Tile drawn in a repeating pattern, over `base`. */
  tile?: { size: number; art: ReactNode; turn?: number };
  /** Top and bottom of the background gradient. */
  base: [string, string];
  art?: ReactNode;
}

const each = (values: readonly number[], draw: (value: number, i: number) => ReactNode) =>
  values.map((value, i) => <g key={i}>{draw(value, i)}</g>);

const crate = (x: number, y: number, fruit: string) => (
  <g transform={`translate(${x} ${y})`} stroke="#5b3517" strokeWidth="1.6">
    {each([8, 21, 34, 47], (cx) => <circle cx={cx} cy="-2" r="8.5" fill={fruit} />)}
    {each([15, 28, 41], (cx) => <circle cx={cx} cy="-9" r="8" fill={fruit} />)}
    <path d="M-2 0H57L54 30H1Z" fill="#c58a4b" />
    <path d="M-1 10H56M0 20H55" fill="none" />
  </g>
);

const cloud = (x: number, y: number, scale = 1) => (
  <path
    transform={`translate(${x} ${y}) scale(${scale})`}
    d="M0 16Q-10 16 -9 7Q-7 -1 2 1Q6 -11 18 -8Q27 -6 28 2Q38 1 38 9Q38 16 30 16Z"
    fill="#fffdf4"
    opacity=".94"
  />
);

const shelf = (y: number, colors: readonly string[]) => (
  <g>
    {each([14, 28, 42, 182, 196, 210], (x, i) => (
      <g>
        <rect x={x} y={y - 24} width="11" height="24" rx="3" fill={colors[i % colors.length]} />
        <rect x={x + 3} y={y - 29} width="5" height="6" rx="1.5" fill="#fff3d5" />
        <rect x={x + 1.5} y={y - 15} width="8" height="7" fill="#fff8e6" opacity=".85" />
      </g>
    ))}
    <path d={`M8 ${y}H58V${y + 6}H8ZM178 ${y}H228V${y + 6}H178Z`} fill="#8a5a31" />
  </g>
);

const citrus = (x: number, y: number, flesh: string, rind: string) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r="16" fill={rind} />
    <circle r="13.4" fill="#fff6d8" />
    {each([0, 60, 120, 180, 240, 300], (turn) => (
      <path d="M0 -1.5L5.2 -10.4Q0 -13.6 -5.2 -10.4Z" fill={flesh} transform={`rotate(${turn})`} />
    ))}
  </g>
);

const BACKDROPS: Record<Exclude<BeanBackground, "None" | "Emerald gem">, Backdrop> = {
  "Market stall": {
    shape: "square",
    base: ["#ffeec4", "#f8d899"],
    art: (
      <>
        <path d="M8 172H228V228H8Z" fill="#d9b27c" />
        <path d="M8 172H228M8 192H228M70 172L46 228M166 172L190 228" stroke="#b98d57" strokeWidth="1.6" fill="none" />
        <path d="M22 56V180M214 56V180" stroke="#8a5a31" strokeWidth="7" />
        <path d="M8 8H228V50H8Z" fill="#fff6df" />
        {each([8, 63, 118, 173], (x) => <path d={`M${x} 8H${x + 27.5}V52A13.75 13 0 0 1 ${x} 52Z`} fill="#3f9464" />)}
        {each([35.5, 90.5, 145.5, 200.5], (x) => <path d={`M${x} 50H${x + 27.5}V52A13.75 13 0 0 1 ${x} 52Z`} fill="#fff6df" />)}
        <path d="M8 48H228" stroke="#2c6b47" strokeWidth="2" opacity=".5" />
        {crate(8, 150, "#f39a2d")}
        {crate(173, 150, "#8bb84a")}
      </>
    ),
  },
  "Grocery aisle": {
    shape: "arch",
    base: ["#fff4d8", "#f4dcae"],
    art: (
      <>
        <path d="M8 228L78 158H158L228 228Z" fill="#fbe9c6" />
        <path d="M58 228L94 158M118 228V158M178 228L142 158M44 192H192M66 170H170" stroke="#dcbf8c" strokeWidth="1.5" fill="none" />
        <path d="M8 40H60V200L8 228ZM228 40H176V200L228 228Z" fill="#b97f49" />
        <path d="M8 40H60V200M228 40H176V200" fill="none" stroke="#754a26" strokeWidth="2" />
        {shelf(86, ["#e2654b", "#f0b13c", "#4b9a6a"])}
        {shelf(126, ["#4a86b5", "#e98a4e", "#f3cf5b"])}
        {shelf(166, ["#5fa365", "#c65b7c", "#5e9fc4"])}
      </>
    ),
  },
  Orchard: {
    shape: "circle",
    base: ["#a9dcf0", "#e8f6e4"],
    art: (
      <>
        {cloud(96, 30)}
        <path d="M8 160Q60 128 118 146T228 138V228H8Z" fill="#8fc160" />
        <path d="M8 186Q80 160 150 180T228 174V228H8Z" fill="#6aa648" />
        {each([42, 194], (x) => (
          <g>
            <path d={`M${x} 168V112`} stroke="#7b4d2a" strokeWidth="9" strokeLinecap="round" />
            <path d={`M${x - 34} 100Q${x - 38} 72 ${x - 14} 66Q${x} 42 ${x + 18} 64Q${x + 40} 72 ${x + 34} 100Q${x + 18} 126 ${x} 116Q${x - 22} 126 ${x - 34} 100Z`} fill="#4c8f45" stroke="#2f6431" strokeWidth="2" />
            {each([-19, -4, 14, 22, -14], (dx, i) => <circle cx={x + dx} cy={[86, 68, 78, 98, 104][i]} r="6" fill="#e2503f" stroke="#8f2b22" strokeWidth="1.3" />)}
          </g>
        ))}
      </>
    ),
  },
  "Farm hills": {
    shape: "arch",
    base: ["#ffd694", "#fff0c9"],
    art: (
      <>
        <circle cx="174" cy="66" r="21" fill="#fff7d2" />
        <path d="M18 142Q70 96 128 134T228 118V228H8Z" fill="#a5bd62" />
        <path d="M8 170Q90 136 228 172V228H8Z" fill="#7da24b" />
        {each([20, 58, 98, 138, 178, 216], (x) => <path d={`M118 152Q${(x + 118) / 2} 176 ${x} 228`} fill="none" stroke="#557a35" strokeWidth="3.4" opacity=".75" />)}
        <g stroke="#6b261d" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M30 104L48 88L66 104V134H30Z" fill="#cf4e3d" />
          <path d="M42 134V115H54V134M42 115L54 134M54 115L42 134" fill="#fff3dc" />
        </g>
      </>
    ),
  },
  "Beach day": {
    shape: "blob",
    base: ["#8fdcf0", "#d9f6ef"],
    art: (
      <>
        <circle cx="52" cy="58" r="20" fill="#ffd95e" />
        {cloud(156, 40, 0.9)}
        <path d="M0 122H236V180H0Z" fill="#37a9bd" />
        <path d="M0 138Q14 132 28 138T56 138M176 134Q190 128 204 134T232 134" fill="none" stroke="#c7f4ef" strokeWidth="3" strokeLinecap="round" />
        <path d="M0 168Q60 152 118 164T236 158V236H0Z" fill="#fff4d6" />
        <path d="M0 174Q60 158 118 170T236 164V236H0Z" fill="#f3cf8e" />
        <path d="M196 176L186 100" stroke="#835331" strokeWidth="4" strokeLinecap="round" />
        <path d="M146 116Q148 80 184 76Q220 74 230 106Z" fill="#f06a50" stroke="#7d2e22" strokeWidth="1.8" />
        <path d="M166 113Q168 84 184 76Q198 86 208 109Z" fill="#fff6df" />
      </>
    ),
  },
  "City night": {
    shape: "square",
    base: ["#1f2a5a", "#59508f"],
    art: (
      <>
        <path d="M188 34A20 20 0 1 0 204 66A24 24 0 0 1 188 34Z" fill="#ffeeb0" />
        {each([32, 62, 96, 140, 160, 40, 212], (x, i) => <circle cx={x} cy={[38, 62, 30, 26, 58, 88, 92][i]} r={i % 2 ? 1.7 : 2.5} fill="#fff6d2" />)}
        <path d="M8 118H34V98H64V140H90V226H8ZM228 108H204V126H176V150H150V226H228Z" fill="#171d3f" />
        {each([14, 24, 42, 52], (x, i) => <path d={`M${x} ${i < 2 ? 128 : 110}h5v7h-5zM${x} ${i < 2 ? 148 : 130}h5v7h-5zM${x} 170h5v7h-5z`} fill={i % 2 ? "#ffd36b" : "#7f86bd"} />)}
        {each([184, 194, 210, 219], (x, i) => <path d={`M${x} ${i < 2 ? 138 : 120}h5v7h-5zM${x} ${i < 2 ? 158 : 142}h5v7h-5zM${x} 178h5v7h-5z`} fill={i % 2 ? "#7f86bd" : "#ffd36b"} />)}
        <path d="M8 200H228V228H8Z" fill="#343867" />
      </>
    ),
  },
  "Rainy day": {
    shape: "circle",
    base: ["#7d9bb5", "#c3d5dc"],
    art: (
      <>
        {cloud(26, 58, 1.35)}
        {cloud(148, 48, 1.35)}
        {each([24, 44, 64, 84, 104, 134, 154, 174, 194, 212], (x, i) => (
          <path d={`M${x} ${88 + (i % 3) * 14}l-5 13M${x + 2} ${132 + (i % 4) * 9}l-5 13`} stroke="#e7f6fb" strokeWidth="3" strokeLinecap="round" />
        ))}
        <path d="M8 186H228V228H8Z" fill="#5f7e94" />
        <ellipse cx="118" cy="204" rx="82" ry="12" fill="#a9c6d4" />
      </>
    ),
  },
  Kitchen: {
    shape: "square",
    base: ["#d7ece2", "#c3e0d4"],
    art: (
      <>
        <path d="M8 40H228M8 74H228M8 108H228M8 142H228M42 8V170M80 8V170M118 8V170M156 8V170M194 8V170" stroke="#fffaf0" strokeWidth="3" />
        <path d="M8 56H70V63H8ZM166 56H228V63H166Z" fill="#9a673a" />
        <path d="M24 56V38H42V56Z" fill="#e8694f" />
        <path d="M48 56L45 42H63L60 56Z" fill="#fff6df" stroke="#a8875a" strokeWidth="1.4" />
        <path d="M54 42Q44 34 47 22Q56 26 54 42Q56 28 66 26Q66 38 54 42" fill="#5e9b4d" />
        <path d="M174 63V84M192 63V80M210 63V84" stroke="#6b4a2c" strokeWidth="2.4" />
        <circle cx="174" cy="93" r="10" fill="#47515a" />
        <path d="M186 80H198V96A6 6 0 0 1 186 96Z" fill="#c98a4b" />
        <circle cx="210" cy="93" r="10" fill="#d9764a" />
        <path d="M8 168H228V180H8Z" fill="#fff4de" />
        <path d="M8 180H228V228H8Z" fill="#b57c48" />
      </>
    ),
  },
  Gingham: {
    shape: "scallop",
    base: ["#fff8ea", "#fff1dc"],
    tile: { size: 34, art: <><path d="M0 0H17V34H0Z" fill="#e2574c" opacity=".55" /><path d="M0 0H34V17H0Z" fill="#e2574c" opacity=".55" /></> },
  },
  Citrus: {
    shape: "circle",
    base: ["#ffe9a8", "#ffd987"],
    tile: { size: 76, turn: 12, art: <>{citrus(19, 19, "#f7962f", "#e97a1c")}{citrus(57, 57, "#cfdc4a", "#7fae3a")}</> },
  },
  "Awning stripes": {
    shape: "arch",
    base: ["#fff6df", "#ffeccb"],
    tile: { size: 40, art: <path d="M0 0H20V40H0Z" fill="#3f9d83" /> },
  },
  "Polka dots": {
    shape: "blob",
    base: ["#f7a9b8", "#ee8ea3"],
    tile: { size: 36, turn: 45, art: <circle cx="18" cy="18" r="8" fill="#fff5ea" /> },
  },
  Checkerboard: {
    shape: "square",
    base: ["#f8ecd2", "#f8ecd2"],
    tile: { size: 54, art: <path d="M0 0H27V27H0ZM27 27H54V54H27Z" fill="#8a6bc0" /> },
  },
  Confetti: {
    shape: "circle",
    base: ["#fffaf0", "#fff0da"],
    tile: {
      size: 60,
      turn: 18,
      art: (
        <>
          <rect x="6" y="8" width="13" height="5" rx="2.5" fill="#e8624a" />
          <rect x="38" y="4" width="5" height="13" rx="2.5" fill="#3d9b78" />
          <circle cx="26" cy="30" r="4" fill="#f2b233" />
          <rect x="44" y="34" width="12" height="5" rx="2.5" fill="#7a63c7" />
          <path d="M10 42L18 45L11 51Z" fill="#4a8ed0" />
          <circle cx="36" cy="52" r="3.4" fill="#ee7fa0" />
        </>
      ),
    },
  },
  Sunburst: {
    shape: "scallop",
    base: ["#ffc44d", "#ff9d3c"],
    art: (
      <g fill="#ffe08a">
        {each(Array.from({ length: 12 }, (_, i) => i * 30), (turn) => <path d="M118 118L98 -20H138Z" transform={`rotate(${turn} 118 118)`} />)}
      </g>
    ),
  },
  Butter: { shape: "circle", base: ["#fff0b5", "#f7d774"] },
  Sky: { shape: "blob", base: ["#bfe6f7", "#7fbfe2"] },
  Blush: { shape: "square", base: ["#ffd9d2", "#f5a79e"] },
  Lavender: { shape: "arch", base: ["#e5d9fa", "#b59ce4"] },
  Charcoal: { shape: "circle", base: ["#565d6b", "#262b36"] },
};

export function BeanBackdrop({
  background,
  ns,
}: {
  background: keyof typeof BACKDROPS;
  /** Prefix that keeps ids unique when several avatars share a page. */
  ns: string;
}) {
  const { shape, tile, base, art } = BACKDROPS[background];
  const path = SHAPES[shape];
  const id = (name: string) => `${ns}bg-${name}`;

  return (
    <g>
      <defs>
        <linearGradient id={id("base")} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={base[0]} />
          <stop offset="1" stopColor={base[1]} />
        </linearGradient>
        <clipPath id={id("clip")}><path d={path} /></clipPath>
        {tile && (
          <pattern id={id("tile")} width={tile.size} height={tile.size} patternUnits="userSpaceOnUse" patternTransform={`rotate(${tile.turn ?? 0})`}>
            {tile.art}
          </pattern>
        )}
      </defs>
      <path d={path} fill={`url(#${id("base")})`} />
      <g clipPath={`url(#${id("clip")})`}>
        {tile && <path d="M0 0H236V236H0Z" fill={`url(#${id("tile")})`} />}
        {art}
        <ellipse cx="118" cy="201" rx="70" ry="10" fill="#2b1a0c" opacity=".24" />
        <path d={path} fill="none" stroke="#fffdf2" strokeWidth="9" opacity=".55" />
      </g>
      <path d={path} fill="none" stroke="#4b3524" strokeWidth="2.6" />
    </g>
  );
}
