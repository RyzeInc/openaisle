# OpenAisle Seed Data — Quick Reference Card

## ⚡ TL;DR

Created `convex/seeds.ts` with three mutations to seed test data for the trust system:

### Main Mutation
```bash
npx convex run seeds:seedPriceObservations
```

**Output:** ~60 price observations + 60 contribution logs (configurable 30–300)

---

## 🚀 How to Run

### Option 1: Convex Dashboard (Easiest)
1. Go to [dashboard.convex.dev](https://dashboard.convex.dev)
2. Find `seeds:seedPriceObservations` under Functions → Mutations
3. Click **Test** → **Send**
4. Watch it create ~60 observations in seconds

### Option 2: CLI
```bash
cd /Users/desel/Documents/openaisle
npx convex run seeds:seedPriceObservations
```

### Option 3: Custom Parameters
```bash
# Small test (20 observations)
npx convex run seeds:seedPriceObservations -a '{"productLimit": 5, "storeLimit": 2, "obsPerCombo": 2}'

# Large dataset (180 observations)
npx convex run seeds:seedPriceObservations -a '{"productLimit": 15, "storeLimit": 4, "obsPerCombo": 3}'
```

---

## 📊 What Gets Created

| Item | Count | Details |
|------|-------|---------|
| Products | 10 | First 10 from DB |
| Stores | 3 | First 3 from DB |
| Observations | ~60 | 2–3 per combo |
| Contribution Logs | ~60 | Full audit trail |
| Photo Verification | ~30 | 50% of observations |
| Price Range | $0.50–$100 | ±5% variance |
| Dates | Last 7 days | Random distribution |
| Observer Reputation | 60–90 | Realistic range |

---

## ✅ Verify It Worked

```bash
npx convex run seeds:verifySeedData
```

Expected output:
```json
{
  "seedObservations": 60,
  "observationsWithPhotos": 30,
  "averageObservationPrice": 5023
}
```

---

## 🧹 Clean Up

When done testing:
```bash
npx convex run seeds:cleanupSeedData
```

This removes all seed data safely (preserves non-seed data).

---

## 📁 Files Changed

| File | Status | Purpose |
|------|--------|---------|
| `convex/seeds.ts` | NEW | Mutation implementation (340 lines) |
| `convex/index.ts` | UPDATED | Added export `seeds` |
| `SEED_DATA_GUIDE.md` | NEW | Full user guide |
| `IMPLEMENTATION_SUMMARY.md` | NEW | Technical details |

**Zero breaking changes. No schema modifications.**

---

## 🎯 Ready For

✅ Trust system testing  
✅ Consensus calculation  
✅ Data quality scoring  
✅ Market dashboard stats  
✅ Observer reputation weighting

---

## ⚙️ Mutation Overview

### `seedPriceObservations`
- **Input:** productLimit, storeLimit, obsPerCombo (all optional)
- **Output:** counts + metadata
- **Time:** ~2–5 seconds for default (60 observations)

### `verifySeedData`
- **Input:** None
- **Output:** Statistics (total, photos, avg price)
- **Use:** Validate seed run

### `cleanupSeedData`
- **Input:** None
- **Output:** Delete counts
- **Use:** Remove test data safely

---

## 🔍 Key Details

- **Schema:** All fields aligned with existing schema (NO CHANGES)
- **Idempotent:** Can be run multiple times
- **Safe:** Cleanup removes seed data without affecting others
- **Observable:** Includes verification utilities
- **Realistic:** ±5% price variance, random dates, 50% photos
- **Documented:** Full guide included (`SEED_DATA_GUIDE.md`)

---

## 🐛 Troubleshooting

| Error | Solution |
|-------|----------|
| "No products found" | Run `npx convex run products:seedSampleProducts` first |
| "No stores found" | Run `npx convex run stores:ensureSeeded` first |
| Type errors | Ensure using updated `convex/index.ts` |

---

## 📖 Full Documentation

- **Setup & Usage:** See `SEED_DATA_GUIDE.md`
- **Technical Details:** See `IMPLEMENTATION_SUMMARY.md`
- **Code Location:** `/Users/desel/Documents/openaisle/convex/seeds.ts`

---

**Status:** ✅ Ready to use  
**Date:** 2026-02-26  
**Version:** 1.0
