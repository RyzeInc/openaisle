import type { ReactNode } from "react";

import type { BadgeGlyph, BadgeState } from "./BadgeArt";

const INK = "#1D2430";
const CREAM = "#FFF6E3";
const GREEN = "#1F8A5B";
const BLUE = "#3D5FC9";
const VIOLET = "#8558C2";
const AMBER = "#F2A62B";
const CORAL = "#E8694F";

/** Points on alternating radii around the middle of the artboard. */
function star(points: number, outer: number, inner: number) {
  return (
    Array.from({ length: points * 2 }, (_, i) => {
      const angle = (i * Math.PI) / points - Math.PI / 2;
      const radius = i % 2 ? inner : outer;
      return `${i ? "L" : "M"}${(48 + Math.cos(angle) * radius).toFixed(1)} ${(47 + Math.sin(angle) * radius).toFixed(1)}`;
    }).join("") + "Z"
  );
}

function scallops(count: number, radius: number) {
  const bump = (2 * radius * Math.sin(Math.PI / count) * 0.58).toFixed(1);
  const at = (i: number) => {
    const angle = (i * 2 * Math.PI) / count - Math.PI / 2;
    return `${(48 + Math.cos(angle) * radius).toFixed(1)} ${(47 + Math.sin(angle) * radius).toFixed(1)}`;
  };
  return `M${at(0)}${Array.from({ length: count }, (_, i) => `A${bump} ${bump} 0 0 1 ${at(i + 1)}`).join("")}Z`;
}

const TAG = "M-10 -5L-4 -11H8Q10 -11 10 -9V9Q10 11 8 11H-8Q-10 11 -10 9Z";
const PIN = "M0 12Q-10 1 -10 -5A10 10 0 0 1 10 -5Q10 1 0 12Z";

const CHARMS = {
  clover: { color: "#8DB63C", path: "M0 -1C-3 -8 -9 -5 -7 -1C-11 1 -8 7 -3 5C-1 10 5 8 4 4C10 5 10 -2 6 -2C8 -8 2 -9 0 -1Z" },
  star: { color: AMBER, path: "M0 -8L2.4 -2.8L8 -2.3L3.7 1.4L5 7L0 4L-5 7L-3.7 1.4L-8 -2.3L-2.4 -2.8Z" },
  bloom: { color: VIOLET, path: "M0 -8Q4 -8 3.6 -3.6Q8 -4 8 0Q8 4 3.6 3.6Q4 8 0 8Q-4 8 -3.6 3.6Q-8 4 -8 0Q-8 -4 -3.6 -3.6Q-4 -8 0 -8Z" },
  leaf: { color: "#4F9A4A", path: "M-7 7Q-9 -6 7 -8Q8 7 -7 7Z" },
  heart: { color: "#8DB63C", path: "M0 8C-14 -1 -7 -10 0 -4C7 -10 14 -1 0 8Z" },
} as const;

interface Patch {
  shape: string;
  field: string;
  border: string;
  charm: keyof typeof CHARMS;
  charmAt: [number, number];
  art: ReactNode;
}

const PATCHES: Partial<Record<BadgeGlyph, Patch>> = {
  scan: {
    shape: "M17 14H79V24A5 5 0 0 0 79 34V42A5 5 0 0 0 79 52V60A5 5 0 0 0 79 70V80H17V70A5 5 0 0 0 17 60V52A5 5 0 0 0 17 42V34A5 5 0 0 0 17 24Z",
    field: CREAM,
    border: GREEN,
    charm: "clover",
    charmAt: [18, 77],
    art: (
      <>
        <path d="M30 37V29H38M58 29H66V37M66 57V65H58M38 65H30V57" fill="none" stroke={GREEN} strokeWidth="4.4" />
        <path d="M38 38V56M44 38V56M52 38V56M58 38V56" stroke={INK} strokeWidth="3.6" strokeLinecap="butt" />
      </>
    ),
  },
  pioneer: {
    shape: "M15 17Q15 9 22 12L81 40Q90 45 81 50L22 83Q15 86 15 78Z",
    field: BLUE,
    border: "#2A459F",
    charm: "bloom",
    charmAt: [44, 77],
    art: (
      <>
        <path d="M27 26V70" stroke={INK} strokeWidth="5.6" />
        <path d="M27 26V70" stroke={CREAM} strokeWidth="2.6" />
        <path d="M31 28L70 46L54 47L60 53L31 63Z" fill={CREAM} stroke={INK} strokeWidth="2.6" />
        <g transform="translate(43 46) scale(.82)"><path d={PIN} fill={GREEN} /><circle cy="-5" r="3.6" fill={CREAM} /></g>
      </>
    ),
  },
  hunter: {
    shape: star(14, 40, 32),
    field: VIOLET,
    border: "#63399F",
    charm: "leaf",
    charmAt: [18, 76],
    art: (
      <>
        <path d="M58 58L71 71" stroke={INK} strokeWidth="9" />
        <circle cx="45" cy="44" r="19" fill="#E9DDF6" stroke={INK} strokeWidth="4.6" />
        <g transform="translate(45 44) rotate(12)">
          <path d={TAG} fill={AMBER} stroke={INK} strokeWidth="2.4" />
          <circle cx="-4" cy="-5.4" r="1.7" fill={CREAM} />
          <path d="M4 -4Q0 -6 -1.5 -3.4Q-2.4 -.6 1 .2Q4.6 1.2 3.4 4Q1.6 6.4 -2.4 4.4M1 -7V8" fill="none" stroke={INK} strokeWidth="2" />
        </g>
      </>
    ),
  },
  master: {
    shape: "M48 11Q66 17 83 15V45Q83 71 48 84Q13 71 13 45V15Q30 17 48 11Z",
    field: AMBER,
    border: "#C97A12",
    charm: "bloom",
    charmAt: [80, 74],
    art: (
      <>
        <path d="M32 42V62M64 42V62" stroke={INK} strokeWidth="5.4" />
        <path d="M22 42Q36 38 42 26H54Q60 38 74 42Z" fill={INK} stroke={CREAM} strokeWidth="2.4" />
        <circle cx="48" cy="54" r="13" fill={GREEN} stroke={CREAM} strokeWidth="2.6" />
        <path d="M42 54L46.5 58.5L55 49.5" fill="none" stroke={CREAM} strokeWidth="4" />
      </>
    ),
  },
  voice: {
    shape: "M21 13H75Q84 13 84 22V57Q84 66 75 66H53L36 82L37 66H21Q12 66 12 57V22Q12 13 21 13Z",
    field: "#FFD9CC",
    border: CORAL,
    charm: "star",
    charmAt: [74, 74],
    art: (
      <g stroke={INK} strokeWidth="2.8">
        <path d="M37 46L41 57H47L44 45" fill={INK} />
        <path d="M29 33H40V47H29Q26 47 26 44V36Q26 33 29 33Z" fill={CREAM} />
        <path d="M40 33L58 24V56L40 47Z" fill={CORAL} />
        <path d="M65 33L71 29M66 40H73M65 47L71 51" fill="none" strokeWidth="3.4" />
      </g>
    ),
  },
  helpful: {
    shape: "M48 11L83 33V74Q83 81 76 81H20Q13 81 13 74V33Z",
    field: CREAM,
    border: VIOLET,
    charm: "heart",
    charmAt: [80, 77],
    art: (
      <g stroke={INK} strokeWidth="2.6">
        <g transform="translate(48 47) rotate(38) scale(1.12)">
          <path d={TAG} fill={AMBER} />
          <circle cx="-4" cy="-5" r="1.8" fill={CREAM} strokeWidth="1.4" />
        </g>
        <path transform="translate(-5 -3)" d="M18 36L33 33Q42 33 47 39Q48 43 43 43L38 41L42 47Q41 51 36 49L29 46L18 48Z" fill="#C98253" />
        <path transform="translate(5 3)" d="M78 70L64 70Q53 69 48 62Q47 58 52 58L57 60Q52 54 56 52Q59 51 64 56L69 59H78Z" fill="#F0C39A" />
        <path d="M20 32V46M76 61V74" stroke={GREEN} strokeWidth="6" strokeLinecap="butt" />
      </g>
    ),
  },
  early: {
    shape: scallops(12, 35),
    field: "#DDEBB5",
    border: GREEN,
    charm: "star",
    charmAt: [78, 74],
    art: (
      <g stroke={INK} strokeWidth="2.8">
        <path d="M30 62Q48 50 66 62Q60 69 48 69T30 62Z" fill="#8A5631" />
        <path d="M48 58V38" stroke={INK} strokeWidth="6.4" />
        <path d="M48 58V38" stroke="#5FA047" strokeWidth="3" />
        <path d="M47 45Q29 46 27 28Q45 27 47 45Z" fill="#5FA047" />
        <path d="M49 39Q50 22 69 22Q68 40 49 39Z" fill="#8DB63C" />
      </g>
    ),
  },
  stores: {
    shape: "M20 14H76Q79 14 80 17L86 35Q87 42 82 43V76Q82 81 77 81H19Q14 81 14 76V43Q9 42 10 35L16 17Q17 14 20 14Z",
    field: "#CFE4F5",
    border: BLUE,
    charm: "leaf",
    charmAt: [80, 77],
    art: (
      <>
        <path d="M21 22H75L79 36H17Z" fill={CREAM} />
        <path d="M21 22H32L30 36H17ZM43 22H53V36H42ZM64 22H75L79 36H66Z" fill={CORAL} />
        <path d="M21 22H75L79 36H17Z" fill="none" stroke={INK} strokeWidth="2.6" />
        {[30, 48, 66].map((x, i) => (
          <g key={x} transform={`translate(${x} ${i === 1 ? 57 : 60}) scale(${i === 1 ? 1 : 0.74})`}>
            <path d={PIN} fill={[GREEN, AMBER, VIOLET][i]} stroke={INK} strokeWidth="2.6" />
            <circle cy="-5" r="3.4" fill={CREAM} />
          </g>
        ))}
      </>
    ),
  },
};

/** An embroidered patch: sticker edge, thread border, felt field and a small charm. */
export function PatchArt({ glyph, state }: { glyph: BadgeGlyph; state: BadgeState }) {
  const patch = PATCHES[glyph] ?? PATCHES.scan!;
  const locked = state === "locked";
  const small = state === "miniature";
  const border = locked ? "#A6A39D" : patch.border;
  const charm = CHARMS[patch.charm];

  return (
    <g>
      <path d={patch.shape} transform="translate(0 2)" fill="#5B4630" stroke="#5B4630" strokeWidth="12" opacity=".2" />
      <path d={patch.shape} fill="#D9C8A8" stroke="#D9C8A8" strokeWidth="13" />
      <path d={patch.shape} fill={CREAM} stroke={CREAM} strokeWidth="11.4" />
      <path d={patch.shape} fill={locked ? "#CFCCC6" : patch.field} stroke={border} strokeWidth="5.6" />
      {!small && (
        <>
          {/* Threads across the border, then a running stitch inside it. */}
          <path d={patch.shape} fill="none" stroke="#FFFFFF" strokeWidth="5" strokeDasharray=".7 1.5" strokeLinecap="butt" opacity=".3" />
          <path d={patch.shape} transform="translate(6.7 6.6) scale(.86)" fill="none" stroke={patch.field === CREAM || locked ? "#B9A888" : CREAM} strokeWidth="1.1" strokeDasharray="3 2.2" opacity=".85" />
        </>
      )}
      {locked ? <Padlock /> : patch.art}
      {!small && !locked && (
        <g transform={`translate(${patch.charmAt.join(" ")})`}>
          <path d={charm.path} fill="#D9C8A8" stroke="#D9C8A8" strokeWidth="6" />
          <path d={charm.path} fill={CREAM} stroke={CREAM} strokeWidth="4.6" />
          <path d={charm.path} fill={charm.color} />
          <circle r="1.7" fill={CREAM} opacity=".85" />
        </g>
      )}
    </g>
  );
}

function Padlock() {
  return (
    <g transform="translate(47 47)">
      <path d="M-7.5 -3V-9A7.5 7.5 0 0 1 7.5 -9V-3" fill="none" stroke="#6A6863" strokeWidth="4.4" />
      <rect x="-12.5" y="-4" width="25" height="20" rx="4" fill="#6A6863" />
      <path d="M0 5V9.5" stroke="#E9E6DF" strokeWidth="3" />
      <circle cy="4" r="2.8" fill="#E9E6DF" />
    </g>
  );
}
