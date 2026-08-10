/**
 * OpenAisle's "Aisle Enamel" badge system.
 *
 * Badge grammar:
 * - the outer silhouette identifies the contribution category;
 * - the center glyph identifies the earned action;
 * - the hard-enamel rim identifies the tier;
 * - the small edge studs identify rarity.
 *
 * Everything is inline, deterministic SVG so the artwork stays editable and
 * remains sharp in the 40–56 px surfaces used throughout the product.
 */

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

type BadgeGlyph =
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
    artDescription: "A shelf label caught in a camera scan reticle",
  },
  price_pioneer: {
    slug: "price_pioneer",
    name: "Price Pioneer",
    category: "contribution",
    tier: "silver",
    rarity: "rare",
    glyph: "pioneer",
    artDescription: "A planted pennant marking a newly mapped price",
  },
  price_hunter: {
    slug: "price_hunter",
    name: "Price Hunter",
    category: "contribution",
    tier: "gold",
    rarity: "epic",
    glyph: "hunter",
    artDescription: "A magnifier finding a price on a shelf label",
  },
  price_master: {
    slug: "price_master",
    name: "Price Master",
    category: "contribution",
    tier: "platinum",
    rarity: "legendary",
    glyph: "master",
    artDescription: "A verified price tag with a mastery spark",
  },
  streak_starter: {
    slug: "streak_starter",
    name: "Streak Starter",
    category: "streak",
    tier: "bronze",
    rarity: "common",
    glyph: "streak-3",
    artDescription: "A three-day flame inside a protective streak shield",
  },
  week_warrior: {
    slug: "week_warrior",
    name: "Week Warrior",
    category: "streak",
    tier: "silver",
    rarity: "rare",
    glyph: "streak-7",
    artDescription: "A seven-day flame inside a protective streak shield",
  },
  streak_champion: {
    slug: "streak_champion",
    name: "Streak Champion",
    category: "streak",
    tier: "gold",
    rarity: "epic",
    glyph: "streak-30",
    artDescription: "A thirty-day flame inside a protective streak shield",
  },
  community_voice: {
    slug: "community_voice",
    name: "Community Voice",
    category: "community",
    tier: "bronze",
    rarity: "common",
    glyph: "voice",
    artDescription: "A lively post emerging from a community speech tile",
  },
  helpful_neighbor: {
    slug: "helpful_neighbor",
    name: "Helpful Neighbor",
    category: "community",
    tier: "silver",
    rarity: "rare",
    glyph: "helpful",
    artDescription: "Two helping gestures protecting a heart",
  },
  early_adopter: {
    slug: "early_adopter",
    name: "Early Adopter",
    category: "milestone",
    tier: "gold",
    rarity: "epic",
    glyph: "early",
    artDescription: "A first sprout growing from an OpenAisle shelf",
  },
  multi_store: {
    slug: "multi_store",
    name: "Multi-Store Shopper",
    category: "milestone",
    tier: "silver",
    rarity: "rare",
    glyph: "stores",
    artDescription: "Three connected neighborhood storefronts",
  },
} as const satisfies Record<string, BadgeArtMetadata>;

export type BadgeSlug = keyof typeof BADGE_ART_REGISTRY;

export function isBadgeSlug(slug: string): slug is BadgeSlug {
  return Object.prototype.hasOwnProperty.call(BADGE_ART_REGISTRY, slug);
}

interface BadgePalette {
  outer: string;
  rim: string;
  highlight: string;
  field: string;
  ink: string;
  accent: string;
  soft: string;
}

const TIER_PALETTES: Record<BadgeTier, BadgePalette> = {
  bronze: {
    outer: "#663C26",
    rim: "#B86D3C",
    highlight: "#F3B66F",
    field: "#FFF0D8",
    ink: "#542E1D",
    accent: "#DE7132",
    soft: "#F9D7A8",
  },
  silver: {
    outer: "#46545F",
    rim: "#9EADB8",
    highlight: "#E7F0F5",
    field: "#F6FAFC",
    ink: "#30424E",
    accent: "#4F7991",
    soft: "#D5E2E9",
  },
  gold: {
    outer: "#6D5014",
    rim: "#D5A323",
    highlight: "#FFE58A",
    field: "#FFF8D8",
    ink: "#55400F",
    accent: "#ECA915",
    soft: "#F8DC79",
  },
  platinum: {
    outer: "#2F5557",
    rim: "#78AAA8",
    highlight: "#E1FAF4",
    field: "#F0FBF7",
    ink: "#214749",
    accent: "#159D91",
    soft: "#BDE9DE",
  },
};

const LOCKED_PALETTE: BadgePalette = {
  outer: "#77746E",
  rim: "#B5B1A9",
  highlight: "#E8E4DC",
  field: "#F1EEE7",
  ink: "#77746E",
  accent: "#9E9A92",
  soft: "#D8D4CC",
};

const CATEGORY_PATHS: Record<BadgeCategory, string> = {
  contribution:
    "M25 6H71L90 25V71L71 90H25L6 71V25L25 6Z",
  streak:
    "M48 5C60 12 72 14 86 15V47C86 68 72 83 48 91C24 83 10 68 10 47V15C24 14 36 12 48 5Z",
  community:
    "M20 10H76C84 10 89 15 89 23V64C89 72 84 77 76 77H57L39 90L42 77H20C12 77 7 72 7 64V23C7 15 12 10 20 10Z",
  milestone:
    "M48 4L59 9L71 7L78 17L89 22L87 35L92 48L87 61L89 74L78 79L71 89L59 87L48 92L37 87L25 89L18 79L7 74L9 61L4 48L9 35L7 22L18 17L25 7L37 9L48 4Z",
};

const FALLBACK_BADGE: BadgeArtMetadata = {
  slug: "unknown",
  name: "OpenAisle Achievement",
  category: "milestone",
  tier: "bronze",
  rarity: "common",
  glyph: "scan",
  artDescription: "An OpenAisle shelf-label achievement",
};

const RARITY_STUDS: Record<
  BadgeRarity,
  ReadonlyArray<readonly [number, number]>
> = {
  common: [[48, 7]],
  rare: [
    [35, 8],
    [61, 8],
  ],
  epic: [
    [27, 11],
    [48, 6],
    [69, 11],
  ],
  legendary: [
    [24, 13],
    [40, 7],
    [56, 7],
    [72, 13],
  ],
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

/**
 * Reusable badge artwork for grids, profile chips, leaderboards, and unlock
 * moments. At `miniature`, secondary marks are removed and strokes are
 * strengthened for 40 px rendering.
 */
export function BadgeArt({
  slug,
  tier,
  category,
  state = "unlocked",
  size = 56,
  className,
  title,
}: BadgeArtProps) {
  const registered = isBadgeSlug(slug)
    ? BADGE_ART_REGISTRY[slug]
    : FALLBACK_BADGE;
  const resolvedTier = tier ?? registered.tier;
  const resolvedCategory = category ?? registered.category;
  const palette =
    state === "locked" ? LOCKED_PALETTE : TIER_PALETTES[resolvedTier];
  const isMiniature = state === "miniature";
  const decorative = title === "";
  const accessibleTitle =
    title ??
    `${registered.name} badge${
      state === "unlocked" ? "" : ` (${state})`
    }`;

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
    >
      {!decorative && <title>{accessibleTitle}</title>}

      <StateBackdrop state={state} palette={palette} />

      <BadgeShell
        category={resolvedCategory}
        palette={palette}
        miniature={isMiniature}
      />

      {!isMiniature && (
        <CategorySignature
          category={resolvedCategory}
          palette={palette}
        />
      )}

      <g opacity={state === "locked" ? 0.72 : 1}>
        <BadgeGlyphArt
          glyph={registered.glyph}
          palette={palette}
          miniature={isMiniature}
        />
      </g>

      {!isMiniature && (
        <RarityFlourishes
          rarity={registered.rarity}
          palette={palette}
          locked={state === "locked"}
        />
      )}

      {state === "locked" && <LockSeal />}
    </svg>
  );
}

function BadgeShell({
  category,
  palette,
  miniature,
}: {
  category: BadgeCategory;
  palette: BadgePalette;
  miniature: boolean;
}) {
  const path = CATEGORY_PATHS[category];

  return (
    <g strokeLinejoin="round">
      <path d={path} fill={palette.outer} />
      <path
        d={path}
        transform="translate(3.84 3.84) scale(.92)"
        fill={palette.rim}
      />
      <path
        d={path}
        transform="translate(8.16 8.16) scale(.83)"
        fill={palette.field}
        stroke={palette.highlight}
        strokeWidth={miniature ? 2.8 : 2}
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={highlightPath(category)}
        fill="none"
        stroke={palette.highlight}
        strokeWidth={miniature ? 3.4 : 2.4}
        strokeLinecap="round"
        opacity={0.92}
      />
    </g>
  );
}

function highlightPath(category: BadgeCategory) {
  switch (category) {
    case "contribution":
      return "M22 13H65L79 27";
    case "streak":
      return "M22 21C32 20 40 16 48 12C56 16 64 20 74 21";
    case "community":
      return "M20 17H69C76 17 80 20 81 26";
    case "milestone":
      return "M21 22L29 14L39 16L48 12L57 16";
  }
}

function CategorySignature({
  category,
  palette,
}: {
  category: BadgeCategory;
  palette: BadgePalette;
}) {
  switch (category) {
    case "contribution":
      return (
        <g fill={palette.soft}>
          <rect x="22" y="21" width="52" height="5" rx="2.5" />
          <circle cx="18" cy="23.5" r="2.5" />
          <circle cx="78" cy="23.5" r="2.5" />
        </g>
      );
    case "streak":
      return (
        <path
          d="M29 71L48 80L67 71"
          fill="none"
          stroke={palette.soft}
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case "community":
      return (
        <g fill={palette.soft}>
          <circle cx="24" cy="23" r="2.5" />
          <circle cx="32" cy="23" r="2.5" />
          <path d="M38 20.5H66A2.5 2.5 0 0 1 66 25.5H38A2.5 2.5 0 0 1 38 20.5Z" />
        </g>
      );
    case "milestone":
      return (
        <g
          fill="none"
          stroke={palette.soft}
          strokeWidth="3"
          strokeLinecap="round"
        >
          <path d="M24 28L19 23" />
          <path d="M72 28L77 23" />
          <path d="M48 18V12" />
        </g>
      );
  }
}

function BadgeGlyphArt({
  glyph,
  palette,
  miniature,
}: {
  glyph: BadgeGlyph;
  palette: BadgePalette;
  miniature: boolean;
}) {
  switch (glyph) {
    case "scan":
      return <ScanGlyph palette={palette} miniature={miniature} />;
    case "pioneer":
      return <PioneerGlyph palette={palette} miniature={miniature} />;
    case "hunter":
      return <HunterGlyph palette={palette} miniature={miniature} />;
    case "master":
      return <MasterGlyph palette={palette} miniature={miniature} />;
    case "streak-3":
      return (
        <StreakGlyph palette={palette} days="3" miniature={miniature} />
      );
    case "streak-7":
      return (
        <StreakGlyph palette={palette} days="7" miniature={miniature} />
      );
    case "streak-30":
      return (
        <StreakGlyph palette={palette} days="30" miniature={miniature} />
      );
    case "voice":
      return <VoiceGlyph palette={palette} miniature={miniature} />;
    case "helpful":
      return <HelpfulGlyph palette={palette} miniature={miniature} />;
    case "early":
      return <EarlyGlyph palette={palette} miniature={miniature} />;
    case "stores":
      return <StoresGlyph palette={palette} miniature={miniature} />;
  }
}

function ScanGlyph({
  palette,
  miniature,
}: {
  palette: BadgePalette;
  miniature: boolean;
}) {
  const stroke = miniature ? 4.8 : 3.8;
  return (
    <g
      fill="none"
      stroke={palette.ink}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M34 31H29C26 31 24 33 24 36V41M62 31H67C70 31 72 33 72 36V41M24 56V61C24 64 26 66 29 66H34M72 56V61C72 64 70 66 67 66H62" />
      <rect
        x="32"
        y="38"
        width="32"
        height="21"
        rx="3"
        fill={palette.soft}
        strokeWidth={stroke - 0.8}
      />
      <path d="M33 44H63" stroke={palette.accent} />
      {!miniature && <path d="M39 50V55M44 50V55M50 50V55M57 50V55" />}
    </g>
  );
}

function PioneerGlyph({
  palette,
  miniature,
}: {
  palette: BadgePalette;
  miniature: boolean;
}) {
  return (
    <g
      stroke={palette.ink}
      strokeWidth={miniature ? 4.8 : 3.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M35 68V29" fill="none" />
      <path
        d="M37 30H66L59 40L66 50H37Z"
        fill={palette.accent}
      />
      {!miniature && (
        <path d="M44 37H58M44 43H54" fill="none" stroke={palette.field} />
      )}
      <path d="M27 68H68" fill="none" />
      <path
        d="M54 57L61 53L68 57V67H54Z"
        fill={palette.soft}
        strokeWidth={miniature ? 4 : 3}
      />
    </g>
  );
}

function HunterGlyph({
  palette,
  miniature,
}: {
  palette: BadgePalette;
  miniature: boolean;
}) {
  const stroke = miniature ? 5.2 : 4;
  return (
    <g
      fill="none"
      stroke={palette.ink}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="24" y="31" width="39" height="29" rx="5" fill={palette.soft} />
      <path d="M25 39H62" stroke={palette.accent} />
      {!miniature && <path d="M32 47H48M32 53H43" />}
      <circle cx="57" cy="53" r="12" fill={palette.field} />
      <path d="M66 62L74 70" />
      <circle cx="57" cy="53" r="5" stroke={palette.accent} />
    </g>
  );
}

function MasterGlyph({
  palette,
  miniature,
}: {
  palette: BadgePalette;
  miniature: boolean;
}) {
  const stroke = miniature ? 4.8 : 3.8;
  return (
    <g
      stroke={palette.ink}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M26 35L41 26H67C70 26 72 28 72 31V59C72 62 70 64 67 64H41L26 55Z"
        fill={palette.soft}
      />
      <circle cx="38" cy="45" r="3" fill={palette.field} />
      <path d="M46 47L53 54L65 39" fill="none" stroke={palette.accent} />
      {!miniature && (
        <g fill={palette.accent} stroke="none">
          <path d="M72 19L74 24L79 26L74 28L72 33L70 28L65 26L70 24Z" />
          <circle cx="80" cy="36" r="2.5" />
        </g>
      )}
    </g>
  );
}

function StreakGlyph({
  palette,
  days,
  miniature,
}: {
  palette: BadgePalette;
  days: "3" | "7" | "30";
  miniature: boolean;
}) {
  return (
    <g>
      <path
        d="M50 20C55 31 65 34 66 47C68 60 60 70 48 71C35 71 28 63 29 51C30 42 36 37 39 29C42 35 43 40 47 42C50 37 52 30 50 20Z"
        fill={palette.accent}
        stroke={palette.ink}
        strokeWidth={miniature ? 4.8 : 3.8}
        strokeLinejoin="round"
      />
      <path
        d="M48 43C51 49 55 51 54 57C54 62 51 65 47 65C42 65 39 62 39 58C39 54 42 51 43 47C45 50 46 52 48 53C49 49 49 46 48 43Z"
        fill={palette.field}
      />
      <text
        x="48"
        y={days === "30" ? 59 : 60}
        fill={palette.ink}
        textAnchor="middle"
        style={{
          fontFamily:
            "ui-rounded, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
          fontSize: days === "30" ? (miniature ? 12 : 11) : miniature ? 16 : 15,
          fontWeight: 900,
        }}
      >
        {days}
      </text>
    </g>
  );
}

function VoiceGlyph({
  palette,
  miniature,
}: {
  palette: BadgePalette;
  miniature: boolean;
}) {
  const stroke = miniature ? 4.8 : 3.8;
  return (
    <g
      fill="none"
      stroke={palette.ink}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M25 31H63C67 31 70 34 70 38V55C70 59 67 62 63 62H46L35 70L37 62H25C21 62 18 59 18 55V38C18 34 21 31 25 31Z"
        fill={palette.soft}
      />
      <path d="M29 42H58M29 51H50" stroke={palette.accent} />
      {!miniature && <path d="M76 35L81 31M77 44H83M75 53L80 57" />}
    </g>
  );
}

function HelpfulGlyph({
  palette,
  miniature,
}: {
  palette: BadgePalette;
  miniature: boolean;
}) {
  const stroke = miniature ? 4.8 : 3.8;
  return (
    <g
      stroke={palette.ink}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M48 65C44 60 31 52 31 42C31 36 35 32 41 32C45 32 48 35 48 38C48 35 51 32 55 32C61 32 65 36 65 42C65 52 52 60 48 65Z"
        fill={palette.accent}
      />
      <path d="M20 49C25 48 29 51 34 57L41 64" fill="none" />
      <path d="M76 49C71 48 67 51 62 57L55 64" fill="none" />
      {!miniature && (
        <>
          <circle cx="20" cy="49" r="3" fill={palette.soft} />
          <circle cx="76" cy="49" r="3" fill={palette.soft} />
        </>
      )}
    </g>
  );
}

function EarlyGlyph({
  palette,
  miniature,
}: {
  palette: BadgePalette;
  miniature: boolean;
}) {
  const stroke = miniature ? 4.8 : 3.8;
  return (
    <g
      fill="none"
      stroke={palette.ink}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M24 66H72" />
      <path d="M48 65V38" />
      <path
        d="M47 45C36 46 31 40 30 31C40 30 47 34 47 45Z"
        fill={palette.accent}
      />
      <path
        d="M49 37C50 27 57 23 66 25C65 34 59 39 49 37Z"
        fill={palette.soft}
      />
      {!miniature && (
        <path
          d="M72 24L74 29L79 31L74 33L72 38L70 33L65 31L70 29Z"
          fill={palette.accent}
          stroke="none"
        />
      )}
    </g>
  );
}

function StoresGlyph({
  palette,
  miniature,
}: {
  palette: BadgePalette;
  miniature: boolean;
}) {
  const stroke = miniature ? 4.6 : 3.4;
  return (
    <g
      stroke={palette.ink}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M18 43L22 31H43L47 43V66H18Z"
        fill={palette.soft}
      />
      <path
        d="M49 43L53 31H74L78 43V66H49Z"
        fill={palette.soft}
      />
      <path d="M18 43H47M49 43H78" fill="none" stroke={palette.accent} />
      <path d="M32 31V43M63 31V43" fill="none" />
      <path d="M27 66V53H38V66M58 66V53H69V66" fill={palette.field} />
      {!miniature && <path d="M15 68H81" fill="none" />}
    </g>
  );
}

function RarityFlourishes({
  rarity,
  palette,
  locked,
}: {
  rarity: BadgeRarity;
  palette: BadgePalette;
  locked: boolean;
}) {
  return (
    <g opacity={locked ? 0.55 : 1}>
      {RARITY_STUDS[rarity].map(([x, y], index) => (
        <g key={`${x}-${y}`}>
          <path
            d={`M${x} ${y - 3.2}L${x + 3.2} ${y}L${x} ${
              y + 3.2
            }L${x - 3.2} ${y}Z`}
            fill={palette.outer}
          />
          <circle
            cx={x}
            cy={y}
            r={index % 2 === 0 ? 1.35 : 1.1}
            fill={palette.highlight}
          />
        </g>
      ))}
    </g>
  );
}

function StateBackdrop({
  state,
  palette,
}: {
  state: BadgeState;
  palette: BadgePalette;
}) {
  if (state === "featured") {
    return (
      <g>
        <path
          d="M48 1L55 7L64 4L69 12L79 12L81 22L90 27L87 37L94 48L87 59L90 69L81 74L79 84L69 84L64 92L55 89L48 95L41 89L32 92L27 84L17 84L15 74L6 69L9 59L2 48L9 37L6 27L15 22L17 12L27 12L32 4L41 7L48 1Z"
          fill={palette.soft}
          opacity="0.55"
        />
      </g>
    );
  }

  if (state === "celebration") {
    return (
      <g fill="none" stroke={palette.accent} strokeLinecap="round">
        <path
          d="M48 1V8M48 88V95M1 48H8M88 48H95M14 14L20 20M76 76L82 82M82 14L76 20M20 76L14 82"
          strokeWidth="3"
        />
        <g fill={palette.highlight} stroke={palette.outer} strokeWidth="1.5">
          <circle cx="25" cy="5" r="2.5" />
          <circle cx="91" cy="29" r="2.5" />
          <circle cx="70" cy="91" r="2.5" />
          <circle cx="5" cy="67" r="2.5" />
        </g>
        <g fill={palette.accent} stroke="none">
          <path d="M9 27L12 30L9 33L6 30Z" />
          <path d="M87 63L90 66L87 69L84 66Z" />
          <path d="M67 7L70 10L67 13L64 10Z" />
        </g>
      </g>
    );
  }

  return null;
}

function LockSeal() {
  return (
    <g transform="translate(62 62)">
      <circle cx="12" cy="12" r="13" fill="#5F5C56" stroke="#F1EEE7" strokeWidth="3" />
      <path
        d="M7 11V8C7 4.5 9 2 12 2C15 2 17 4.5 17 8V11"
        fill="none"
        stroke="#F1EEE7"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect x="5.5" y="9.5" width="13" height="11" rx="3" fill="#F1EEE7" />
      <circle cx="12" cy="15" r="1.8" fill="#5F5C56" />
    </g>
  );
}

export default BadgeArt;
