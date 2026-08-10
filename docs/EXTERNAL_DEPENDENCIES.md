# External Dependency Ledger

**Standing principle:** external services are permitted as a *bootstrap* — to
build our knowledge base — but every capability must have a documented,
funded path to running without them. No capability ships with a permanent
hard dependency on an outside API.

This file is the register. **Adding a new external call means adding a row
here with a real exit path.** A dependency without an exit path is a bug.

Measure progress with `GET /api/admin/export-dataset?format=stats`, which
reports self-sufficiency per capability (see `convex/selfSufficiency.ts`).

---

## Status legend

| | Meaning |
|---|---|
| 🟢 | Independent — runs with no external call |
| 🟡 | Bootstrapping — external now, exit path built and data accumulating |
| 🔴 | Dependent — no exit path implemented yet |

---

## Ledger

### 🟢 Barcode decoding — ZXing
On-device library, no network. Handles UPC/EAN/CODE-128 and (since the ESL
work) QR/DataMatrix. **Already independent.** Nothing to do.

### 🟢 Receipt shorthand → product — learned memory
`convex/shorthandMemory.ts`. First encounter of a shorthand may consult OFF;
every encounter afterwards is answered from our own DB, free and instant.
**Independence increases monotonically with use.** The `estimatedLookupsSaved`
metric quantifies it.

### 🟡 Shelf-tag reading — Anthropic Claude / Groq
- **Now:** vision LLM reads tags and produces the structured label.
- **Exit:** knowledge distillation. Every scan stores an (image → label) pair
  (`trainingScans.labelJson`); user corrections become gold labels. At ~1,500
  examples, fine-tune a small model, export ONNX to `public/models/`.
  `LocalOnnxLabelProvider` **auto-activates** on the manifest — the swap is a
  file drop, not a code change (`lib/scanner/labelProvider.ts`).
- **Remaining work:** the decoder for the trained model's output.
- **Track:** `corpusStats.progressPct`.

### 🟡 Receipt parsing — Anthropic Claude / Groq
Same teacher/student path as shelf tags, plus `receiptLineTraining` as the
supervised corpus for our own matcher. Note that the *structured metadata*
(store, geo, totals, item count) is largely deterministic per chain — see
`docs/SHELF_TAG_TAXONOMY.md`. Chain-specific footer formats should migrate
from model inference to regex decode as they are documented, which removes
model dependency for those fields entirely.

### 🔴 Barcode → product identity — Open Food Facts API
**The most critical dependency, and the least obvious.** Called from ~13
files. Every uncached barcode scan hits `world.openfoodfacts.org`.

- **Risk:** OFF is a volunteer nonprofit. No SLA, explicit rate-limit
  guidance, and outages are not unheard of. Our core user action depends on it.
- **Why distillation does not apply:** a product catalog is *data*, not a
  learned skill. It cannot be inferred from usage — it must be obtained.
- **Exit:** OFF publishes complete database dumps under ODbL (CSV / JSONL /
  MongoDB). Ingest a US-filtered subset into our own `products` table and
  serve lookups locally, refreshing the dump periodically. The repo previously
  carried `filtered-en.openfoodfacts.org.products.csv` for exactly this.
- **Interim mitigation already in place:** `useProductLookup` checks our DB
  first and caches every OFF result, so the catalog self-populates from real
  scans. `products.source` records provenance, which is what
  `selfSufficiency.ts` measures.
- **Attribution note:** ODbL requires attribution and share-alike on derived
  databases. Keep OFF credited wherever product data is surfaced.

### 🔴 Product images — OFF CDN
`images.openfoodfacts.org` is whitelisted in `next.config.ts` and product
images are hotlinked. This is both a dependency and a latency cost, and it
leaks user traffic to a third party.
- **Exit:** copy images into our own storage on first fetch (the
  `imageUrlOriginal` column already exists for exactly this re-fetch path).

### 🔴 Geocoding — Nominatim / OpenStreetMap
Used for store location lookup. Nominatim's usage policy forbids heavy
automated use.
- **Exit:** geocode **once** at store-creation time and persist `lat`/`lng`
  (columns exist). Never geocode on a read path. Low volume, low effort.

### ⚪ Platform vendors — Convex, Clerk
Database and auth. These are infrastructure choices rather than knowledge
dependencies; replacing them is a migration, not a capability gap. Out of
scope for this ledger, but worth noting they are not free of lock-in.

---

## Rules for new work

1. **Local-first ordering is mandatory.** Any lookup checks our own data
   before any external call. Already the pattern in `useProductLookup`
   (DB → OFF) and `productMatcher` (memory → OFF).
2. **Every external call goes behind a provider interface** so a local
   implementation can replace it without touching callers. See
   `LabelProvider` and `ShorthandMemoryProvider` for the shape.
3. **Every external result is persisted.** A call we make twice for the same
   input is a bug — it means we failed to capture the answer.
4. **Record provenance.** Store where data came from (`products.source`,
   `trainingScans.provider`, `shorthandMemory.source`) so independence is
   measurable rather than assumed.
5. **New dependency ⇒ new row here**, with an exit path, before merge.
