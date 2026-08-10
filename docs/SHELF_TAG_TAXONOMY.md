# Shelf Tag Taxonomy

Field-level anatomy of US retail shelf tags, derived from real photographs.
This is the reference the `ShelfLabelData` schema and the vision prompt are
built against — when a new chain or tag variant shows up, document it here
first, then extend the schema.

> Why this file exists: tag layout is **chain-specific and stable**. Once you
> know Kroger's footer format, you know it for every Kroger sign in the
> country. That regularity is what makes a small specialized model viable.

---

## Universal fields (present on nearly every tag)

| Field | Notes |
|---|---|
| `displayPrice` | The big number. May be a multibuy total ("2 FOR 7.00"). |
| `unitPrice` + `unitBasis` | Legally required in most states. Often in **cents**: "10.8¢ per oz" → `0.108`. |
| `productName` | Heavily abbreviated on ESLs; store as printed. |
| `sizeText` | "24 oz", "3 pk.", "1 ea" |
| `sku` | Store item number. Position varies by chain. |

---

## ALDI (paper, colored callout blocks)

Observed variants: **PRICE DROPS** (red), **Fan Favorite**, **ALDI FINDS**,
**Clearance!** (red), **NEW!**

```
$1.69                    [PRICE DROPS]
Was $2.69
Raspberries
6 oz      $0.28 per oz.        5601
```

| Field | Example | Maps to |
|---|---|---|
| Callout block | "PRICE DROPS", "NEW!" | `badges[]`, `tagType` |
| Was-price | "Was $2.69" | `wasPrice` |
| Size (bottom-left) | "6 oz", "3 pk.", "1 ea" | `sizeText` |
| Unit price (bottom-center) | "$0.28 per oz.", "10.8¢ per oz" | `unitPrice`/`unitBasis` |
| Item code (bottom-right) | "5601", "714017" | `sku` |
| Date (clearance/finds) | "05/07/2025" | `priceValidUntil` |

Note: ALDI unit prices appear in **both** dollar and cent notation on
different tags — "$0.83 per ea." vs "56.2¢ per oz". Both must normalize to
dollars.

---

## Kroger ("LOVE TO SAVE HERE" sale signs, paper)

The richest metadata of any chain observed.

```
LOVE TO SAVE HERE.
(2 FOR) 7.00              SAVE 3.96 ON 2
CHEESE SINGLES
10.7 or 12-oz pkg. or Velveeta Cheese Slices, 16-oz pkg.
(1557) 0401 MEA 1218 71116   QUANTITY LIMITS PER HOUSEHOLD APPLY
```

**Footer decode — `(1557) 0401 MEA 1218 71116`:**

| Token | Meaning | Maps to |
|---|---|---|
| `(1557)` | Sequence number of the size within the print batch | `batchNumber` |
| `0401` | Ad start date, **MMDD** | `adStartDate` |
| `MEA` | Department: `GROC`, `DEL`, `BAK`, `PRO`, `MEA`, `DIS` | `department` |
| `1218` | Store number | `storeNumber` |
| `71116` | SKU | `sku` |

**Other Kroger specifics:**
- Savings block: "SAVE 3.96 ON 2" → `savingsAmount` 3.96, `savingsQuantity` 2.
- The savings block **alternates yellow/green on alternating weeks** when
  printed corporately. Colour therefore encodes print cycle, not meaning —
  do not treat it as a semantic signal.
- The description line can list **multiple sizes** ("10.7 or 12-oz") and even
  **a second product** ("or Velveeta Cheese Slices, 16-oz pkg."). One sign can
  price several items → `sizeAlternatives[]`, `secondaryItems[]`.
- "QUANTITY LIMITS PER HOUSEHOLD APPLY" → `quantityLimit`.

---

## Walmart (electronic shelf labels + paper clearance)

### ESL / e-ink
```
[ROLLBACK]                    54
DVE APA PCH&CT
$6.97              WAS $7.97
[UNIT PRICE $1.83 PER OZ]
UPC 0530      FAC 1 CAP 8   |||||||
```

| Field | Example | Maps to |
|---|---|---|
| Banner | "ROLLBACK" | `badges[]`, `tagType: rollback` |
| Abbreviated name | "DVE APA PCH&CT" | `productName` (as printed) |
| Was-price | "WAS $7.97" | `wasPrice` |
| Boxed unit price | "$1.83 PER OZ" | `unitPrice`/`unitBasis` |
| Partial UPC | "UPC 0530" | `upcFragment` (**not** a full barcode) |
| Planogram | "FAC 1 CAP 8" | `planogram.facing` / `.capacity` |
| Corner number | 54, 55, 56 | shelf position index |

### Paper clearance
```
[CLEARANCE]  BHG CTN WHT BKT FQ
             RETAIL PRICE          [3]
             $5                    [QR]
             WAS $24.96   3080     FAC 1 CAP 6
```

---

## The hard case: dense ESL shelves

A wide shot of a razor-blade aisle has ~6 ESL tags, each a few hundred pixels,
at an angle, behind glare. **Reading the printed text at that scale is not
realistic**, and shouldn't be attempted.

**The reliable path is the 2D code.** Every Walmart ESL prints a QR/DataMatrix.
`lib/scanner/zxingEngine.ts` now hints `QR_CODE` + `DATA_MATRIX` alongside the
product-barcode formats, so the existing barcode engine decodes these at
distances and angles where OCR fails completely.

Practical capture guidance:
1. If a 2D code is in frame → decode it; skip OCR.
2. Otherwise frame **one tag** filling the guide box.
3. A wide multi-tag shot should be treated as a *tag detection* problem
   (find tag rectangles, crop, read each) — not a single OCR pass.

---

## Nutrition callout panels

Some chains attach a nutrition rating panel below the price block
("better choice", Guiding Stars, NuVal):

```
3.59        21.7¢ PER OZ
EXAMPLE WHEAT CEREAL
|||||||||||||
[better choice]  Sugar 0g   Sodium 0mg
                 Fiber 6g   Sat Fat 0g
Serving Size: 1 1/4 Cup(s)  170 Cal
```

→ `nutritionCallout { program, servingSize, calories, sugarG, sodiumMg,
fiberG, satFatG }`

These tags may also print a **full barcode and a size range** ("10-16.5 OZ")
directly on the tag — the size range maps to `sizeMin`/`sizeMax` downstream.

---

## Adding a new chain

1. Photograph 3–5 tags covering regular / sale / clearance.
2. Document the layout and footer decode in this file.
3. Extend `ShelfLabelData` only if a genuinely new *kind* of field appears.
4. Add a footer-decode rule to the vision prompt in
   `app/api/ml/ocr-image/route.ts`.
5. Add a fixture-based test asserting the decode.

Chain-specific footer formats are **deterministic** — once documented they can
be parsed with a regex rather than a model, which is cheaper and exact.
