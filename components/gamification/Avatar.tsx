"use client";

import { useId, type CSSProperties, type ReactNode } from "react";

/**
 * Code-native art for OpenAisle's layered "Aisle Scout" identity token.
 *
 * Layer order is intentionally fixed:
 * background → base character → frame → accessory → effect.
 *
 * Keep new cosmetics inside one of those layers so avatars compose predictably.
 */

export const COSMETIC_SLUGS = [
  "frame_basic",
  "bg_cream",
  "bg_mint",
  "frame_bronze",
  "frame_silver",
  "frame_gold",
  "effect_sparkle",
  "accessory_fire",
  "effect_glow",
  "bg_gradient_sunset",
  "bg_gradient_ocean",
  "accessory_crown",
] as const;

export type CosmeticSlug = (typeof COSMETIC_SLUGS)[number];
export type CosmeticType = "background" | "frame" | "accessory" | "effect";
export type CosmeticTier = "common" | "rare" | "epic" | "legendary";
export type CosmeticLayer = 0 | 2 | 3 | 4;

export interface CosmeticArtMetadata {
  readonly slug: CosmeticSlug;
  readonly name: string;
  readonly shortName: string;
  readonly description: string;
  readonly type: CosmeticType;
  readonly tier: CosmeticTier;
  /** The base Aisle Scout always occupies layer 1. */
  readonly layer: CosmeticLayer;
  /** Useful for selection controls and non-SVG fallbacks. */
  readonly swatch: readonly [string, string];
}

export const COSMETIC_ART_REGISTRY = {
  frame_basic: {
    slug: "frame_basic",
    name: "Basic Frame",
    shortName: "Basic",
    description: "A crisp ink ring that keeps the Aisle Scout easy to read.",
    type: "frame",
    tier: "common",
    layer: 2,
    swatch: ["#3C3A36", "#F8F1E5"],
  },
  bg_cream: {
    slug: "bg_cream",
    name: "Cream Background",
    shortName: "Cream",
    description: "A warm paper-cream field inspired by neighborhood grocers.",
    type: "background",
    tier: "common",
    layer: 0,
    swatch: ["#FFF9EF", "#EEDFC8"],
  },
  bg_mint: {
    slug: "bg_mint",
    name: "Mint Background",
    shortName: "Mint",
    description: "A fresh mint field with a subtle produce-label halo.",
    type: "background",
    tier: "common",
    layer: 0,
    swatch: ["#E5F8EC", "#9FD8B5"],
  },
  frame_bronze: {
    slug: "frame_bronze",
    name: "Bronze Frame",
    shortName: "Bronze",
    description: "A warm, riveted bronze rim earned by starting to contribute.",
    type: "frame",
    tier: "rare",
    layer: 2,
    swatch: ["#F1B978", "#8D4F2D"],
  },
  frame_silver: {
    slug: "frame_silver",
    name: "Silver Frame",
    shortName: "Silver",
    description: "A cool double-rimmed silver frame with aisle-marker notches.",
    type: "frame",
    tier: "rare",
    layer: 2,
    swatch: ["#F5F8FA", "#7D8A91"],
  },
  frame_gold: {
    slug: "frame_gold",
    name: "Gold Frame",
    shortName: "Gold",
    description: "A celebratory gold rim with four small contribution rays.",
    type: "frame",
    tier: "epic",
    layer: 2,
    swatch: ["#FFE58A", "#B66B08"],
  },
  effect_sparkle: {
    slug: "effect_sparkle",
    name: "Sparkle Effect",
    shortName: "Sparkle",
    description: "Clean four-point glints that remain distinct at small sizes.",
    type: "effect",
    tier: "epic",
    layer: 4,
    swatch: ["#FFF3A6", "#7C5CFC"],
  },
  accessory_fire: {
    slug: "accessory_fire",
    name: "Fire Streak",
    shortName: "Fire",
    description: "A compact flame pin celebrating an active contribution streak.",
    type: "accessory",
    tier: "rare",
    layer: 3,
    swatch: ["#FFB21C", "#E84D2A"],
  },
  effect_glow: {
    slug: "effect_glow",
    name: "Achievement Glow",
    shortName: "Glow",
    description: "A warm double halo around the full identity token.",
    type: "effect",
    tier: "epic",
    layer: 4,
    swatch: ["#FFE08A", "#F29D49"],
  },
  bg_gradient_sunset: {
    slug: "bg_gradient_sunset",
    name: "Sunset Gradient",
    shortName: "Sunset",
    description: "A peach-to-violet evening gradient with a shelf-line horizon.",
    type: "background",
    tier: "rare",
    layer: 0,
    swatch: ["#FFCA7A", "#B56EDB"],
  },
  bg_gradient_ocean: {
    slug: "bg_gradient_ocean",
    name: "Ocean Gradient",
    shortName: "Ocean",
    description: "A sea-glass blue gradient with two simple rolling waves.",
    type: "background",
    tier: "rare",
    layer: 0,
    swatch: ["#95E5D5", "#3B78D8"],
  },
  accessory_crown: {
    slug: "accessory_crown",
    name: "Golden Crown",
    shortName: "Crown",
    description: "A bold three-point crown for standout community contributors.",
    type: "accessory",
    tier: "legendary",
    layer: 3,
    swatch: ["#FFE36E", "#C77808"],
  },
} as const satisfies Record<CosmeticSlug, CosmeticArtMetadata>;

const COSMETIC_SLUG_SET = new Set<string>(COSMETIC_SLUGS);

export function isCosmeticSlug(value: string): value is CosmeticSlug {
  return COSMETIC_SLUG_SET.has(value);
}

interface ResolvedCosmetics {
  background: CosmeticSlug;
  frame: CosmeticSlug;
  accessory?: CosmeticSlug;
  effect?: CosmeticSlug;
}

/**
 * Unknown slugs are ignored so a stale client can safely render newer server data.
 * When multiple cosmetics of one type are supplied, the last equipped item wins.
 */
export function resolveAvatarCosmetics(
  equippedCosmetics: readonly string[] = [],
): ResolvedCosmetics {
  const resolved: ResolvedCosmetics = {
    background: "bg_cream",
    frame: "frame_basic",
  };

  for (const slug of equippedCosmetics) {
    if (!isCosmeticSlug(slug)) continue;

    const cosmetic = COSMETIC_ART_REGISTRY[slug];
    if (cosmetic.type === "background") resolved.background = slug;
    if (cosmetic.type === "frame") resolved.frame = slug;
    if (cosmetic.type === "accessory") resolved.accessory = slug;
    if (cosmetic.type === "effect") resolved.effect = slug;
  }

  return resolved;
}

export type AvatarState = "default" | "featured" | "locked";

export interface AvatarProps {
  screenName: string;
  avatarId: string;
  equippedCosmetics?: readonly string[];
  size?: number | string;
  className?: string;
  style?: CSSProperties;
  state?: AvatarState;
  celebrating?: boolean;
  ariaLabel?: string;
}

interface ArtIds {
  sunset: string;
  ocean: string;
  bronze: string;
  silver: string;
  gold: string;
  glow: string;
}

const SCOUT_PALETTES = [
  { body: "#F4C66F", shade: "#DEA84D", scarf: "#207A63", patch: "#FFF4D8" },
  { body: "#E8B7A7", shade: "#CC8F7E", scarf: "#5367C8", patch: "#FFF0DF" },
  { body: "#AFD9B8", shade: "#7EBB91", scarf: "#C9553B", patch: "#F5F1CF" },
  { body: "#B7D1E9", shade: "#88AFD2", scarf: "#8258A8", patch: "#FFF1C7" },
] as const;

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function firstInitial(screenName: string): string {
  const firstCharacter = Array.from(screenName.trim())[0];
  return firstCharacter ? firstCharacter.toLocaleUpperCase() : "?";
}

function BackgroundLayer({
  slug,
  ids,
}: {
  slug: CosmeticSlug;
  ids: ArtIds;
}) {
  if (slug === "bg_mint") {
    return (
      <g data-avatar-layer="background">
        <circle cx="50" cy="50" r="46" fill="#DDF5E7" />
        <circle cx="50" cy="50" r="35" fill="none" stroke="#B2E2C3" strokeWidth="2" />
        <path d="M13 67 Q50 56 87 67" fill="none" stroke="#9FD4B4" strokeWidth="3" opacity=".65" />
      </g>
    );
  }

  if (slug === "bg_gradient_sunset") {
    return (
      <g data-avatar-layer="background">
        <circle cx="50" cy="50" r="46" fill={`url(#${ids.sunset})`} />
        <circle cx="72" cy="27" r="10" fill="#FFE39B" opacity=".76" />
        <path d="M8 66 Q33 57 51 65 T92 63 V96 H8Z" fill="#8C5D9E" opacity=".22" />
        <path d="M8 71 H92" stroke="#FFF0CE" strokeWidth="2" opacity=".58" />
      </g>
    );
  }

  if (slug === "bg_gradient_ocean") {
    return (
      <g data-avatar-layer="background">
        <circle cx="50" cy="50" r="46" fill={`url(#${ids.ocean})`} />
        <path d="M6 66 Q22 56 38 66 T70 66 T94 63 V96 H6Z" fill="#2A68B7" opacity=".34" />
        <path d="M7 73 Q23 63 39 73 T71 73 T94 70" fill="none" stroke="#CBFFF1" strokeWidth="3" opacity=".72" />
      </g>
    );
  }

  return (
    <g data-avatar-layer="background">
      <circle cx="50" cy="50" r="46" fill="#FFF8EC" />
      <path d="M8 69 H92" stroke="#EBDDC7" strokeWidth="3" />
      <path d="M14 63 H86" stroke="#F2E7D6" strokeWidth="2" />
      <circle cx="24" cy="24" r="3" fill="#E9D6B8" opacity=".7" />
    </g>
  );
}

function BaseScoutLayer({
  paletteIndex,
  initial,
}: {
  paletteIndex: number;
  initial: string;
}) {
  const palette = SCOUT_PALETTES[paletteIndex % SCOUT_PALETTES.length];

  return (
    <g data-avatar-layer="base">
      <ellipse cx="50" cy="82" rx="24" ry="5" fill="#302D29" opacity=".16" />

      {/* The handles read as a grocery tote, even at the 32 px leaderboard size. */}
      <path
        d="M35 43 C35 27 65 27 65 43"
        fill="none"
        stroke="#37332E"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M35 42 C35 31 65 31 65 42"
        fill="none"
        stroke="#FFF4D8"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Rounded tote body. */}
      <path
        d="M25 42 Q25 37 31 37 H69 Q75 37 75 42 L73 75 Q72.5 83 64 84 H36 Q27.5 83 27 75Z"
        fill={palette.body}
        stroke="#37332E"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d="M28 44 H72"
        fill="none"
        stroke={palette.shade}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M29 69 Q50 77 71 69 L70.5 76 Q69.5 81 63 82 H37 Q30.5 81 29.5 76Z"
        fill={palette.shade}
        opacity=".58"
      />

      {/* Friendly face, deliberately oversized for 32–40 px use. */}
      <circle cx="40.5" cy="54" r="3.2" fill="#37332E" />
      <circle cx="59.5" cy="54" r="3.2" fill="#37332E" />
      <circle cx="39.6" cy="53.1" r=".9" fill="#FFFFFF" />
      <circle cx="58.6" cy="53.1" r=".9" fill="#FFFFFF" />
      <path
        d="M43 60 Q50 66 57 60"
        fill="none"
        stroke="#37332E"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      {/* Scout neckerchief and identity patch. */}
      <path
        d="M35 67 Q50 73 65 67 L59 76 L50 71 L41 76Z"
        fill={palette.scarf}
        stroke="#37332E"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="50" cy="70.5" r="5.2" fill={palette.patch} stroke="#37332E" strokeWidth="1.8" />
      <text
        x="50"
        y="73.2"
        fill="#37332E"
        fontFamily="ui-rounded, system-ui, -apple-system, sans-serif"
        fontSize="7.4"
        fontWeight="800"
        textAnchor="middle"
      >
        {initial}
      </text>
    </g>
  );
}

function FrameLayer({ slug, ids }: { slug: CosmeticSlug; ids: ArtIds }) {
  if (slug === "frame_bronze") {
    return (
      <g data-avatar-layer="frame">
        <circle cx="50" cy="50" r="46" fill="none" stroke={`url(#${ids.bronze})`} strokeWidth="5.5" />
        <circle cx="50" cy="50" r="41.8" fill="none" stroke="#FFE0B1" strokeWidth="1.1" opacity=".72" />
        {[0, 90, 180, 270].map((rotation) => (
          <circle
            key={rotation}
            cx="50"
            cy="5.6"
            r="1.8"
            fill="#FFE0B1"
            stroke="#754226"
            strokeWidth=".8"
            transform={`rotate(${rotation} 50 50)`}
          />
        ))}
      </g>
    );
  }

  if (slug === "frame_silver") {
    return (
      <g data-avatar-layer="frame">
        <circle cx="50" cy="50" r="46" fill="none" stroke={`url(#${ids.silver})`} strokeWidth="5.5" />
        <circle cx="50" cy="50" r="41.5" fill="none" stroke="#F8FCFF" strokeWidth="1.3" opacity=".76" />
        {[0, 90, 180, 270].map((rotation) => (
          <path
            key={rotation}
            d="M46 5.7 H54"
            stroke="#65747C"
            strokeWidth="2"
            strokeLinecap="round"
            transform={`rotate(${rotation} 50 50)`}
          />
        ))}
      </g>
    );
  }

  if (slug === "frame_gold") {
    return (
      <g data-avatar-layer="frame">
        <circle cx="50" cy="50" r="46" fill="none" stroke={`url(#${ids.gold})`} strokeWidth="6" />
        <circle cx="50" cy="50" r="41.3" fill="none" stroke="#FFF2A8" strokeWidth="1.4" opacity=".86" />
        {[0, 90, 180, 270].map((rotation) => (
          <path
            key={rotation}
            d="M50 2.5 L52.2 6.4 L50 10.3 L47.8 6.4Z"
            fill="#FFF0A0"
            stroke="#A86008"
            strokeWidth=".8"
            transform={`rotate(${rotation} 50 50)`}
          />
        ))}
      </g>
    );
  }

  return (
    <g data-avatar-layer="frame">
      <circle cx="50" cy="50" r="46" fill="none" stroke="#3C3934" strokeWidth="3" />
      <circle cx="50" cy="50" r="42.8" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity=".68" />
    </g>
  );
}

function AccessoryLayer({ slug }: { slug?: CosmeticSlug }) {
  if (slug === "accessory_fire") {
    return (
      <g data-avatar-layer="accessory">
        <circle cx="77" cy="73" r="11.2" fill="#FFF2D2" stroke="#37332E" strokeWidth="2.4" />
        <path
          d="M77.5 81 C70 78.8 69.4 73.4 73.2 69.3 C75.1 67.2 75.4 64.8 74.8 62.5 C80.5 65.2 84 69.8 83.2 74.6 C82.7 78 80.5 80.2 77.5 81Z"
          fill="#EB552D"
          stroke="#37332E"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M77.2 78 C74.4 76.4 74.8 73.8 77.5 70.8 C80.2 73.4 80.7 76.3 77.2 78Z"
          fill="#FFD34F"
        />
      </g>
    );
  }

  if (slug === "accessory_crown") {
    return (
      <g data-avatar-layer="accessory">
        <path
          d="M34 29 L31 16 L41 22 L50 11 L59 22 L69 16 L66 30Z"
          fill="#FFD95E"
          stroke="#37332E"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M35 26 H65 L64.2 31 H35.8Z" fill="#E7A91E" stroke="#37332E" strokeWidth="2" />
        <circle cx="50" cy="23.5" r="2.2" fill="#FFF3A7" />
      </g>
    );
  }

  return null;
}

function FourPointSparkle({
  x,
  y,
  scale = 1,
  fill = "#FFF2A1",
}: {
  x: number;
  y: number;
  scale?: number;
  fill?: string;
}) {
  return (
    <path
      d="M0 -6 C1 -2 2 -1 6 0 C2 1 1 2 0 6 C-1 2 -2 1 -6 0 C-2 -1 -1 -2 0 -6Z"
      fill={fill}
      stroke="#4B3C69"
      strokeWidth="1.2"
      strokeLinejoin="round"
      transform={`translate(${x} ${y}) scale(${scale})`}
    />
  );
}

function EffectLayer({
  slug,
  ids,
}: {
  slug?: CosmeticSlug;
  ids: ArtIds;
}) {
  if (slug === "effect_sparkle") {
    return (
      <g data-avatar-layer="effect">
        <FourPointSparkle x={18} y={27} scale={0.82} />
        <FourPointSparkle x={81} y={38} scale={0.58} fill="#FFFFFF" />
        <FourPointSparkle x={20} y={74} scale={0.42} fill="#DCCEFF" />
        <circle cx="79" cy="24" r="2.1" fill="#7C5CFC" stroke="#FFFFFF" strokeWidth="1" />
      </g>
    );
  }

  if (slug === "effect_glow") {
    return (
      <g data-avatar-layer="effect" filter={`url(#${ids.glow})`}>
        <circle cx="50" cy="50" r="44" fill="none" stroke="#FFD36B" strokeWidth="3" opacity=".88" />
        <circle cx="50" cy="50" r="39.8" fill="none" stroke="#FFF1AE" strokeWidth="1.4" opacity=".9" />
      </g>
    );
  }

  return null;
}

function CelebrationLayer({ active }: { active: boolean }) {
  if (!active) return null;

  const confetti = [
    { d: "M12 19 L18 23", color: "#F06449", delay: "0s" },
    { d: "M83 17 L88 11", color: "#5E72D8", delay: ".12s" },
    { d: "M8 52 L15 51", color: "#F4B72F", delay: ".24s" },
    { d: "M85 58 L93 61", color: "#228A6C", delay: ".36s" },
    { d: "M20 88 L24 82", color: "#8F5CC2", delay: ".48s" },
    { d: "M78 87 L84 82", color: "#F06449", delay: ".6s" },
  ] as const;

  return (
    <g data-avatar-layer="celebration" aria-hidden="true">
      {confetti.map(({ d, color, delay }) => (
        <path key={d} d={d} stroke={color} strokeWidth="3" strokeLinecap="round">
          <animate
            attributeName="opacity"
            values="1;.35;1"
            dur="1.2s"
            begin={delay}
            repeatCount="indefinite"
          />
        </path>
      ))}
      <circle cx="12" cy="35" r="2.2" fill="#7C5CFC" />
      <circle cx="89" cy="37" r="2.2" fill="#F4B72F" />
    </g>
  );
}

function LockedLayer() {
  return (
    <g data-avatar-layer="locked">
      <circle cx="50" cy="50" r="44.5" fill="#F8F7F3" opacity=".78" />
      <rect x="38" y="47" width="24" height="20" rx="5" fill="#4A4946" />
      <path
        d="M43 48 V42 C43 32.5 57 32.5 57 42 V48"
        fill="none"
        stroke="#4A4946"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="50" cy="56" r="2.8" fill="#FFFFFF" />
      <path d="M50 58 V62" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  );
}

function FeaturedLayer() {
  return (
    <g data-avatar-layer="featured" aria-hidden="true">
      <circle cx="50" cy="50" r="48" fill="none" stroke="#6C47FF" strokeWidth="2.6" />
      <path d="M50 0 L52 4 L50 8 L48 4Z" fill="#6C47FF" />
    </g>
  );
}

function SvgDefinitions({ ids }: { ids: ArtIds }) {
  return (
    <defs>
      <linearGradient id={ids.sunset} x1="18" y1="15" x2="82" y2="88" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFD475" />
        <stop offset=".48" stopColor="#F59B7D" />
        <stop offset="1" stopColor="#A767CE" />
      </linearGradient>
      <linearGradient id={ids.ocean} x1="17" y1="12" x2="80" y2="91" gradientUnits="userSpaceOnUse">
        <stop stopColor="#A6F1D8" />
        <stop offset=".5" stopColor="#58BFD0" />
        <stop offset="1" stopColor="#386AC1" />
      </linearGradient>
      <linearGradient id={ids.bronze} x1="15" y1="10" x2="82" y2="90" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFE1AD" />
        <stop offset=".28" stopColor="#C87A43" />
        <stop offset=".68" stopColor="#7C4328" />
        <stop offset="1" stopColor="#E6A365" />
      </linearGradient>
      <linearGradient id={ids.silver} x1="16" y1="9" x2="82" y2="92" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFFFFF" />
        <stop offset=".3" stopColor="#9CAAB1" />
        <stop offset=".66" stopColor="#66747C" />
        <stop offset="1" stopColor="#ECF2F5" />
      </linearGradient>
      <linearGradient id={ids.gold} x1="15" y1="8" x2="84" y2="91" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFF4A8" />
        <stop offset=".28" stopColor="#F7C83E" />
        <stop offset=".67" stopColor="#A95E08" />
        <stop offset="1" stopColor="#FFD95D" />
      </linearGradient>
      <filter id={ids.glow} x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="2.2" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
}

export function Avatar({
  screenName,
  avatarId,
  equippedCosmetics = [],
  size = 64,
  className,
  style,
  state = "default",
  celebrating = false,
  ariaLabel,
}: AvatarProps) {
  const reactId = useId().replaceAll(":", "");
  const ids: ArtIds = {
    sunset: `avatar-sunset-${reactId}`,
    ocean: `avatar-ocean-${reactId}`,
    bronze: `avatar-bronze-${reactId}`,
    silver: `avatar-silver-${reactId}`,
    gold: `avatar-gold-${reactId}`,
    glow: `avatar-glow-${reactId}`,
  };
  const cosmetics = resolveAvatarCosmetics(equippedCosmetics);
  const identitySeed = `${avatarId || "default"}:${screenName || "aisle-scout"}`;
  const paletteIndex = hashString(identitySeed) % SCOUT_PALETTES.length;
  const titleId = `avatar-title-${reactId}`;
  const displayName = screenName.trim() || "OpenAisle member";
  const label =
    ariaLabel ??
    `${displayName}'s Aisle Scout avatar${state === "locked" ? ", locked" : ""}`;

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      style={{ display: "block", flexShrink: 0, ...style }}
      role="img"
      aria-labelledby={titleId}
      focusable="false"
      preserveAspectRatio="xMidYMid meet"
    >
      <title id={titleId}>{label}</title>
      <SvgDefinitions ids={ids} />
      <g opacity={state === "locked" ? 0.58 : 1}>
        <BackgroundLayer slug={cosmetics.background} ids={ids} />
        <BaseScoutLayer paletteIndex={paletteIndex} initial={firstInitial(displayName)} />
        <FrameLayer slug={cosmetics.frame} ids={ids} />
        <AccessoryLayer slug={cosmetics.accessory} />
        <EffectLayer slug={cosmetics.effect} ids={ids} />
        <CelebrationLayer active={celebrating && state !== "locked"} />
        {state === "featured" ? <FeaturedLayer /> : null}
      </g>
      {state === "locked" ? <LockedLayer /> : null}
    </svg>
  );
}

export interface CosmeticPreviewProps {
  slug: CosmeticSlug;
  screenName?: string;
  avatarId?: string;
  size?: number | string;
  className?: string;
  style?: CSSProperties;
  locked?: boolean;
  selected?: boolean;
  celebrating?: boolean;
}

function previewCosmetics(slug: CosmeticSlug): readonly CosmeticSlug[] {
  const type = COSMETIC_ART_REGISTRY[slug].type;
  if (type === "background") return [slug, "frame_basic"];
  if (type === "frame") return ["bg_cream", slug];
  return ["bg_cream", "frame_basic", slug];
}

/**
 * A self-contained catalog thumbnail that previews one cosmetic on the same
 * production avatar used everywhere else in the app.
 */
export function CosmeticPreview({
  slug,
  screenName = "Aisle Scout",
  avatarId = `cosmetic-preview-${slug}`,
  size = 64,
  className,
  style,
  locked = false,
  selected = false,
  celebrating = false,
}: CosmeticPreviewProps) {
  const metadata = COSMETIC_ART_REGISTRY[slug];

  return (
    <Avatar
      screenName={screenName}
      avatarId={avatarId}
      equippedCosmetics={previewCosmetics(slug)}
      size={size}
      className={className}
      style={style}
      state={locked ? "locked" : selected ? "featured" : "default"}
      celebrating={celebrating}
      ariaLabel={`${metadata.name} cosmetic preview${locked ? ", locked" : ""}${selected ? ", selected" : ""}`}
    />
  );
}

/**
 * Named layer wrapper for future cosmetic extensions that need to inject
 * repository-owned SVG art while preserving the standard composition order.
 */
export function AvatarArtLayer({
  name,
  children,
}: {
  name: "background" | "base" | "frame" | "accessory" | "effect";
  children: ReactNode;
}) {
  return <g data-avatar-layer={name}>{children}</g>;
}
