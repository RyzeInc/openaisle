/**
 * OpenAisle's rewards come in two styles:
 * - badges are embroidered Market Patches (PatchArt.tsx), each with its own shape;
 * - streaks are Aisle Enamel shelf tags (EnamelArt.tsx), with the tier as the metal rim.
 *
 * Everything is inline SVG, drawn to stay readable at the 40–56 px sizes used
 * around the app.
 */

import { useId } from "react";

import { EnamelArt } from "./EnamelArt";
import { PatchArt } from "./PatchArt";

export type BadgeState =
  | "locked"
  | "unlocked"
  | "featured"
  | "miniature"
  | "celebration";

export type BadgeTier = "bronze" | "silver" | "gold" | "platinum";

export type BadgeCategory =
  | "contribution"
  | "streak"
  | "community"
  | "milestone";

export type BadgeRarity = "common" | "rare" | "epic" | "legendary";

export type BadgeGlyph =
  | "scan"
  | "pioneer"
  | "hunter"
  | "master"
  | "streak-3"
  | "streak-7"
  | "streak-30"
  | "voice"
  | "helpful"
  | "early"
  | "stores";

export interface BadgeArtMetadata {
  readonly slug: string;
  readonly name: string;
  readonly category: BadgeCategory;
  readonly tier: BadgeTier;
  readonly rarity: BadgeRarity;
  readonly glyph: BadgeGlyph;
  readonly artDescription: string;
}

/**
 * Canonical visual metadata keyed to every badge currently seeded by
 * `convex/achievements.ts`.
 */
export const BADGE_ART_REGISTRY = {
  first_scan: {
    slug: "first_scan",
    name: "First Scan",
    category: "contribution",
    tier: "bronze",
    rarity: "common",
    glyph: "scan",
    artDescription: "A ticket patch with a barcode in a scan frame",
  },
  price_pioneer: {
    slug: "price_pioneer",
    name: "Price Pioneer",
    category: "contribution",
    tier: "silver",
    rarity: "rare",
    glyph: "pioneer",
    artDescription: "A pennant patch with a map pin on a flag",
  },
  price_hunter: {
    slug: "price_hunter",
    name: "Price Hunter",
    category: "contribution",
    tier: "gold",
    rarity: "epic",
    glyph: "hunter",
    artDescription: "A starburst patch with a magnifier over a price tag",
  },
  price_master: {
    slug: "price_master",
    name: "Price Master",
    category: "contribution",
    tier: "platinum",
    rarity: "legendary",
    glyph: "master",
    artDescription: "A shield patch with a market stall and a check mark",
  },
  streak_starter: {
    slug: "streak_starter",
    name: "Streak Starter",
    category: "streak",
    tier: "bronze",
    rarity: "common",
    glyph: "streak-3",
    artDescription: "An enamel tag with three rising bars",
  },
  week_warrior: {
    slug: "week_warrior",
    name: "Week Warrior",
    category: "streak",
    tier: "silver",
    rarity: "rare",
    glyph: "streak-7",
    artDescription: "An enamel tag with seven rising bars",
  },
  streak_champion: {
    slug: "streak_champion",
    name: "Streak Champion",
    category: "streak",
    tier: "gold",
    rarity: "epic",
    glyph: "streak-30",
    artDescription: "An enamel tag with a full month of thirty days",
  },
  community_voice: {
    slug: "community_voice",
    name: "Community Voice",
    category: "community",
    tier: "bronze",
    rarity: "common",
    glyph: "voice",
    artDescription: "A speech bubble patch with a megaphone",
  },
  helpful_neighbor: {
    slug: "helpful_neighbor",
    name: "Helpful Neighbor",
    category: "community",
    tier: "silver",
    rarity: "rare",
    glyph: "helpful",
    artDescription: "A house patch with one hand passing a tag to another",
  },
  early_adopter: {
    slug: "early_adopter",
    name: "Early Adopter",
    category: "milestone",
    tier: "gold",
    rarity: "epic",
    glyph: "early",
    artDescription: "A round scalloped patch with a first sprout",
  },
  multi_store: {
    slug: "multi_store",
    name: "Multi-Store Shopper",
    category: "milestone",
    tier: "silver",
    rarity: "rare",
    glyph: "stores",
    artDescription: "A storefront patch with three map pins",
  },
} as const satisfies Record<string, BadgeArtMetadata>;

export type BadgeSlug = keyof typeof BADGE_ART_REGISTRY;

export function isBadgeSlug(slug: string): slug is BadgeSlug {
  return Object.prototype.hasOwnProperty.call(BADGE_ART_REGISTRY, slug);
}

const FALLBACK_BADGE: BadgeArtMetadata = {
  slug: "unknown",
  name: "OpenAisle Achievement",
  category: "milestone",
  tier: "bronze",
  rarity: "common",
  glyph: "scan",
  artDescription: "A ticket patch with a barcode in a scan frame",
};

export interface BadgeArtProps {
  /** Dynamic backend slugs are accepted; unknown values use a safe house badge. */
  slug: string;
  /** Defaults to the tier registered for the slug. */
  tier?: BadgeTier;
  /** Defaults to the category registered for the slug. */
  category?: BadgeCategory;
  /** Defaults to `unlocked`. */
  state?: BadgeState;
  /** CSS pixels by default, or any valid SVG width/height string. */
  size?: number | string;
  className?: string;
  /**
   * Accessible label override. Pass an empty string only when adjacent text
   * already names the badge and the artwork should be hidden from assistive
   * technology.
   */
  title?: string;
}

/** Artwork for a badge or streak, in grids, chips and unlock moments. */
export function BadgeArt({
  slug,
  tier,
  category,
  state = "unlocked",
  size = 56,
  className,
  title,
}: BadgeArtProps) {
  const ns = `reward-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}-`;
  const badge: BadgeArtMetadata = isBadgeSlug(slug) ? BADGE_ART_REGISTRY[slug] : FALLBACK_BADGE;
  const decorative = title === "";
  const accessibleTitle = title ?? `${badge.name} badge${state === "unlocked" ? "" : ` (${state})`}`;

  return (
    <svg
      viewBox="0 0 96 96"
      width={size}
      height={size}
      className={className}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : accessibleTitle}
      aria-hidden={decorative || undefined}
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {!decorative && <title>{accessibleTitle}</title>}
      <Rays state={state} />
      <g transform={state === "celebration" ? "rotate(-6 48 48) translate(4.8 4.8) scale(.9)" : state === "featured" ? "translate(2.4 2.4) scale(.95)" : undefined}>
        {(category ?? badge.category) === "streak" ? (
          <EnamelArt glyph={badge.glyph} tier={tier ?? badge.tier} state={state} ns={ns} />
        ) : (
          <PatchArt glyph={badge.glyph} state={state} />
        )}
      </g>
    </svg>
  );
}

/** The marks around a featured or just-unlocked reward. */
function Rays({ state }: { state: BadgeState }) {
  if (state === "featured") {
    return (
      <g stroke="#E0A02B" strokeWidth="2.2">
        <path d="M84 4L81 9M92 12L87 14M93 21L88 20M4 84L9 81M12 92L14 87" />
      </g>
    );
  }
  if (state === "celebration") {
    return (
      <g strokeWidth="3.4">
        <path d="M6 14L10 18M90 80L86 76" stroke="#2F9366" />
        <path d="M88 8L84 13M8 86L12 81" stroke="#F0A12B" />
        <path d="M48 1V3M94 44H92" stroke="#8659C4" />
        <path d="M2 48H4M50 95V93" stroke="#3E67D6" />
      </g>
    );
  }
  return null;
}

export default BadgeArt;
