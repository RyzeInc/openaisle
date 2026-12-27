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
- **If Claude can't answer:** `lib/ml/visionClient.ts` tries Groq when
  `GROQ_API_KEY` is set.

### 🟡 Receipt parsing — Anthropic Claude / Groq
Same teacher/student path as shelf tags, plus `receiptLineTraining` as the
supervised corpus for our own matcher. Note that the *structured metadata*
(store, geo, totals, item count) is largely deterministic per chain — see
`docs/SHELF_TAG_TAXONOMY.md`. Chain-specific footer formats should migrate
from model inference to regex decode as they are documented, which removes
model dependency for those fields entirely.

### 🟡 Barcode → product identity — Open Food Facts and its sister sites
Asked only about a barcode or a name our own products don't have.

- **Kept for good:** `convex/offApi.ts` saves what a barcode lookup finds, and
  `convex/keep.ts` saves the listing chosen for a receipt line: name, brand,
  size, category, photo and `products.source`. The next lookup is ours. A name
  a shopper typed or corrected is never overwritten.
- **Order:** our products, Open Food Facts in English, other languages, its
  sister sites (beauty, pet food, other products), then UPCitemdb.
- **When one is down:** the shopper is told the search failed, not that nothing
  was found, and can always type the product in.
- **Exit:** the full database is downloadable under ODbL, and could be loaded
  into `products`. Not worth its size until there are many shoppers.
- **Attribution:** ODbL requires credit and share-alike for what we keep from
  it. Keep the credit wherever product data is shown.

### 🟡 Product images — Open Food Facts
`convex/keep.ts` copies the photo into our own storage when a product is kept,
and `scripts/after-deploy.sh` does the same for older products. The photos are
CC BY-SA, so the credit stays. UPCitemdb's photos belong to shops and are not
used.

### 🟡 Background map — VersaTiles
Map data from `tiles.versatiles.org`: free, no key, no promises. Our own colors
are in `lib/map/style.json` and our icons in `public/map/`. Its data is
OpenStreetMap's in the open Shortbread layout, so the only credit it needs on
the map is OpenStreetMap's. Don't add its ready-made styles or land cover data,
which need more.

- **If it stops:** pins and the store list still work on a plain background.
- **Exit:** `vector.openstreetmap.org` serves the same layout, so changing the
  address in the style is enough. The files can also be downloaded and hosted.

### 🟡 Where stores are — Nominatim / OpenStreetMap, US Census
A store added from a receipt is looked up once, on the server, and its
`lat`/`lng` are saved (`lib/placeStore.ts`, `convex/placeStores.ts`). Stores we
already have at that address are used first. Never look one up on a read path.
Nominatim allows one request a second and no heavy automated use; at most 50
stores can be added a day. The Census is only asked about stores OpenStreetMap
lists without a street number. Its own positions are on the street, often 200 m
from the store, so they're never saved.

- **If it stops:** new stores still save and can be chosen from the list. They
  aren't recognized by location. Each is tried again daily, five times.
- **Exit:** Nominatim can be self-hosted, or an admin can enter the position.

### ⚪ Platform vendors — Convex, Clerk
Database and auth. These are infrastructure choices rather than knowledge
dependencies; replacing them is a migration, not a capability gap. Out of
scope for this ledger, but worth noting they are not free of lock-in.

---

## Rules for new work

1. **Local-first ordering is mandatory.** Any lookup checks our own data
   before any external call. Already the pattern in `useProductLookup`
   (DB → OFF) and `productMatcher` (memory → DB → OFF).
2. **Every external call goes behind a provider interface** so a local
   implementation can replace it without touching callers. See
   `LabelProvider` and `ShorthandMemoryProvider` for the shape.
3. **Every external result is persisted.** A call we make twice for the same
   input is a bug — it means we failed to capture the answer.
4. **Record provenance.** Store where data came from (`products.source`,
   `trainingScans.provider`, `shorthandMemory.source`) so independence is
   measurable rather than assumed.
5. **New dependency ⇒ new row here**, with an exit path, before merge.
