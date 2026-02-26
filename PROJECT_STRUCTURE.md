# OpenAisle Project Structure

## Critical Folders
- **CRITICAL:** `app/` — Next.js app router (pages, API routes)
  - `app/api/` — Backend API endpoints (pricing, disputes, confidence, training)
  - `app/[routes]` — Frontend pages (scan, product, search, admin, leaderboard)
  
- **CRITICAL:** `convex/` — Backend DB schema & mutations
  - `schema.ts` — Data model (products, priceObservations, disputes, etc.)
  - `mutations.ts` — Write operations
  - `queries.ts` — Read operations
  - **CONTAINS SEED DATA** (to be removed):
    - `seeds.ts` — Price observation seeding
    - `taxonomySeed.ts` — Category taxonomy seeding

- **CRITICAL:** `components/` — Reusable React components
  - `prices/` — Price display, confidence badges, dispute badges
  - `leaderboard/` — Leaderboard widget
  - `ui/` — Base UI (buttons, cards, modals)

- **CRITICAL:** `lib/` — Utilities & hooks
  - `useConfidenceData.ts` — Confidence + dispute hook
  - Convex client setup

## High Priority Folders
- `public/` — Static assets (images, icons)
- `ios/` — iOS/Capacitor mobile setup
- `next.config.ts` — Build configuration

## Medium Priority
- `scripts/` — Utility scripts
  - **REMOVE:** `off_csv_to_seed.mjs`, `off_csv_to_seed.py`
  - **REMOVE:** `seedPriceObservations.ts`
  - Keep: `ios-dev-setup.sh`, `iphone-cli.sh`, etc.

## Documentation (Reference)
- `00_START_HERE.md` — Overview
- `IMPLEMENTATION_SUMMARY.md` — Feature summary
- `LAUNCH_ROADMAP_ONE_PAGE.md` — Roadmap
- Various markdown files — Implementation details

## Current Build Status
- **Compilation Error:** ConfidenceBadge import issue (fixable)
- **Leaderboard:** ~2 min remaining
- **SeedData:** Ready to remove (all references)

## Next Actions
1. Remove all seeding code (seeds.ts, taxonomySeed.ts, off_csv_to_seed.*)
2. Fix TypeScript compilation error in PriceWithConfidence
3. Complete leaderboard widget
4. Prepare for crowdsourced-only launch
