/**
 * Original line drawings for the public pages, all built from things found on
 * a shelf: tags, receipts, a milk carton. Decorative, so hidden from screen
 * readers; the text beside each one carries the meaning.
 */

const INK = "#12141a";
const AMBER = "#f5a524";
const BLUE = "#4f6cff";
const PAPER = "#fff";

const line = {
  stroke: INK,
  strokeWidth: 3,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function Drawing({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <svg aria-hidden viewBox="0 0 96 96" fill="none" className={className}>
      <circle cx="48" cy="48" r="46" fill="var(--oa-paper-deep)" />
      {children}
    </svg>
  );
}

/** A "no" stroke with a paper gap, so it reads over whatever it crosses. */
function Strike() {
  return (
    <>
      <path d="M22 74 74 22" stroke="var(--oa-paper-deep)" strokeWidth="11" strokeLinecap="round" />
      <path d="M22 74 74 22" stroke="var(--oa-red)" strokeWidth="5" strokeLinecap="round" />
    </>
  );
}

export function DrawingNoAds({ className }: { className?: string }) {
  return (
    <Drawing className={className}>
      <path d="M26 40h12l26-14v42L38 54H26Z" fill={AMBER} {...line} />
      <path d="M32 55v15h9l-2-16" fill={PAPER} {...line} />
      <path d="M72 38c5 5 5 13 0 18" {...line} />
      <Strike />
    </Drawing>
  );
}

export function DrawingNoPlacement({ className }: { className?: string }) {
  return (
    <Drawing className={className}>
      <path d="M20 72h56" {...line} />
      <rect x="24" y="52" width="14" height="20" rx="2" fill={PAPER} {...line} />
      <rect x="41" y="36" width="14" height="36" rx="2" fill={BLUE} {...line} />
      <rect x="58" y="58" width="14" height="14" rx="2" fill={PAPER} {...line} />
      <path d="m48 15 3 6 6.5 1-4.700 4.600 1.100 6.500-5.900-3.100-5.900 3.100 1.100-6.500L38.500 22l6.500-1Z" fill={AMBER} {...line} strokeWidth={2.500} />
      <Strike />
    </Drawing>
  );
}

export function DrawingNoDataSales({ className }: { className?: string }) {
  return (
    <Drawing className={className}>
      <path d="M26 20h34v52l-5.700-4-5.700 4-5.600-4-5.700 4-5.600-4-5.700 4Z" fill={PAPER} {...line} />
      <path d="M33 32h20M33 40h14M33 48h18" {...line} />
      <circle cx="65" cy="62" r="14" fill={AMBER} {...line} />
      <path d="M65 54v16M69 57.500c-6-3-10 3-4 4.500s2 8-4 4.500" {...line} strokeWidth={2.500} />
      <Strike />
    </Drawing>
  );
}

/** The friendly face of OpenAisle: a shelf tag, used where a price is missing. */
export function TagBuddy({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 120 132" fill="none" className={className}>
      <path d="M60 4v22" {...line} />
      <path d="M20 46 60 22l40 24v70a8 8 0 0 1-8 8H28a8 8 0 0 1-8-8Z" fill={PAPER} {...line} />
      <path d="M20 58h80v12H20Z" fill={AMBER} />
      <path d="M20 58h80M20 70h80" {...line} />
      <circle cx="60" cy="40" r="5" fill="var(--oa-paper)" {...line} />
      <circle cx="46" cy="88" r="4" fill={INK} />
      <circle cx="74" cy="88" r="4" fill={INK} />
      <path d="M48 101c7 7 17 7 24 0" {...line} />
      <circle cx="35" cy="99" r="4.500" fill="#ffb4a8" />
      <circle cx="85" cy="99" r="4.500" fill="#ffb4a8" />
    </svg>
  );
}

/** Stands in when a product has no photo yet. */
export function CartonPlaceholder({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 64 64" fill="none" className={className}>
      <path d="M18 24 26 12h14l6 12v30H18Z" fill={PAPER} {...line} strokeWidth={2.500} />
      <path d="M18 24h28M32 24l6-12" {...line} strokeWidth={2.500} />
      <path d="M18 34h28v11H18Z" fill="#c9d3ff" {...line} strokeWidth={2.500} />
    </svg>
  );
}

/** The amber pen stroke under one word of a headline. */
export function Swoosh({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 200 12" preserveAspectRatio="none" className={className}>
      <path d="M3 8C50 2 108 2 197 6" fill="none" stroke={AMBER} strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
