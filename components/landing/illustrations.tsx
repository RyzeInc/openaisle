/**
 * Inline SVG art shared by onboarding and the public pages.
 *
 * The visual language is built around the **shelf tag**, the printed price
 * label clipped to a grocery shelf. It is the thing you point a camera at, and
 * the thing that becomes a public record.
 */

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
  // The pattern repeats until the strip is full.
  for (let i = 0; cursor < width; i++) {
    const bw = widths[i % widths.length];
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
   HOW IT WORKS — larger step illustrations
   ───────────────────────────────────────────────────────────────────────── */

/** Step 1 — point the camera and the tag is read. */
export function IllustrationScan({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 280" className={className} role="img" aria-label="Pointing a phone camera at a shelf tag to read the price">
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

/** Thin barcode rule used as a section accent. */
export function BarcodeRule({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 16" className={className} aria-hidden="true">
      <Barcode x={0} y={0} width={200} height={16} className="fill-current" />
    </svg>
  );
}
