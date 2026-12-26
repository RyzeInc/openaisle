import type { BadgeGlyph, BadgeState, BadgeTier } from "./BadgeArt";

/** Light, middle and dark of each metal. The rim shows the tier. */
const METALS: Record<BadgeTier, [string, string, string]> = {
  bronze: ["#EDB48C", "#B8734A", "#76411F"],
  silver: ["#F3F5F6", "#A4AAB0", "#666D75"],
  gold: ["#FFE7A0", "#D3A033", "#8A5F10"],
  platinum: ["#F1F9FC", "#A9C2CC", "#5F7E8B"],
};
const LOCKED: [string, string, string] = ["#DEDCD8", "#B4B1AC", "#8B8883"];

const TAG = "M44 5.6Q48 3.4 52 5.6L78 22Q82 24.6 82 29V83Q82 91 74 91H22Q14 91 14 83V29Q14 24.6 18 22Z";
const FIELD = "M45 11.2Q48 9.6 51 11.2L74.5 26Q77 27.8 77 30.6V81.6Q77 86 72.6 86H23.4Q19 86 19 81.6V30.6Q19 27.8 21.5 26Z";
const CREAM = "#F7E9CD";
const GREEN = "#2C9462";

/** One mark per day: rising bars for 3 and 7, a full month of dots for 30. */
function dayMarks(glyph: BadgeGlyph) {
  if (glyph === "streak-30") {
    return Array.from({ length: 30 }, (_, i) => {
      const [column, row] = [i % 6, Math.floor(i / 6)];
      return { x: 27 + column * 6.6, top: 32 + row * 7, bottom: 32 + row * 7, width: 4.8 };
    });
  }
  const days = glyph === "streak-3" ? 3 : 7;
  const gap = days === 3 ? 13 : 6.4;
  return Array.from({ length: days }, (_, i) => {
    const step = i / (days - 1);
    return { x: 46 + (i - (days - 1) / 2) * gap, top: 55 - step * 14, bottom: 70 - step * 8, width: days === 3 ? 7.4 : 4.4 };
  });
}

/** A hard-enamel shelf tag: metal rim, ink field, rivets and corner stripes. */
export function EnamelArt({
  glyph,
  tier,
  state,
  ns,
}: {
  glyph: BadgeGlyph;
  tier: BadgeTier;
  state: BadgeState;
  ns: string;
}) {
  const locked = state === "locked";
  const small = state === "miniature";
  const [light, middle, dark] = locked ? LOCKED : METALS[tier];
  const metal = `url(#${ns}metal)`;
  const marks = dayMarks(glyph);
  // The last stretch is green, so the run reads as climbing to its goal.
  const greenFrom = glyph === "streak-3" ? 2 : glyph === "streak-7" ? 5 : 24;

  return (
    <g>
      <defs>
        <linearGradient id={`${ns}metal`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={light} />
          <stop offset=".38" stopColor={middle} />
          <stop offset=".6" stopColor={light} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <clipPath id={`${ns}field`}><path d={FIELD} /></clipPath>
      </defs>
      <path d={TAG} transform="translate(0 2.4)" fill={dark} />
      <path d={TAG} fill={metal} stroke={dark} strokeWidth="1" />
      <path d={FIELD} fill={locked ? "#A5A29D" : "#1B1F27"} stroke={dark} strokeWidth="1.2" />
      <g clipPath={`url(#${ns}field)`}>
        {!small && (
          <g strokeLinecap="butt">
            <path d="M50 88L79 59V88Z" fill={locked ? "#979490" : dark} opacity=".7" />
            <path d="M46 90L80 56M56 90L80 66M66 90L80 76" stroke={metal} strokeWidth="2.6" />
          </g>
        )}
        <path d="M19 40V30.6Q19 27.8 21.5 26L45 11.2" fill="none" stroke="#FFFFFF" strokeWidth="2.4" opacity=".2" />
      </g>
      <circle cx="48" cy="19" r="4.6" fill={metal} stroke={dark} strokeWidth=".8" />
      <circle cx="48" cy="19" r="2.5" fill="#FFFDF6" />
      {!small && [[71, 32], [25, 80]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.5" fill={metal} stroke={dark} strokeWidth=".7" />)}
      {locked ? (
        <g transform="translate(48 52)">
          <path d="M-7 -3V-9A7 7 0 0 1 7 -9V-3" fill="none" stroke="#E9E7E3" strokeWidth="4.2" />
          <rect x="-12" y="-4" width="24" height="19" rx="3.6" fill="#E9E7E3" />
          <path d="M0 5V9" stroke="#8B8883" strokeWidth="3" />
          <circle cy="4" r="2.7" fill="#8B8883" />
        </g>
      ) : (
        marks.map(({ x, top, bottom, width }, i) => (
          <g key={i}>
            <path d={`M${x} ${top}V${bottom + 0.01}`} stroke={i >= greenFrom ? "#BFE8CF" : "#8C7A5C"} strokeWidth={width + 1.2} />
            <path d={`M${x} ${top}V${bottom + 0.01}`} stroke={i >= greenFrom ? GREEN : CREAM} strokeWidth={width} />
          </g>
        ))
      )}
    </g>
  );
}
