"use client";

import { useId, type CSSProperties, type ReactNode } from "react";

import {
  resolveAvatarCustomization as resolveCustomization,
  type AvatarCustomizationInput,
  type AvatarColors,
  type AvatarParts,
} from "@/lib/avatarCustomization";

/**
 * Code-native art for OpenAisle's layered "Aisle Scout" identity token.
 *
 * Layer order is intentionally fixed. The base character owns named equipment
 * anchors for bottom, top, hair, face, eyes, hat, and both hands; legacy frame,
 * accessory, and effect cosmetics remain outside that composition.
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
    description: "A crisp faceted rail that keeps the Aisle Scout easy to read.",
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
    background: "bg_mint",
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
  customization?: AvatarCustomizationInput | null;
}

interface ArtIds {
  mint: string;
  sunset: string;
  ocean: string;
  bronze: string;
  silver: string;
  gold: string;
  scoutBody: string;
  scoutBottom: string;
  scoutTop: string;
  glow: string;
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
      <g data-avatar-layer="background" data-avatar-slot="background" data-avatar-part={slug}>
        <path d="M50 4 L91 27 V73 L50 96 L9 73 V27Z" fill={`url(#${ids.mint})`} />
        <path d="M50 9 L86.5 30 V70 L50 91 L13.5 70 V30Z" fill="none" stroke="#7EE5C7" strokeWidth="1.4" opacity=".55" />
        <path d="M11 71 L50 91 L89 71 L83 67 L50 84 L17 67Z" fill="#8BE4C9" opacity=".24" />
        <path d="M50 8 V91 M13 30 L50 50 L87 30" fill="none" stroke="#D7FFF0" strokeWidth="1" opacity=".15" />
        <g className="scout-background-glints" fill="#B9FFF1">
          <path d="M21 31 C22 35 23.5 36.5 27.5 37.5 C23.5 38.5 22 40 21 44 C20 40 18.5 38.5 14.5 37.5 C18.5 36.5 20 35 21 31Z" />
          <path d="M78 43 C79 47 80.5 48.5 84.5 49.5 C80.5 50.5 79 52 78 56 C77 52 75.5 50.5 71.5 49.5 C75.5 48.5 77 47 78 43Z" />
          <path d="M72 24 C72.5 26 73.5 27 75.5 27.5 C73.5 28 72.5 29 72 31 C71.5 29 70.5 28 68.5 27.5 C70.5 27 71.5 26 72 24Z" />
        </g>
      </g>
    );
  }

  if (slug === "bg_gradient_sunset") {
    return (
      <g data-avatar-layer="background" data-avatar-slot="background" data-avatar-part={slug}>
        <path d="M50 4 L91 27 V73 L50 96 L9 73 V27Z" fill={`url(#${ids.sunset})`} />
        <circle cx="72" cy="27" r="10" fill="#FFE39B" opacity=".76" />
        <path d="M10 66 Q33 57 51 65 T90 63 V73 L50 96 L10 73Z" fill="#8C5D9E" opacity=".28" />
        <path d="M12 70 Q50 63 88 70" stroke="#FFF0CE" strokeWidth="2" opacity=".58" />
      </g>
    );
  }

  if (slug === "bg_gradient_ocean") {
    return (
      <g data-avatar-layer="background" data-avatar-slot="background" data-avatar-part={slug}>
        <path d="M50 4 L91 27 V73 L50 96 L9 73 V27Z" fill={`url(#${ids.ocean})`} />
        <path d="M9 65 Q22 56 38 66 T70 66 T91 63 V73 L50 96 L9 73Z" fill="#2A68B7" opacity=".34" />
        <path d="M11 70 Q23 63 39 73 T71 73 T89 69" fill="none" stroke="#CBFFF1" strokeWidth="3" opacity=".72" />
      </g>
    );
  }

  return (
    <g data-avatar-layer="background" data-avatar-slot="background" data-avatar-part={slug}>
      <path d="M50 4 L91 27 V73 L50 96 L9 73 V27Z" fill="#FFF8EC" />
      <path d="M12 68 Q50 57 88 68 V74 L50 95 L12 74Z" fill="#EBDDC7" opacity=".65" />
      <path d="M14 63 Q50 55 86 63" stroke="#F2E7D6" strokeWidth="2" />
      <circle cx="23" cy="27" r="3" fill="#E9D6B8" opacity=".7" />
    </g>
  );
}

function BaseScoutLayer({
  ids,
  parts,
  colors,
}: {
  ids: ArtIds;
  parts: AvatarParts;
  colors: AvatarColors;
}) {
  return (
    <g data-avatar-layer="base" data-avatar-character="market-buddy" className="scout-idle">
      <ellipse cx="50" cy="88" rx="24" ry="4.8" fill="#153D31" opacity=".24" />

      {/* Feet and body establish the low, plush mascot silhouette. */}
      <g data-avatar-color="shoes" fill={colors.shoes}>
        <path d="M29 81 C26 84 28 88 33 88 H42 C45 87 45 83 42 81Z" stroke="#3A332A" strokeWidth="2.2" />
        <path d="M71 81 C74 84 72 88 67 88 H58 C55 87 55 83 58 81Z" stroke="#3A332A" strokeWidth="2.2" />
      </g>
      <path d="M50 29 C35 29 27 39 27 56 V72 C27 84 37 87 50 87 C63 87 73 84 73 72 V56 C73 39 65 29 50 29Z" fill={`url(#${ids.scoutBody})`} stroke="#3A332A" strokeWidth="2.7" />
      <path d="M65 36 C70 44 71 57 69 71 C68 78 64 82 59 84 C68 82 72 78 73 70 V53 C72 43 69 37 65 34Z" fill="#AF9D7F" opacity=".42" />

      {/* Soft arms sit outside the overalls, matching the reference pose. */}
      <path d="M31 49 C24 52 21.5 65 25 72.5 C27 77 32 77 35 73 C37 70 34 66 35 59 L38 52Z" fill={colors.body} stroke="#3A332A" strokeWidth="2.5" />
      <path d="M69 49 C76 52 78.5 65 75 72.5 C73 77 68 77 65 73 C63 70 66 66 65 59 L62 52Z" fill={colors.body} stroke="#3A332A" strokeWidth="2.5" />
      <path d="M27 57 C25.5 62 26 68 28 71" fill="none" stroke="#F6E5C1" strokeWidth="1.5" strokeLinecap="round" opacity=".8" />
      <path d="M72 57 C74 62 73.5 68 71.5 71" fill="none" stroke="#E7D4AE" strokeWidth="1.3" strokeLinecap="round" opacity=".55" />

      {/* Top and bottom are independent replaceable art slots. */}
      {parts.bottom !== "bottom_none" ? (
        <g data-avatar-slot="bottom" data-avatar-part={parts.bottom} data-avatar-color="pants_primary">
          <path d="M35 68 H65 L69 78 Q63 86 50 86 Q37 86 31 78Z" fill={`url(#${ids.scoutBottom})`} stroke="#314032" strokeWidth="2.4" />
          <path d="M50 77 V85" stroke="#244833" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M33.5 78 Q40 81 45 78" fill="none" stroke={colors.shirt_secondary} strokeWidth="1.3" opacity=".65" />
        </g>
      ) : null}
      {parts.top !== "top_none" ? (
        <g data-avatar-slot="top" data-avatar-part={parts.top}>
          <path d="M31 49 L40 59 M69 49 L60 59" fill="none" stroke="#244F3A" strokeWidth="6.2" strokeLinecap="round" />
          <path d="M31 48.5 L40 58.5 M69 48.5 L60 58.5" fill="none" stroke={colors.shirt_secondary} strokeWidth="3" strokeLinecap="round" />
          <path d="M35 57 Q50 53 65 57 L65 70 Q50 74 35 70Z" fill={`url(#${ids.scoutTop})`} stroke="#314032" strokeWidth="2.2" />
          <path d="M40 58 Q50 55.5 60 58 L60 69 Q50 72 40 69Z" fill={colors.shirt_primary} stroke="#244833" strokeWidth="1.7" />
          <circle cx="38.5" cy="57" r="2.1" fill={colors.shirt_secondary} stroke="#3D4931" strokeWidth="1.2" />
          <circle cx="61.5" cy="57" r="2.1" fill={colors.shirt_secondary} stroke="#3D4931" strokeWidth="1.2" />
        </g>
      ) : null}

      <g
        data-avatar-slot="hair"
        data-avatar-part={parts.hair}
        data-avatar-color="hair"
        color={colors.hair}
      />

      {/* Face is open, warm, and readable even at leaderboard size. */}
      <g className="scout-face" data-avatar-slot="face" data-avatar-part={parts.face} data-avatar-color="facial_hair" color={colors.facial_hair}>
        <g data-avatar-slot="eyes" data-avatar-part={parts.eyes} data-avatar-color="eyes" fill={colors.eyes}>
          <ellipse className="scout-eye" cx="41" cy="43" rx="3.35" ry="4.7" />
          <ellipse className="scout-eye" cx="59" cy="43" rx="3.35" ry="4.7" />
          <ellipse cx="40" cy="41.3" rx="1" ry="1.55" fill="#FFFDF5" />
          <ellipse cx="58" cy="41.3" rx="1" ry="1.55" fill="#FFFDF5" />
        </g>
        <path d="M43 51 C45.2 56.5 54.8 56.5 57 51 C53.5 52.6 46.5 52.6 43 51Z" fill="#302C26" stroke="#302C26" strokeWidth="1.35" />
        <path d="M46.2 53.8 Q50 56.3 53.8 53.8" fill="#E77B43" />
        <circle cx="35.5" cy="51" r="2.4" fill="#E8B889" opacity=".36" />
        <circle cx="64.5" cy="51" r="2.4" fill="#E8B889" opacity=".32" />
      </g>

      {/* The explorer hat and leaf are core mascot features, not optional cosmetics. */}
      {parts.hat !== "hat_none" ? <g className="scout-hat" data-avatar-slot="hat" data-avatar-part={parts.hat}>
        <path d="M31 31 C32 18 37 11 50 11 C63 11 68 18 69 31Z" fill="#C88D38" stroke="#493A29" strokeWidth="2.4" />
        <path d="M33 25 Q50 20 67 25 L68 31 Q50 27 32 31Z" fill="#A96F2D" opacity=".72" />
        <path d="M25 31 C31 27 69 27 75 31 C80 34 74 39 68 39 C58 36 42 36 32 39 C26 39 20 35 25 31Z" fill="#D59B43" stroke="#493A29" strokeWidth="2.5" />
        <path d="M27 32 Q50 27 73 32" fill="none" stroke="#F1C36D" strokeWidth="1.6" strokeLinecap="round" opacity=".8" />
        <path d="M35 18 Q50 13 65 18" fill="none" stroke="#EFBF66" strokeWidth="1.6" opacity=".6" />
        <g className="scout-hat-leaf">
          <path d="M49 21 C47 14 50 10 55 10 C57 15 55 20 49 21Z" fill="#5F8D4C" stroke="#385735" strokeWidth="1.4" />
          <path d="M50 21 C54 14 59 13 63 16 C61 21 56 24 50 21Z" fill="#78A153" stroke="#385735" strokeWidth="1.4" />
          <path d="M49 21 L59 16" stroke="#385735" strokeWidth="1" />
        </g>
      </g> : null}

      {/* Produce peeks out behind the canvas market basket. */}
      {parts.left_hand !== "left_hand_none" ? <g data-avatar-slot="left_hand" data-avatar-part={parts.left_hand}>
      <g className="scout-produce" transform="translate(0 5)">
        <path d="M46 66 L44 54 L47 50 L51 52 L52 66Z" fill="#F5E7A9" stroke="#4A4935" strokeWidth="1.4" />
        <path d="M45 54 H51" stroke="#74A05A" strokeWidth="2.2" />
        <path d="M41 67 C37 61 36 56 38 53 C42 55 44 60 44 67Z" fill="#E8AA35" stroke="#69522B" strokeWidth="1.3" />
        <path d="M56 67 C52 60 54 53 59 49 C61 53 61 58 59 67Z" fill="#70A54E" stroke="#365B35" strokeWidth="1.4" />
        <path d="M59 67 C58 57 62 50 66 51 C68 57 65 63 63 68Z" fill="#5F9645" stroke="#365B35" strokeWidth="1.4" />
        <path d="M62 68 C64 59 68 56 71 58 C70 63 68 66 66 69Z" fill="#7CAD52" stroke="#365B35" strokeWidth="1.3" />
        <circle cx="56" cy="65" r="5.3" fill="#F29B22" stroke="#725127" strokeWidth="1.5" />
        <path d="M55 59.8 Q56 57.5 58 59" fill="none" stroke="#55713A" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="54.5" cy="63.2" r="1.1" fill="#FFD46A" opacity=".75" />
      </g>

      {/* Canvas grocery basket anchors the character and sells the market story. */}
      <g className="scout-basket" transform="translate(0 4)">
        <path d="M38 62 Q50 58 69 63 L66 84 Q55 89 42 84Z" fill="#D6C58D" stroke="#423C2F" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M39.5 64 Q52 61 68 64" fill="none" stroke="#F5E8B8" strokeWidth="2" />
        <path d="M47 62 L48 86 M60 62 L58 86" stroke="#B09D68" strokeWidth="1.4" opacity=".8" />
        <path d="M42 67 Q53 65 66 67" fill="none" stroke="#E9DAA7" strokeWidth="1.2" opacity=".8" />
        <path d="M57 78 C60 73 64 72 67 73 C65 78 61 81 57 78Z" fill="#7D9D55" opacity=".75" />
        <path d="M40 65 L43 82" stroke="#FFF3C8" strokeWidth="1.4" opacity=".65" />
      </g>
      </g> : null}
      <g data-avatar-slot="right_hand" data-avatar-part={parts.right_hand} />
    </g>
  );
}

function FrameLayer({ slug, ids }: { slug: CosmeticSlug; ids: ArtIds }) {
  if (slug === "frame_bronze") {
    return (
      <g data-avatar-layer="frame">
        <path d="M50 3 L92 26.5 V73.5 L50 97 L8 73.5 V26.5Z" fill="none" stroke={`url(#${ids.bronze})`} strokeWidth="5" strokeLinejoin="round" />
        <path d="M50 7 L88 29 V71 L50 93 L12 71 V29Z" fill="none" stroke="#FFE0B1" strokeWidth="1.1" opacity=".72" />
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
        <path d="M50 3 L92 26.5 V73.5 L50 97 L8 73.5 V26.5Z" fill="none" stroke={`url(#${ids.silver})`} strokeWidth="5" strokeLinejoin="round" />
        <path d="M50 7 L88 29 V71 L50 93 L12 71 V29Z" fill="none" stroke="#F8FCFF" strokeWidth="1.3" opacity=".76" />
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
        <path d="M50 3 L92 26.5 V73.5 L50 97 L8 73.5 V26.5Z" fill="none" stroke={`url(#${ids.gold})`} strokeWidth="5.5" strokeLinejoin="round" />
        <path d="M50 7 L88 29 V71 L50 93 L12 71 V29Z" fill="none" stroke="#FFF2A8" strokeWidth="1.4" opacity=".86" />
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
      <path d="M50 3 L92 26.5 V73.5 L50 97 L8 73.5 V26.5Z" fill="none" stroke="#376B59" strokeWidth="3" strokeLinejoin="round" />
      <path d="M50 6.5 L88.5 28.5 V71.5 L50 93.5 L11.5 71.5 V28.5Z" fill="none" stroke="#E7FFF6" strokeWidth="1.2" opacity=".72" />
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
          d="M63 26 L62 19 L67 22 L71 16 L75 22 L80 19 L79 27Z"
          fill="#FFD95E"
          stroke="#37332E"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M63.5 25 H78.5 L78 28 H64Z" fill="#E7A91E" stroke="#37332E" strokeWidth="1.3" />
        <circle cx="71" cy="23" r="1.3" fill="#FFF3A7" />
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
        <path d="M50 5 L90 27.5 V72.5 L50 95 L10 72.5 V27.5Z" fill="none" stroke="#FFD36B" strokeWidth="3" opacity=".88" />
        <path d="M50 9 L86 30 V70 L50 91 L14 70 V30Z" fill="none" stroke="#FFF1AE" strokeWidth="1.4" opacity=".9" />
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
      <path d="M50 5 L90 27.5 V72.5 L50 95 L10 72.5 V27.5Z" fill="#F8F7F3" opacity=".82" />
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
      <path d="M50 1.5 L94 26 V74 L50 98.5 L6 74 V26Z" fill="none" stroke="#6C47FF" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M50 0 L52 4 L50 8 L48 4Z" fill="#6C47FF" />
    </g>
  );
}

function SvgDefinitions({ ids, colors }: { ids: ArtIds; colors: AvatarColors }) {
  return (
    <defs>
      <linearGradient id={ids.mint} x1="17" y1="14" x2="83" y2="90" gradientUnits="userSpaceOnUse">
        <stop stopColor="#1EC49B" />
        <stop offset=".5" stopColor="#07866F" />
        <stop offset="1" stopColor="#075B50" />
      </linearGradient>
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
      <linearGradient id={ids.scoutBody} x1="31" y1="22" x2="72" y2="82" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFFFFF" stopOpacity=".72" />
        <stop offset=".35" stopColor={colors.body} />
        <stop offset="1" stopColor={colors.body} />
      </linearGradient>
      <linearGradient id={ids.scoutTop} x1="36" y1="57" x2="64" y2="72" gradientUnits="userSpaceOnUse">
        <stop stopColor={colors.shirt_primary} />
        <stop offset="1" stopColor={colors.shirt_primary} stopOpacity=".8" />
      </linearGradient>
      <linearGradient id={ids.scoutBottom} x1="35" y1="68" x2="64" y2="86" gradientUnits="userSpaceOnUse">
        <stop stopColor={colors.pants_primary} />
        <stop offset="1" stopColor={colors.pants_primary} stopOpacity=".76" />
      </linearGradient>
      <filter id={ids.glow} x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="2.2" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <style>{`
        .scout-idle { transform-box: fill-box; transform-origin: center bottom; animation: scout-breathe 4.8s ease-in-out infinite; }
        .scout-eye { transform-box: fill-box; transform-origin: center; animation: scout-blink 5.6s ease-in-out infinite; }
        .scout-hat-leaf { transform-box: fill-box; transform-origin: 50px 21px; animation: scout-leaf 3.8s ease-in-out infinite; }
        .scout-background-glints { animation: scout-glint 3s ease-in-out infinite; }
        @keyframes scout-breathe { 0%, 100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-1px) scale(1.006); } }
        @keyframes scout-blink { 0%, 43%, 47%, 100% { transform: scaleY(1); } 45% { transform: scaleY(.08); } }
        @keyframes scout-leaf { 0%, 100% { transform: rotate(-2deg); } 50% { transform: rotate(4deg); } }
        @keyframes scout-glint { 0%, 100% { opacity: .55; } 50% { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .scout-idle, .scout-eye, .scout-hat-leaf, .scout-background-glints { animation: none; } }
      `}</style>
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
  customization,
}: AvatarProps) {
  const reactId = useId().replaceAll(":", "");
  const ids: ArtIds = {
    mint: `avatar-mint-${reactId}`,
    sunset: `avatar-sunset-${reactId}`,
    ocean: `avatar-ocean-${reactId}`,
    bronze: `avatar-bronze-${reactId}`,
    silver: `avatar-silver-${reactId}`,
    gold: `avatar-gold-${reactId}`,
    scoutBody: `avatar-scout-body-${reactId}`,
    scoutBottom: `avatar-scout-bottom-${reactId}`,
    scoutTop: `avatar-scout-top-${reactId}`,
    glow: `avatar-glow-${reactId}`,
  };
  const avatarCustomization = resolveCustomization(customization);
  const cosmetics = resolveAvatarCosmetics([
    avatarCustomization.parts.background,
    ...equippedCosmetics,
  ]);
  const titleId = `avatar-title-${reactId}`;
  const displayName = screenName.trim() || "OpenAisle member";
  const label =
    ariaLabel ??
    `${displayName}'s Aisle Scout avatar${state === "locked" ? ", locked" : ""}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      data-avatar-id={avatarId || "default"}
      className={className}
      style={{ display: "block", flexShrink: 0, ...style }}
      role="img"
      aria-labelledby={titleId}
      focusable="false"
      preserveAspectRatio="xMidYMid meet"
    >
      <title id={titleId}>{label}</title>
      <SvgDefinitions ids={ids} colors={avatarCustomization.colors} />
      <g opacity={state === "locked" ? 0.58 : 1}>
        <BackgroundLayer slug={cosmetics.background} ids={ids} />
        <BaseScoutLayer
          ids={ids}
          parts={avatarCustomization.parts}
          colors={avatarCustomization.colors}
        />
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
