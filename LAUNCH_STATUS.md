# OpenAisle — Launch Status

_Single source of truth for launch readiness. Supersedes the scattered
`*_SUMMARY` / `*_COMPLETE` / `DO_THIS_NOW` / `MONDAY_MORNING` status notes._

Last verified: 2026-07-19

## What OpenAisle is

A crowdsourced grocery **price-tracking and product-scanning** app (Yuka-inspired,
original branding). Users scan barcodes and price tags with their camera
(on-device OCR/ML — Tesseract, ONNX/YOLOv8, ZXing), contribute price observations
and receipts, and the app aggregates them into a normalized "market" of prices
with confidence scoring, disputes, leaderboards, achievements, and social posts.

**Stack:** Next.js 16 / React 19 (App Router) · Convex backend · Clerk auth ·
Groq LLM · Capacitor iOS wrapper + PWA. Web → Vercel, backend → Convex,
mobile → App Store / PWA.

## Quality gates (current)

| Gate | Command | Status |
|------|---------|--------|
| Production build | `npm run build` | ✅ Passes |
| Type check | `npx tsc --noEmit` | ✅ Clean |
| Lint | `npm run lint` | ✅ 0 errors (warnings only, non-blocking) |
| Tests | `npm test` | ✅ 52 passed, 11 skipped (corpus-gated) |

CI (`.github/workflows/ci.yml`) runs lint + type-check + build as blocking steps.

## Configuration required

Copy `.env.example` → `.env.local` and set:

- **Clerk**: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`
- **Convex**: `NEXT_PUBLIC_CONVEX_URL`, `CONVEX_DEPLOYMENT` (required for build)
- **Groq** (server-only, receipt/ML features): `GROQ_API_KEY`
  — ⚠️ do **not** use the `NEXT_PUBLIC_` prefix; that leaks the key to the browser.

## Testing model

- **`__tests__/unit/coreLogic.test.ts`** — real unit tests over shipping code
  (barcode check-digit/validation/normalization, price parsing/formatting).
  These run everywhere and are the meaningful regression signal.
- **`__tests__/integration/` + `__tests__/accuracy/`** — receipt-pipeline
  benchmarks. They drive mock clients and require a labeled receipt corpus.
  When no corpus is present they **skip honestly** (they no longer fake a pass).
  Point `CORPUS_PATH` at a real corpus, or add fixtures under
  `__tests__/fixtures/corpus/<store>/good-lighting/`, to exercise them.

## Known remaining work (not launch-blocking)

- **"Coming soon" features** (graceful toasts, honestly labeled): scan batch-save
  and product-search modal in `app/scan/ScanTab.tsx`; some basket swap options.
- **Stubs**: `lib/scanner/scanditEngine.ts` is a placeholder engine;
  `lib/receipt/productMatcher.ts` historical-match query is a TODO.
- **`no-explicit-any` warnings** (~180) — pay down incrementally; not runtime bugs.
- **Accuracy benchmarks** are mock-driven; wire to real Groq/Convex and expand the
  corpus before trusting the reported precision/recall numbers.

## Repo hygiene notes

- Large data/model artifacts (`yolov8n.pt`, `filtered-en...products.csv`) are now
  git-ignored — they are dev inputs, not needed at runtime (the app loads ONNX
  models from `public/models/`).
