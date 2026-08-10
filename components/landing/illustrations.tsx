/**
 * Bespoke landing-page illustrations.
 *
 * The visual language is built around the **shelf tag** — the printed price
 * label clipped to a grocery shelf. It is the atomic unit of OpenAisle: the
 * thing you point a camera at, and the thing that becomes a public record.
 *
 * All art is inline SVG (no external assets, no icon-in-a-rounded-square) and
 * is theme-aware via Tailwind fill/stroke utilities.
 */

const INK = "text-zinc-900 dark:text-zinc-100";

/* ─────────────────────────────────────────────────────────────────────────
   Shared primitives
   ───────────────────────────────────────────────────────────────────────── */

/** Barcode strip — irregular bar widths so it reads as a real barcode. */
function Barcode({
  x,
  y,
  width,
  height,
  className = "fill-zinc-800 dark:fill-zinc-300",
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  className?: string;
}) {
  // Deterministic pseudo-random bar widths (no Math.random — must be pure).
  const widths = [2, 1, 3, 1, 1, 2, 4, 1, 2, 1, 3, 2, 1, 1, 3, 1, 2, 2, 1, 4, 1, 2, 1, 3];
  let cursor = 0;
  const bars: { bx: number; bw: number }[] = [];
  for (let i = 0; i < widths.length && cursor < width; i++) {
    const bw = widths[i];
    if (i % 2 === 0) bars.push({ bx: cursor, bw: Math.min(bw, width - cursor) });
    cursor += bw + 1;
  }
  return (
    <g transform={`translate(${x} ${y})`}>
      {bars.map(({ bx, bw }, i) => (
        <rect key={i} x={bx} y={0} width={bw} height={height} className={className} rx={0.3} />
      ))}
    </g>
  );
}

/** Camera scan reticle — four corner brackets. */
function ScanReticle({
  x,
  y,
  width,
  height,
  arm = 14,
  className = "stroke-[#4F6CFF]",
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  arm?: number;
  className?: string;
}) {
  const r = 6;
  return (
    <g
      transform={`translate(${x} ${y})`}
      className={className}
      fill="none"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={`M0 ${arm} V${r} Q0 0 ${r} 0 H${arm}`} />
      <path d={`M${width - arm} 0 H${width - r} Q${width} 0 ${width} ${r} V${arm}`} />
      <path d={`M${width} ${height - arm} V${height - r} Q${width} ${height} ${width - r} ${height} H${width - arm}`} />
      <path d={`M${arm} ${height} H${r} Q0 ${height} 0 ${height - r} V${height - arm}`} />
    </g>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   HERO — a shelf tag being scanned, resolving into nearby prices
   ───────────────────────────────────────────────────────────────────────── */

export function HeroShelfTag({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 460"
      className={className}
      role="img"
      aria-label="A grocery shelf tag being scanned, showing the price and how it compares at nearby stores"
    >
      {/* Soft backdrop wash */}
      <ellipse cx="215" cy="180" rx="185" ry="165" className="fill-[#EEF2FF] dark:fill-[#4F6CFF]/10" />

      {/* ── The shelf tag ─────────────────────────────────────────── */}
      <g transform="translate(60 44) rotate(-3 150 110)">
        {/* tag body */}
        <rect
          x="0"
          y="0"
          width="252"
          height="212"
          rx="14"
          className="fill-white dark:fill-zinc-800"
          stroke="currentColor"
          strokeOpacity="0.08"
        />
        {/* amber top rail — the signature of a shelf label */}
        <path d="M0 14 A14 14 0 0 1 14 0 H238 A14 14 0 0 1 252 14 V30 H0 Z" className="fill-[#F5A524]" />
        <circle cx="18" cy="15" r="4" className="fill-white/70" />

        {/* product name lines */}
        <rect x="20" y="48" width="132" height="11" rx="5.5" className="fill-zinc-300 dark:fill-zinc-600" />
        <rect x="20" y="66" width="86" height="9" rx="4.5" className="fill-zinc-200 dark:fill-zinc-700" />

        {/* the price — highlighted as the OCR target */}
        <rect
          x="14"
          y="92"
          width="150"
          height="62"
          rx="10"
          className="fill-[#4F6CFF]/8 dark:fill-[#4F6CFF]/20"
        />
        <text
          x="24"
          y="140"
          className="fill-zinc-900 dark:fill-white"
          style={{ font: "700 46px var(--font-geist-mono), ui-monospace, monospace" }}
        >
          $4.99
        </text>

        {/* unit price */}
        <text
          x="176"
          y="118"
          className="fill-zinc-400 dark:fill-zinc-500"
          style={{ font: "500 13px var(--font-geist-mono), ui-monospace, monospace" }}
        >
          $0.31
        </text>
        <text
          x="176"
          y="136"
          className="fill-zinc-400 dark:fill-zinc-500"
          style={{ font: "500 13px var(--font-geist-mono), ui-monospace, monospace" }}
        >
          / oz
        </text>

        {/* barcode + number */}
        <Barcode x={20} y={168} width={128} height={26} />
        <text
          x="176"
          y="188"
          className="fill-zinc-400 dark:fill-zinc-500"
          style={{ font: "500 12px var(--font-geist-mono), ui-monospace, monospace" }}
        >
          0 36000 29
        </text>

        {/* scan reticle framing the price */}
        <ScanReticle x={8} y={86} width={162} height={74} />
      </g>

      {/* ── Verified stamp ────────────────────────────────────────── */}
      <g transform="translate(268 62)">
        <circle cx="26" cy="26" r="26" className="fill-[#10B981]" />
        <path
          d="M16 27 l7 7 l14 -15"
          fill="none"
          stroke="white"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* ── Nearby prices card ────────────────────────────────────── */}
      <g transform="translate(38 288)">
        <rect
          x="0"
          y="0"
          width="344"
          height="150"
          rx="18"
          className="fill-white dark:fill-zinc-800"
          stroke="currentColor"
          strokeOpacity="0.08"
        />
        <text
          x="20"
          y="28"
          className="fill-zinc-400 dark:fill-zinc-500"
          style={{ font: "600 11px var(--font-geist-mono), ui-monospace, monospace", letterSpacing: "0.09em" }}
        >
          NEARBY
        </text>

        {[
          { store: "Corner Market", price: "$4.99", dist: "0.2 mi", best: true },
          { store: "Westside Grocery", price: "$5.29", dist: "0.8 mi", best: false },
          { store: "Hilltop Foods", price: "$5.49", dist: "1.4 mi", best: false },
        ].map((row, i) => {
          const y = 44 + i * 33;
          return (
            <g key={row.store} transform={`translate(14 ${y})`}>
              {row.best && (
                <rect x="0" y="0" width="316" height="29" rx="8" className="fill-[#10B981]/10" />
              )}
              {row.best && <circle cx="16" cy="14.5" r="4" className="fill-[#10B981]" />}
              <text
                x={row.best ? 30 : 30}
                y="19"
                className={row.best ? "fill-zinc-900 dark:fill-white" : "fill-zinc-500 dark:fill-zinc-400"}
                style={{ font: `${row.best ? 600 : 400} 13px var(--font-geist-sans), system-ui, sans-serif` }}
              >
                {row.store}
              </text>
              <text
                x="212"
                y="19"
                className="fill-zinc-400 dark:fill-zinc-500"
                style={{ font: "400 11px var(--font-geist-mono), ui-monospace, monospace" }}
              >
                {row.dist}
              </text>
              <text
                x="302"
                y="19"
                textAnchor="end"
                className={row.best ? "fill-[#10B981]" : "fill-zinc-600 dark:fill-zinc-300"}
                style={{ font: "700 14px var(--font-geist-mono), ui-monospace, monospace" }}
              >
                {row.price}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   HERO (search-first) — one search, every nearby store's price
   ───────────────────────────────────────────────────────────────────────── */

export function HeroSearchCompare({ className = "" }: { className?: string }) {
  const results = [
    { store: "Aldi", dist: "1.2 mi", price: "$2.49", best: true },
    { store: "Walmart", dist: "2.0 mi", price: "$2.98", best: false },
    { store: "Publix", dist: "0.6 mi", price: "$3.79", best: false },
    { store: "Fresh Market", dist: "3.1 mi", price: "$4.29", best: false },
  ];

  return (
    <svg
      viewBox="0 0 420 470"
      className={className}
      role="img"
      aria-label="Searching for grapes and comparing the price at four nearby grocery stores, with Aldi cheapest"
    >
      <ellipse cx="210" cy="200" rx="196" ry="180" className="fill-[#EEF2FF] dark:fill-[#4F6CFF]/10" />

      {/* ── Search field ───────────────────────────────────────────── */}
      <g transform="translate(26 22)">
        <rect
          x="0"
          y="0"
          width="368"
          height="58"
          rx="29"
          className="fill-white dark:fill-zinc-800"
          stroke="currentColor"
          strokeOpacity="0.08"
        />
        {/* magnifier */}
        <g transform="translate(24 18)">
          <circle cx="9" cy="9" r="8" className="fill-none stroke-zinc-400" strokeWidth="2.5" />
          <path d="M15 15 L21 21" className="stroke-zinc-400" strokeWidth="2.5" strokeLinecap="round" />
        </g>
        <text
          x="62"
          y="36"
          className="fill-zinc-900 dark:fill-white"
          style={{ font: "500 18px var(--font-geist-sans), system-ui, sans-serif" }}
        >
          grapes
        </text>
        {/* caret */}
        <rect x="126" y="20" width="2" height="20" rx="1" className="fill-[#4F6CFF]" />
        {/* near-me chip */}
        <g transform="translate(258 14)">
          <rect x="0" y="0" width="92" height="30" rx="15" className="fill-[#4F6CFF]/10" />
          <circle cx="18" cy="15" r="4.5" className="fill-none stroke-[#4F6CFF]" strokeWidth="2" />
          <circle cx="18" cy="15" r="1.5" className="fill-[#4F6CFF]" />
          <text
            x="31"
            y="19"
            className="fill-[#4F6CFF]"
            style={{ font: "600 11px var(--font-geist-mono), ui-monospace, monospace" }}
          >
            2 MILES
          </text>
        </g>
      </g>

      {/* ── Product being compared ─────────────────────────────────── */}
      <g transform="translate(26 96)">
        <rect
          x="0"
          y="0"
          width="368"
          height="66"
          rx="16"
          className="fill-white dark:fill-zinc-800"
          stroke="currentColor"
          strokeOpacity="0.08"
        />
        {/* grapes glyph */}
        <g transform="translate(18 12)">
          <rect x="0" y="0" width="42" height="42" rx="11" className="fill-[#F5A524]/15" />
          <g className="fill-[#7C3AED]" opacity="0.85">
            <circle cx="15" cy="20" r="4.4" />
            <circle cx="24" cy="20" r="4.4" />
            <circle cx="33" cy="20" r="4.4" />
            <circle cx="19.5" cy="27" r="4.4" />
            <circle cx="28.5" cy="27" r="4.4" />
            <circle cx="24" cy="34" r="4.4" />
          </g>
          <path d="M24 15 L24 9 Q24 6 28 6" className="stroke-[#10B981]" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </g>
        <text
          x="74"
          y="30"
          className="fill-zinc-900 dark:fill-white"
          style={{ font: "600 15px var(--font-geist-sans), system-ui, sans-serif" }}
        >
          Red Seedless Grapes
        </text>
        <text
          x="74"
          y="49"
          className="fill-zinc-400 dark:fill-zinc-500"
          style={{ font: "400 12px var(--font-geist-mono), ui-monospace, monospace" }}
        >
          2 lb bag
        </text>
        {/* spread */}
        <text
          x="350"
          y="29"
          textAnchor="end"
          className="fill-zinc-400 dark:fill-zinc-500"
          style={{ font: "600 10px var(--font-geist-mono), ui-monospace, monospace", letterSpacing: "0.08em" }}
        >
          SPREAD
        </text>
        <text
          x="350"
          y="49"
          textAnchor="end"
          className="fill-[#10B981]"
          style={{ font: "700 16px var(--font-geist-mono), ui-monospace, monospace" }}
        >
          $1.80
        </text>
      </g>

      {/* ── Store results ──────────────────────────────────────────── */}
      <text
        x="26"
        y="188"
        className="fill-zinc-400 dark:fill-zinc-500"
        style={{ font: "600 11px var(--font-geist-mono), ui-monospace, monospace", letterSpacing: "0.1em" }}
      >
        4 STORES NEARBY
      </text>

      {results.map((r, i) => (
        <g key={r.store} transform={`translate(26 ${200 + i * 60})`}>
          <rect
            x="0"
            y="0"
            width="368"
            height="50"
            rx="14"
            className={r.best ? "fill-[#10B981]" : "fill-white dark:fill-zinc-800"}
            stroke="currentColor"
            strokeOpacity={r.best ? 0 : 0.08}
          />
          {/* rank pip */}
          <circle
            cx="26"
            cy="25"
            r="9"
            className={r.best ? "fill-white/25" : "fill-zinc-100 dark:fill-zinc-700"}
          />
          <text
            x="26"
            y="29"
            textAnchor="middle"
            className={r.best ? "fill-white" : "fill-zinc-500 dark:fill-zinc-400"}
            style={{ font: "700 11px var(--font-geist-mono), ui-monospace, monospace" }}
          >
            {i + 1}
          </text>

          <text
            x="48"
            y="23"
            className={r.best ? "fill-white" : "fill-zinc-900 dark:fill-white"}
            style={{ font: "600 14px var(--font-geist-sans), system-ui, sans-serif" }}
          >
            {r.store}
          </text>
          <text
            x="48"
            y="39"
            className={r.best ? "fill-white/70" : "fill-zinc-400 dark:fill-zinc-500"}
            style={{ font: "400 11px var(--font-geist-mono), ui-monospace, monospace" }}
          >
            {r.dist}
          </text>

          {r.best && (
            <>
              <rect x="212" y="15" width="52" height="21" rx="10.5" className="fill-white/25" />
              <text
                x="238"
                y="30"
                textAnchor="middle"
                className="fill-white"
                style={{ font: "700 10px var(--font-geist-mono), ui-monospace, monospace", letterSpacing: "0.06em" }}
              >
                BEST
              </text>
            </>
          )}

          <text
            x="348"
            y="32"
            textAnchor="end"
            className={r.best ? "fill-white" : "fill-zinc-800 dark:fill-zinc-100"}
            style={{ font: "700 19px var(--font-geist-mono), ui-monospace, monospace" }}
          >
            {r.price}
          </text>
        </g>
      ))}
    </svg>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   TRUST — reputation earned by accuracy, under a pseudonym
   ───────────────────────────────────────────────────────────────────────── */

export function IllustrationTrust({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 300"
      className={className}
      role="img"
      aria-label="A contributor profile showing a pseudonymous handle, an accuracy score, and community points"
    >
      <rect x="8" y="12" width="344" height="276" rx="24" className="fill-[#ECFDF5] dark:fill-[#10B981]/10" />

      {/* contributor card */}
      <g transform="translate(40 44)">
        <rect
          x="0"
          y="0"
          width="280"
          height="96"
          rx="16"
          className="fill-white dark:fill-zinc-800"
          stroke="currentColor"
          strokeOpacity="0.08"
        />
        {/* masked avatar — identity deliberately absent */}
        <g transform="translate(20 22)">
          <circle cx="26" cy="26" r="26" className="fill-[#4F6CFF]/12" />
          <circle cx="26" cy="20" r="9" className="fill-[#4F6CFF]/45" />
          <path d="M9 45 a17 17 0 0 1 34 0 Z" className="fill-[#4F6CFF]/45" />
        </g>
        <text
          x="86"
          y="40"
          className="fill-zinc-900 dark:fill-white"
          style={{ font: "600 15px var(--font-geist-mono), ui-monospace, monospace" }}
        >
          @QuietBasket417
        </text>
        <text
          x="86"
          y="60"
          className="fill-zinc-400 dark:fill-zinc-500"
          style={{ font: "400 11px var(--font-geist-sans), system-ui, sans-serif" }}
        >
          no real name, no email shown
        </text>
        {/* streak chip */}
        <g transform="translate(86 70)">
          <rect x="0" y="0" width="86" height="20" rx="10" className="fill-[#F5A524]/15" />
          <text
            x="43"
            y="14"
            textAnchor="middle"
            className="fill-[#B4790F] dark:fill-[#F5A524]"
            style={{ font: "600 10px var(--font-geist-mono), ui-monospace, monospace" }}
          >
            12-DAY STREAK
          </text>
        </g>
      </g>

      {/* accuracy meter */}
      <g transform="translate(40 160)">
        <rect
          x="0"
          y="0"
          width="280"
          height="96"
          rx="16"
          className="fill-white dark:fill-zinc-800"
          stroke="currentColor"
          strokeOpacity="0.08"
        />
        <text
          x="20"
          y="28"
          className="fill-zinc-400 dark:fill-zinc-500"
          style={{ font: "600 10px var(--font-geist-mono), ui-monospace, monospace", letterSpacing: "0.1em" }}
        >
          PRICE ACCURACY
        </text>
        <text
          x="260"
          y="30"
          textAnchor="end"
          className="fill-[#10B981]"
          style={{ font: "700 20px var(--font-geist-mono), ui-monospace, monospace" }}
        >
          0.94
        </text>

        {/* track */}
        <rect x="20" y="42" width="240" height="9" rx="4.5" className="fill-zinc-100 dark:fill-zinc-700" />
        <rect x="20" y="42" width="226" height="9" rx="4.5" className="fill-[#10B981]" />

        <text
          x="20"
          y="76"
          className="fill-zinc-500 dark:fill-zinc-400"
          style={{ font: "400 11px var(--font-geist-sans), system-ui, sans-serif" }}
        >
          142 of 151 prices later confirmed
        </text>
        {/* points */}
        <text
          x="260"
          y="78"
          textAnchor="end"
          className="fill-zinc-800 dark:fill-zinc-100"
          style={{ font: "700 13px var(--font-geist-mono), ui-monospace, monospace" }}
        >
          1,480 pts
        </text>
      </g>
    </svg>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   TRUST PILLARS — small character illustrations
   ───────────────────────────────────────────────────────────────────────── */

export function IllustrationNoBrandMoney({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} role="img" aria-label="No money from brands">
      <circle cx="48" cy="48" r="44" className="fill-[#EEF2FF] dark:fill-[#4F6CFF]/12" />
      {/* banknote */}
      <g transform="rotate(-9 48 46)">
        <rect x="20" y="32" width="56" height="30" rx="5" className="fill-white dark:fill-zinc-800" stroke="currentColor" strokeOpacity="0.12" />
        <circle cx="48" cy="47" r="9" className="fill-none stroke-[#10B981]" strokeWidth="2.5" />
        <text
          x="48"
          y="52"
          textAnchor="middle"
          className="fill-[#10B981]"
          style={{ font: "700 13px var(--font-geist-mono), ui-monospace, monospace" }}
        >
          $
        </text>
        <rect x="25" y="37" width="9" height="3" rx="1.5" className="fill-zinc-200 dark:fill-zinc-600" />
        <rect x="62" y="54" width="9" height="3" rx="1.5" className="fill-zinc-200 dark:fill-zinc-600" />
      </g>
      {/* prohibition slash */}
      <circle cx="48" cy="47" r="30" className="fill-none stroke-[#EF4444]" strokeWidth="5" strokeOpacity="0.9" />
      <path d="M27 26 L69 68" className="stroke-[#EF4444]" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export function IllustrationNoAds({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} role="img" aria-label="No advertising">
      <circle cx="48" cy="48" r="44" className="fill-[#FEF6E7] dark:fill-[#F5A524]/12" />
      {/* megaphone */}
      <g transform="rotate(-14 48 48)">
        <path
          d="M32 40 H44 L66 27 V69 L44 56 H32 A4 4 0 0 1 28 52 V44 A4 4 0 0 1 32 40 Z"
          className="fill-white dark:fill-zinc-800"
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeWidth="1.5"
        />
        <path d="M36 56 V66 A4 4 0 0 0 44 66 V56" className="fill-white dark:fill-zinc-800" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1.5" />
        <path d="M72 40 h7 M72 48 h9 M72 56 h7" className="stroke-[#F5A524]" strokeWidth="3" strokeLinecap="round" />
      </g>
      <circle cx="48" cy="48" r="30" className="fill-none stroke-[#EF4444]" strokeWidth="5" />
      <path d="M27 27 L69 69" className="stroke-[#EF4444]" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export function IllustrationPrivate({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} role="img" aria-label="Your data stays private">
      <circle cx="48" cy="48" r="44" className="fill-[#ECFDF5] dark:fill-[#10B981]/12" />
      {/* receipt */}
      <path
        d="M28 26 h30 a4 4 0 0 1 4 4 v40 l-6 -4 l-6 4 l-6 -4 l-6 4 l-6 -4 l-4 3 V30 a4 4 0 0 1 4 -4 Z"
        className="fill-white dark:fill-zinc-800"
        stroke="currentColor"
        strokeOpacity="0.12"
        strokeWidth="1.5"
      />
      <path d="M34 38 h18 M34 46 h18 M34 54 h11" className="stroke-zinc-300 dark:stroke-zinc-600" strokeWidth="3" strokeLinecap="round" />
      {/* padlock */}
      <g transform="translate(52 42)">
        <path d="M8 12 V8 a8 8 0 0 1 16 0 v4" className="fill-none stroke-[#10B981]" strokeWidth="4" strokeLinecap="round" />
        <rect x="3" y="12" width="26" height="21" rx="5" className="fill-[#10B981]" />
        <circle cx="16" cy="22" r="3" className="fill-white" />
      </g>
    </svg>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   HOW IT WORKS — larger step illustrations
   ───────────────────────────────────────────────────────────────────────── */

/** Step 1 — point the camera, OCR reads the tag on-device. */
export function IllustrationScan({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 280" className={className} role="img" aria-label="Pointing a phone camera at a shelf tag to read the price on-device">
      <rect x="8" y="16" width="344" height="248" rx="24" className="fill-[#EEF2FF] dark:fill-[#4F6CFF]/10" />

      {/* shelf rail */}
      <rect x="44" y="188" width="272" height="10" rx="5" className="fill-zinc-300/70 dark:fill-zinc-600/60" />

      {/* the tag on the shelf */}
      <g transform="translate(64 108)">
        <rect x="0" y="0" width="150" height="86" rx="10" className="fill-white dark:fill-zinc-800" stroke="currentColor" strokeOpacity="0.1" />
        <path d="M0 10 A10 10 0 0 1 10 0 H140 A10 10 0 0 1 150 10 V19 H0 Z" className="fill-[#F5A524]" />
        <rect x="12" y="30" width="70" height="7" rx="3.5" className="fill-zinc-300 dark:fill-zinc-600" />
        <text
          x="12"
          y="63"
          className="fill-zinc-900 dark:fill-white"
          style={{ font: "700 26px var(--font-geist-mono), ui-monospace, monospace" }}
        >
          $3.49
        </text>
        <Barcode x={12} y={70} width={62} height={11} />
      </g>

      {/* OCR highlight + reticle over the price */}
      <ScanReticle x={68} y={140} width={104} height={40} arm={11} />

      {/* detection callout */}
      <g transform="translate(196 96)">
        <rect x="0" y="0" width="130" height="34" rx="17" className="fill-[#4F6CFF]" />
        <circle cx="19" cy="17" r="6" className="fill-white/90" />
        <text
          x="34"
          y="22"
          className="fill-white"
          style={{ font: "600 12px var(--font-geist-mono), ui-monospace, monospace" }}
        >
          PRICE FOUND
        </text>
      </g>
      <path d="M186 130 L176 152" className="stroke-[#4F6CFF]" strokeWidth="2.5" strokeDasharray="4 4" strokeLinecap="round" />

      {/* on-device chip badge */}
      <g transform="translate(196 146)">
        <rect x="0" y="0" width="132" height="30" rx="15" className="fill-white dark:fill-zinc-800" stroke="currentColor" strokeOpacity="0.1" />
        <rect x="12" y="9" width="12" height="12" rx="3" className="fill-none stroke-[#10B981]" strokeWidth="2" />
        <text
          x="32"
          y="19"
          className="fill-zinc-600 dark:fill-zinc-300"
          style={{ font: "500 11px var(--font-geist-sans), system-ui, sans-serif" }}
        >
          runs on-device
        </text>
      </g>
    </svg>
  );
}

/** Step 2 — the scan becomes a timestamped, confidence-scored record. */
export function IllustrationRecord({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 280" className={className} role="img" aria-label="A scanned price becoming a timestamped, confidence-scored public record">
      <rect x="8" y="16" width="344" height="248" rx="24" className="fill-[#ECFDF5] dark:fill-[#10B981]/10" />

      {/* stacked records */}
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${40 + i * 6} ${52 + i * 58})`}>
          <rect
            x="0"
            y="0"
            width="280"
            height="50"
            rx="12"
            className="fill-white dark:fill-zinc-800"
            stroke="currentColor"
            strokeOpacity="0.08"
          />
          {/* store dot */}
          <circle cx="26" cy="25" r="9" className="fill-[#4F6CFF]/15" />
          <circle cx="26" cy="25" r="3.5" className="fill-[#4F6CFF]" />
          {/* store + time */}
          <rect x="46" y="14" width={[86, 66, 76][i]} height="8" rx="4" className="fill-zinc-300 dark:fill-zinc-600" />
          <text
            x="46"
            y="38"
            className="fill-zinc-400 dark:fill-zinc-500"
            style={{ font: "500 10px var(--font-geist-mono), ui-monospace, monospace" }}
          >
            {["2 min ago", "18 min ago", "1 hr ago"][i]}
          </text>
          {/* price */}
          <text
            x="196"
            y="31"
            textAnchor="end"
            className="fill-zinc-900 dark:fill-white"
            style={{ font: "700 17px var(--font-geist-mono), ui-monospace, monospace" }}
          >
            {["$3.49", "$3.79", "$3.59"][i]}
          </text>
          {/* confidence pips */}
          <g transform="translate(212 21)">
            {[0, 1, 2].map((p) => (
              <rect
                key={p}
                x={p * 9}
                y="0"
                width="6"
                height="8"
                rx="2"
                className={p <= [2, 1, 2][i] ? "fill-[#10B981]" : "fill-zinc-200 dark:fill-zinc-600"}
              />
            ))}
          </g>
          {/* verified check */}
          <g transform="translate(248 15)">
            <circle cx="10" cy="10" r="10" className="fill-[#10B981]/12" />
            <path d="M5.5 10.5 l3 3 l6 -6.5" fill="none" className="stroke-[#10B981]" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
      ))}
    </svg>
  );
}

/** Step 3 — basket totalled across nearby stores. */
export function IllustrationCompare({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 280" className={className} role="img" aria-label="A shopping basket totalled across three nearby stores, with the cheapest highlighted">
      <rect x="8" y="16" width="344" height="248" rx="24" className="fill-[#FEF6E7] dark:fill-[#F5A524]/10" />

      {/* basket */}
      <g transform="translate(30 48)">
        <path
          d="M6 22 h84 l-9 52 a8 8 0 0 1 -8 7 H23 a8 8 0 0 1 -8 -7 Z"
          className="fill-white dark:fill-zinc-800"
          stroke="currentColor"
          strokeOpacity="0.12"
          strokeWidth="1.5"
        />
        <path d="M30 22 V13 a18 18 0 0 1 36 0 v9" fill="none" className="stroke-[#F5A524]" strokeWidth="4" strokeLinecap="round" />
        <path d="M33 40 v26 M48 40 v26 M63 40 v26" className="stroke-zinc-200 dark:stroke-zinc-600" strokeWidth="3" strokeLinecap="round" />
        <text
          x="48"
          y="103"
          textAnchor="middle"
          className="fill-zinc-500 dark:fill-zinc-400"
          style={{ font: "600 11px var(--font-geist-mono), ui-monospace, monospace", letterSpacing: "0.08em" }}
        >
          12 ITEMS
        </text>
      </g>

      {/* connector */}
      <path d="M132 88 h26" className="stroke-zinc-300 dark:stroke-zinc-600" strokeWidth="2.5" strokeDasharray="5 5" strokeLinecap="round" />

      {/* store totals */}
      {[
        { name: "Corner Market", total: "$34.21", best: true },
        { name: "Hilltop Foods", total: "$37.10", best: false },
        { name: "Westside", total: "$39.87", best: false },
      ].map((row, i) => (
        <g key={row.name} transform={`translate(166 ${52 + i * 62})`}>
          <rect
            x="0"
            y="0"
            width="164"
            height="50"
            rx="12"
            className={row.best ? "fill-[#10B981]" : "fill-white dark:fill-zinc-800"}
            stroke="currentColor"
            strokeOpacity={row.best ? 0 : 0.08}
          />
          <text
            x="16"
            y="21"
            className={row.best ? "fill-white/80" : "fill-zinc-400 dark:fill-zinc-500"}
            style={{ font: "500 10px var(--font-geist-sans), system-ui, sans-serif" }}
          >
            {row.name}
          </text>
          <text
            x="16"
            y="39"
            className={row.best ? "fill-white" : "fill-zinc-800 dark:fill-zinc-100"}
            style={{ font: "700 18px var(--font-geist-mono), ui-monospace, monospace" }}
          >
            {row.total}
          </text>
          {row.best && (
            <>
              <rect x="104" y="14" width="46" height="22" rx="11" className="fill-white/25" />
              <text
                x="127"
                y="29"
                textAnchor="middle"
                className="fill-white"
                style={{ font: "700 10px var(--font-geist-mono), ui-monospace, monospace", letterSpacing: "0.06em" }}
              >
                BEST
              </text>
            </>
          )}
        </g>
      ))}
    </svg>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   Decorative
   ───────────────────────────────────────────────────────────────────────── */

/** Organic wave divider — softer than a hard section edge. */
export function WaveDivider({
  className = "",
  flip = false,
}: {
  className?: string;
  flip?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 1440 120"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`w-full ${flip ? "rotate-180" : ""} ${className}`}
    >
      <path d="M0 64 C 180 8, 340 8, 520 44 C 700 80, 860 108, 1040 88 C 1180 72, 1320 36, 1440 26 L1440 120 L0 120 Z" />
    </svg>
  );
}

/** Thin barcode rule used as a section accent. */
export function BarcodeRule({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 16" className={className} aria-hidden="true">
      <Barcode x={0} y={0} width={200} height={16} className="fill-current" />
    </svg>
  );
}

export { INK };
