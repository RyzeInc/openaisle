/**
 * The drawn groceries. Plain SVG groups, so a scene can place several inside
 * one drawing; <Art> wraps a single one to stand on its own.
 */

import type { CSSProperties, ReactNode } from "react";

const DARK = "#221530";

export function Art({
  box,
  label,
  className = "",
  style,
  children,
}: {
  /** viewBox */
  box: string;
  /** Leave out when the words beside the drawing already say what it is. */
  label?: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox={box}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      className={`block overflow-visible ${className}`}
      style={style}
    >
      {children}
    </svg>
  );
}

export const GRAPE_COLORS = {
  purple: ["#6b3f8f", "#7c4ba3", "#8b59b4", "#5d357f"],
  red: ["#a93a57", "#bd4a68", "#cc5d79", "#96304c"],
  green: ["#9db84d", "#aec85f", "#bdd473", "#8ba53e"],
} as const;

/** [how many, y], top row first. */
const ROWS = [[4, 66], [5, 94], [4, 122], [3, 150], [2, 177], [1, 203]] as const;
const BERRIES = ROWS.flatMap(([count, y]) =>
  Array.from({ length: count }, (_, i) => ({ x: 100 + (i - (count - 1) / 2) * 34, y, i })),
);

export type Mood = "happy" | "plain" | "shocked";

const MOUTHS: Record<Mood, ReactNode> = {
  happy: <path d="M84 124 q16 18 32 0" fill="none" stroke={DARK} strokeWidth="5" strokeLinecap="round" />,
  plain: <path d="M86 130 h28" stroke={DARK} strokeWidth="5" strokeLinecap="round" />,
  shocked: (
    <>
      <ellipse cx="100" cy="132" rx="9" ry="11" fill={DARK} />
      <path d="M66 82 l16 5 M134 82 l-16 5" stroke={DARK} strokeWidth="4.5" strokeLinecap="round" />
    </>
  ),
};

const ARMS: Record<Mood, string> = {
  happy: "M28 100 C4 92 -4 70 2 50 M172 100 C196 92 204 70 198 50",
  plain: "M30 104 C8 112 4 128 8 146 M170 104 C192 112 196 128 192 146",
  shocked: "M30 104 C4 100 0 84 26 78 M170 104 C196 100 200 84 174 78",
};

export function Grapes({
  color = "purple",
  mood,
}: {
  color?: keyof typeof GRAPE_COLORS;
  /** Gives the bunch a face, arms and legs. */
  mood?: Mood;
}) {
  const shades = GRAPE_COLORS[color];

  return (
    <g>
      {mood && (
        <path
          d={`M88 214 V252 h-12 M112 214 V252 h12 ${ARMS[mood]}`}
          fill="none"
          stroke={DARK}
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      <path d="M100 50 C98 34 104 22 114 10" fill="none" stroke="#7a5a3a" strokeWidth="7" strokeLinecap="round" />
      <path d="M104 38 C120 8 158 8 176 24 C162 46 128 54 104 38 Z" fill="#5f9b57" />
      <path d="M110 37 C130 27 148 24 168 25" stroke="#48803f" strokeWidth="2.5" fill="none" />
      {BERRIES.map(({ x, y, i }, k) => (
        <g key={k}>
          <circle cx={x} cy={y} r="20.5" fill={shades[(k * 7 + i) % 4]} />
          <path
            d={`M${x - 12} ${y - 4} a13 13 0 0 1 9 -9`}
            fill="none"
            stroke="#fff"
            strokeOpacity=".5"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
        </g>
      ))}
      {mood && (
        <>
          <circle cx="80" cy="104" r="12" fill="#fff" />
          <circle cx="120" cy="104" r="12" fill="#fff" />
          <circle cx="82" cy="106" r="6" fill={DARK} />
          <circle cx="122" cy="106" r="6" fill={DARK} />
          {MOUTHS[mood]}
        </>
      )}
    </g>
  );
}

export function Milk({ color = "#3b74c4" }: { color?: string }) {
  return (
    <g>
      <path d="M62 34 h46 v18 c0 16 38 22 38 60 v96 a14 14 0 0 1 -14 14 H38 a14 14 0 0 1 -14 -14 V112 c0 -38 38 -44 38 -60 Z" fill="#fbfdfe" stroke="#aebfcb" strokeWidth="2.5" />
      <path d="M24 118 V208 a14 14 0 0 0 14 14 H132 a14 14 0 0 0 14 -14 V200 H54 C40 200 38 180 38 160 V88 C28 96 24 106 24 118 Z" fill="#d8e4ec" />
      <path d="M116 84 c16 8 20 18 20 34 v34 h-15 v-32 c0 -14 -4 -20 -14 -26 Z" fill="#b7cad7" />
      <rect x="58" y="14" width="54" height="24" rx="5" fill={color} />
      <rect x="24" y="142" width="80" height="50" fill={color} />
      <path d="M40 158 h48 M40 174 h32" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
    </g>
  );
}

export function Eggs() {
  return (
    <g>
      {[30, 68, 106, 144].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="62" rx="19" ry="26" fill="#f3dcc2" />
          <path d={`M${x - 9} 52 q3 -10 10 -11`} stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      ))}
      <path d="M4 68 H170 L160 116 a8 8 0 0 1 -8 6 H22 a8 8 0 0 1 -8 -6 Z" fill="#8fa3a0" />
      <path d="M4 68 H170 L168 80 H6 Z" fill="#a9bab7" />
      <path d="M49 80 v42 M87 80 v42 M125 80 v42" stroke="#7a8f8c" strokeWidth="4" />
    </g>
  );
}

export function Bread() {
  return (
    <g>
      <path d="M16 52 C2 20 40 8 66 14 H140 C176 10 184 44 168 56 V118 a8 8 0 0 1 -8 8 H24 a8 8 0 0 1 -8 -8 Z" fill="#c98545" />
      <path d="M16 52 C2 20 40 8 58 20 C74 32 66 50 60 56 V126 H24 a8 8 0 0 1 -8 -8 Z" fill="#f0d2a0" />
      <path d="M92 24 l14 24 M122 24 l14 24" stroke="#a66730" strokeWidth="6" strokeLinecap="round" />
    </g>
  );
}

export function Bananas() {
  return (
    <g>
      <path d="M40 14 C30 70 60 120 150 122 C158 118 158 110 152 106 C104 98 72 66 60 12 Z" fill="#f2c230" />
      <path d="M52 12 C64 62 100 92 162 92 C168 88 166 80 160 78 C116 72 86 48 70 8 Z" fill="#ffd84f" />
      <path d="M40 14 C36 6 42 -4 54 -6 L64 -4 C70 0 72 4 70 10 Z" fill="#7b6a2a" />
    </g>
  );
}

export function Juice() {
  return (
    <g>
      <path d="M14 54 L34 22 H92 L112 54 V186 H14 Z" fill="#f28a2e" />
      <path d="M34 22 V6 H92 V22 Z" fill="#fff" />
      <path d="M14 54 L34 22 H92 L112 54 Z" fill="#ffb066" />
      <circle cx="63" cy="118" r="33" fill="#fff3df" />
      <circle cx="63" cy="118" r="25" fill="#ffc15a" />
      <path d="M63 93 v50 M38 118 h50 M45 100 l36 36 M81 100 l-36 36" stroke="#fff3df" strokeWidth="3.5" />
    </g>
  );
}

export function Apple() {
  return (
    <g>
      <path d="M60 34 C36 14 4 30 8 70 C12 108 38 126 60 112 C82 126 108 108 112 70 C116 30 84 14 60 34 Z" fill="#cf3f3f" />
      <path d="M24 58 C24 44 32 38 40 38" stroke="#fff" strokeOpacity=".65" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M60 34 C60 20 64 12 70 6" stroke="#6d4a30" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M66 20 C76 4 94 4 102 10 C94 26 78 28 66 20 Z" fill="#5f9b57" />
    </g>
  );
}
