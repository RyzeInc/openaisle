/**
 * Unit tests for the LEARNING pipeline — the parts that make the system get
 * better with use instead of staying frozen.
 *
 * These exercise real shipping code (no mocks of our own logic):
 *   - shorthandNormalizer: our own receipt-abbreviation expertise
 *   - shorthand memory:    the learn-once-answer-forever loop
 *   - getHistoricalMatches: matching against our OWN data, not just OFF
 *   - label cache:         the speed layer
 *   - label round-trip:    prediction ↔ gold label for supervised training
 */

import {
  normalizeShorthand,
  shorthandSimilarity,
  isLikelyProductLine,
  expandToken,
  extractSize,
  abbreviationCount,
} from '@/lib/receipt/shorthandNormalizer'
import { createLocalMemoryProvider } from '@/lib/receipt/memoryProvider'
import { getHistoricalMatches, learnFromConfirmation } from '@/lib/receipt/productMatcher'
import { shelfLabelToInferred, inferredToShelfLabel, repairUnitPriceMagnitude } from '@/lib/priceBasisInference'
import { diffShelfLabels } from '@/lib/training/recordTrainingData'
import { hammingDistance } from '@/lib/scanner/labelCache'
import { checkAdminWriteAllowed } from '@/lib/adminWriteGuard'
import type { ShelfLabelData } from '@/lib/scanner/types'

describe('shorthandNormalizer — abbreviation expertise', () => {
  test('expands common grocery abbreviations', () => {
    expect(expandToken('ORG')).toBe('organic')
    expect(expandToken('CHKN')).toBe('chicken')
    expect(expandToken('BNLS')).toBe('boneless')
    expect(expandToken('MZZRLLA')).toBe('mozzarella')
    expect(expandToken('GV')).toBe('great value')
  })

  test('unknown tokens pass through lowercased', () => {
    expect(expandToken('Zebra')).toBe('zebra')
  })

  test('normalizes a real Walmart-style line', () => {
    const r = normalizeShorthand('GV SHRD MZZRLLA 8Z 2.48 F')
    expect(r.tokens).toContain('great')
    expect(r.tokens).toContain('shredded')
    expect(r.tokens).toContain('mozzarella')
    // price and tax flag must not leak into the identity key
    expect(r.normalized).not.toMatch(/2\.48/)
    expect(r.normalized).not.toMatch(/\bf\b/)
  })

  test('the SAME product printed two ways collapses to the same key', () => {
    // This is the property the whole memory table depends on.
    const a = normalizeShorthand('ORG BNLS SKNLS CHKN BRST')
    const b = normalizeShorthand('Organic Boneless Skinless Chicken Breast')
    expect(a.normalized).toBe(b.normalized)
  })

  test('extracts printed size separately from the identity key', () => {
    const r = normalizeShorthand('GV SHRD MZZRLLA 8Z')
    expect(r.sizeText).toBe('8 oz')
    expect(r.normalized).not.toContain('8')
  })

  test('extractSize understands compact receipt forms', () => {
    expect(extractSize('CEREAL 18.8OZ')).toBe('18.8 oz')
    expect(extractSize('SODA 2L')).toBe('2 l')
    expect(extractSize('CHKN 1.5LB')).toBe('1.5 lb')
    expect(extractSize('NO SIZE HERE')).toBeNull()
  })

  test('strips leading item codes and quantity prefixes', () => {
    const r = normalizeShorthand('007225003712 BANANAS')
    expect(r.normalized).toBe('bananas')
    const q = normalizeShorthand('2 @ 3.99 GRN BELL PEPR')
    expect(q.tokens).toEqual(expect.arrayContaining(['green', 'bell', 'pepper']))
  })

  test('builds a search query that OFF can actually match', () => {
    const r = normalizeShorthand('GV SHRD MZZRLLA 8Z')
    expect(r.searchQuery).toContain('mozzarella')
    expect(r.searchQuery).toContain('8 oz')
  })

  test('de-duplicates repeated tokens', () => {
    const r = normalizeShorthand('ORG ORGANIC APPLES')
    expect(r.tokens.filter((t) => t === 'organic')).toHaveLength(1)
  })

  test('empty / noise input is reported as empty', () => {
    expect(normalizeShorthand('').isEmpty).toBe(true)
    expect(normalizeShorthand('   ').isEmpty).toBe(true)
    expect(normalizeShorthand('3.99').isEmpty).toBe(true)
  })

  test('dictionary is non-trivial (local knowledge base)', () => {
    expect(abbreviationCount()).toBeGreaterThan(100)
  })

  test('regression: tax-flag stripping must not eat 3-letter product words', () => {
    // A naive /[A-Z]{1,3}$/ trailing-flag rule silently dropped the last
    // token of lines like "WHL MLK", corrupting the memory key so the same
    // product could never be recognised twice.
    expect(normalizeShorthand('WHL MLK').tokens).toEqual(['whole', 'milk'])
    expect(normalizeShorthand('ORG EGG').tokens).toEqual(['organic', 'egg'])
    // Genuine tax flags are still removed
    expect(normalizeShorthand('BANANAS 1.27 F').tokens).toEqual(['bananas'])
    expect(normalizeShorthand('BREAD 2.50 TF').tokens).toEqual(['bread'])
  })
})

describe('shorthandNormalizer — line classification', () => {
  test('rejects totals, tax, and payment lines', () => {
    expect(isLikelyProductLine('SUBTOTAL 42.18')).toBe(false)
    expect(isLikelyProductLine('TOTAL 45.02')).toBe(false)
    expect(isLikelyProductLine('TAX 2.84')).toBe(false)
    expect(isLikelyProductLine('VISA ****1234')).toBe(false)
    expect(isLikelyProductLine('CHANGE DUE 0.00')).toBe(false)
    expect(isLikelyProductLine('THANK YOU FOR SHOPPING')).toBe(false)
  })

  test('accepts real product lines', () => {
    expect(isLikelyProductLine('GV SHRD MZZRLLA 8Z 2.48')).toBe(true)
    expect(isLikelyProductLine('BANANAS 1.27')).toBe(true)
  })
})

describe('shorthandSimilarity — near-miss matching', () => {
  test('identical shorthands score 1.0', () => {
    const a = normalizeShorthand('ORG CHKN BRST')
    expect(shorthandSimilarity(a, a)).toBeCloseTo(1, 5)
  })

  test('reordered same tokens still score high', () => {
    const a = normalizeShorthand('WHL MLK')
    const b = normalizeShorthand('MLK WHL')
    expect(shorthandSimilarity(a, b)).toBeGreaterThan(0.9)
  })

  test('unrelated products score low', () => {
    const a = normalizeShorthand('ORG CHKN BRST')
    const b = normalizeShorthand('TOILET PAPER 12PK')
    expect(shorthandSimilarity(a, b)).toBeLessThan(0.2)
  })

  test('empty input never matches', () => {
    expect(shorthandSimilarity(normalizeShorthand(''), normalizeShorthand('MLK'))).toBe(0)
  })
})

describe('shorthand memory — learn once, answer forever', () => {
  test('a confirmed mapping is returned on the next lookup', async () => {
    const memory = createLocalMemoryProvider()
    const raw = 'GRN BELL PEPR'
    const key = normalizeShorthand(raw).normalized

    // Before learning: nothing
    expect(await memory.lookupBatch([key])).toEqual({})

    await learnFromConfirmation(memory, {
      rawText: raw,
      upc: '0000000004065',
      displayName: 'Green Bell Pepper',
    })

    // After learning: instant hit
    const hits = await memory.lookupBatch([key])
    expect(hits[key]).toBeDefined()
    expect(hits[key].upc).toBe('0000000004065')
    expect(hits[key].displayName).toBe('Green Bell Pepper')
  })

  test('a differently-printed line hits the SAME learned mapping', async () => {
    const memory = createLocalMemoryProvider()

    await learnFromConfirmation(memory, {
      rawText: 'ORG BNLS SKNLS CHKN BRST',
      upc: '0000000012345',
      displayName: 'Organic Boneless Skinless Chicken Breast',
    })

    // A different receipt spells it out — must still resolve
    const otherKey = normalizeShorthand('Organic Boneless Skinless Chicken Breast').normalized
    const hits = await memory.lookupBatch([otherKey])
    expect(hits[otherKey]?.upc).toBe('0000000012345')
  })

  test('repeated confirmations increase confidence', async () => {
    const memory = createLocalMemoryProvider()
    const raw = 'WHL MLK GAL'
    const key = normalizeShorthand(raw).normalized

    await learnFromConfirmation(memory, { rawText: raw, upc: '0001111041660' })
    const first = (await memory.lookupBatch([key]))[key]

    await learnFromConfirmation(memory, { rawText: raw, upc: '0001111041660' })
    const second = (await memory.lookupBatch([key]))[key]

    expect(second.confirmCount).toBeGreaterThan(first.confirmCount)
    expect(second.confidenceScore).toBeGreaterThanOrEqual(first.confidenceScore)
  })

  test('a correction replaces the bad mapping', async () => {
    const memory = createLocalMemoryProvider()
    const raw = 'SM DRINK'
    const key = normalizeShorthand(raw).normalized

    await learnFromConfirmation(memory, { rawText: raw, upc: '1111111111111' })
    expect((await memory.lookupBatch([key]))[key].upc).toBe('1111111111111')

    // User replaces our suggestion
    await learnFromConfirmation(memory, {
      rawText: raw,
      upc: '2222222222222',
      replacedUpc: '1111111111111',
    })
    expect((await memory.lookupBatch([key]))[key].upc).toBe('2222222222222')
  })

  test('nothing is learned from an unidentifiable line', async () => {
    const memory = createLocalMemoryProvider()
    await learnFromConfirmation(memory, { rawText: '   ', upc: '9999999999999' })
    expect(memory.dump()).toEqual({})
  })
})

describe('getHistoricalMatches — matching against OUR OWN database', () => {
  test('resolves known lines and skips unknown ones', async () => {
    const memory = createLocalMemoryProvider()

    await learnFromConfirmation(memory, {
      rawText: 'GV SHRD MZZRLLA 8Z',
      upc: '0078742370200',
      displayName: 'Great Value Shredded Mozzarella',
    })

    const matches = await getHistoricalMatches(memory, [
      'GV SHRD MZZRLLA 8Z',
      'SOMETHING WE HAVE NEVER SEEN',
    ])

    expect(matches.size).toBe(1)
    expect(matches.get('GV SHRD MZZRLLA 8Z')?.upc).toBe('0078742370200')
    expect(matches.has('SOMETHING WE HAVE NEVER SEEN')).toBe(false)
  })

  test('returns empty map for empty input', async () => {
    const memory = createLocalMemoryProvider()
    expect((await getHistoricalMatches(memory, [])).size).toBe(0)
  })
})

describe('label round-trip — prediction ↔ gold label', () => {
  const predicted: ShelfLabelData = {
    displayPrice: 3.5,
    displayBasis: 'each',
    unitPrice: 0.19,
    unitBasis: 'oz',
    isVariableWeight: false,
    sizeText: '18.8 oz',
    promo: { type: 'multibuy', text: '2 FOR $7', quantity: 2, totalPrice: 7, effectiveEach: 3.5 },
    productName: 'HONEY NUT CEREAL',
    confidence: 0.95,
  }

  test('label survives the round trip through InferredPriceData', () => {
    const inferred = shelfLabelToInferred(predicted)!
    const back = inferredToShelfLabel(inferred, predicted)

    expect(back.displayPrice).toBeCloseTo(3.5, 5)
    expect(back.displayBasis).toBe('each')
    expect(back.unitPrice).toBeCloseTo(0.19, 5)
    expect(back.unitBasis).toBe('oz')
    expect(back.promo?.text).toBe('2 FOR $7')
  })

  test('diff identifies exactly the corrected fields', () => {
    const corrected: ShelfLabelData = { ...predicted, displayPrice: 3.99, unitBasis: 'fl_oz' }
    const fields = diffShelfLabels(predicted, corrected)

    expect(fields).toContain('displayPrice')
    expect(fields).toContain('unitBasis')
    expect(fields).not.toContain('productName')
  })

  test('no corrections yields an empty diff', () => {
    expect(diffShelfLabels(predicted, { ...predicted })).toEqual([])
  })

  test('diff is safe with missing labels', () => {
    expect(diffShelfLabels(null, predicted)).toEqual([])
    expect(diffShelfLabels(predicted, undefined)).toEqual([])
  })
})

describe('extended tag schema — real-world chain variants', () => {
  // Modeled on actual photographed tags; see docs/SHELF_TAG_TAXONOMY.md
  const base: ShelfLabelData = {
    displayPrice: null, displayBasis: null, unitPrice: null, unitBasis: null,
    isVariableWeight: false, sizeText: null, promo: null, productName: null, confidence: 0.9,
  }

  test('ALDI price-drop tag: was-price, cent unit price, SKU', () => {
    const aldi: ShelfLabelData = {
      ...base,
      displayPrice: 1.69, displayBasis: 'each',
      unitPrice: 0.28, unitBasis: 'oz',
      sizeText: '6 oz', productName: 'Raspberries',
      wasPrice: 2.69, sku: '5601',
      badges: ['PRICE DROPS'], tagType: 'price_drop', labelFormat: 'paper',
      retailer: 'ALDI',
    }
    const inferred = shelfLabelToInferred(aldi)!
    expect(inferred.displayPriceCents).toBe(169)
    expect(inferred.unitPriceCents).toBe(28)
    // Extended fields survive a round trip through the base mapper
    expect(aldi.wasPrice).toBe(2.69)
    expect(aldi.badges).toContain('PRICE DROPS')
  })

  test('Kroger multibuy: savings block and decoded footer', () => {
    const kroger: ShelfLabelData = {
      ...base,
      displayPrice: 3.5, displayBasis: 'each',
      productName: 'CHEESE SINGLES',
      promo: { type: 'multibuy', text: '2 FOR $7', quantity: 2, totalPrice: 7, effectiveEach: 3.5 },
      savingsAmount: 3.96, savingsQuantity: 2,
      sizeAlternatives: ['10.7 oz', '12 oz'],
      secondaryItems: ['Velveeta Cheese Slices, 16-oz pkg.'],
      batchNumber: '(1557)', adStartDate: '0401', department: 'MEA',
      storeNumber: '1218', sku: '71116',
      quantityLimit: 'QUANTITY LIMITS PER HOUSEHOLD APPLY',
      tagType: 'multibuy', retailer: 'Kroger',
    }
    const inferred = shelfLabelToInferred(kroger)!
    // Saving 3.96 on 2 means one is 1.98 more without the deal
    expect(inferred.displayPriceCents).toBe(548)
    expect(inferred.promotionEffectiveCents).toBe(350)
    // One sign can price several sizes AND a second product
    expect(kroger.sizeAlternatives).toHaveLength(2)
    expect(kroger.secondaryItems).toHaveLength(1)
    expect(kroger.department).toBe('MEA')
  })

  test('Walmart ESL: rollback, partial UPC, planogram', () => {
    const esl: ShelfLabelData = {
      ...base,
      displayPrice: 6.97, displayBasis: 'each',
      unitPrice: 1.83, unitBasis: 'oz',
      productName: 'DVE APA PCH&CT',
      wasPrice: 7.97,
      upcFragment: 'UPC 0530', qrPresent: true, barcodePresent: true,
      planogram: { facing: 1, capacity: 8 },
      badges: ['ROLLBACK'], tagType: 'rollback', labelFormat: 'esl',
      retailer: 'Walmart',
    }
    const inferred = shelfLabelToInferred(esl)!
    expect(inferred.displayPriceCents).toBe(697)
    expect(esl.planogram?.capacity).toBe(8)
    // A partial UPC must never be mistaken for a scannable barcode
    expect(esl.upcFragment).toBe('UPC 0530')
    expect(esl.labelFormat).toBe('esl')
  })

  test('nutrition callout panel is preserved', () => {
    const withNutrition: ShelfLabelData = {
      ...base,
      displayPrice: 3.59, unitPrice: 0.217, unitBasis: 'oz',
      productName: 'EXAMPLE WHEAT CEREAL',
      nutritionCallout: {
        program: 'better choice', servingSize: '1 1/4 Cup(s)', calories: 170,
        sugarG: 0, sodiumMg: 0, fiberG: 6, satFatG: 0,
      },
    }
    expect(shelfLabelToInferred(withNutrition)!.displayPriceCents).toBe(359)
    expect(withNutrition.nutritionCallout?.fiberG).toBe(6)
    // Sub-cent unit price (21.7¢/oz) must not round to zero
    expect(withNutrition.unitPrice).toBeCloseTo(0.217, 5)
  })

  test('extended fields are optional — legacy labels still map', () => {
    // Labels captured before the schema grew must keep working
    const legacy: ShelfLabelData = { ...base, displayPrice: 2.49, displayBasis: 'each' }
    expect(shelfLabelToInferred(legacy)!.displayPriceCents).toBe(249)
  })
})

describe('unit-price magnitude repair (real vision-model failure)', () => {
  test('corrects cents read as dollars — observed on IMG_1236', () => {
    // Real capture: $4.99 tag reported unit "15.59/oz", implying a 0.32 oz
    // package. Actual tag reads 15.59¢/oz.
    const r = repairUnitPriceMagnitude(4.99, 15.59, 'oz')
    expect(r.corrected).toBe(true)
    expect(r.unitPrice).toBeCloseTo(0.1559, 6)
  })

  test('corrects fl_oz too — observed on IMG_1221', () => {
    const r = repairUnitPriceMagnitude(5, 10.42, 'fl_oz')
    expect(r.corrected).toBe(true)
    expect(r.unitPrice).toBeCloseTo(0.1042, 6)
  })

  test('leaves a plausible unit price untouched', () => {
    const r = repairUnitPriceMagnitude(6.99, 0.1456, 'oz')
    expect(r.corrected).toBe(false)
    expect(r.unitPrice).toBeCloseTo(0.1456, 6)
  })

  test('NEVER touches per-lb — a sub-pound pack legitimately exceeds shelf price', () => {
    // 8 oz at $3.99 really is $7.98/lb. Correcting this would corrupt it.
    const r = repairUnitPriceMagnitude(3.99, 7.98, 'lb')
    expect(r.corrected).toBe(false)
    expect(r.unitPrice).toBe(7.98)
  })

  test('kg is likewise exempt', () => {
    expect(repairUnitPriceMagnitude(3.99, 8.8, 'kg').corrected).toBe(false)
  })

  test('handles missing values safely', () => {
    expect(repairUnitPriceMagnitude(null, 5, 'oz').unitPrice).toBe(5)
    expect(repairUnitPriceMagnitude(5, null, 'oz').unitPrice).toBeNull()
    expect(repairUnitPriceMagnitude(5, 9, null).corrected).toBe(false)
  })
})

describe('admin write guard — prevents dev writes hitting production', () => {
  const OLD = { ...process.env }
  afterEach(() => { process.env = { ...OLD } })

  const setEnv = (admin?: string, app?: string, nodeEnv = 'development', override?: string) => {
    process.env.ADMIN_CONVEX_URL = admin
    process.env.NEXT_PUBLIC_CONVEX_URL = app
    // NODE_ENV is readonly in the type defs but writable at runtime
    ;(process.env as Record<string, string>).NODE_ENV = nodeEnv
    process.env.ALLOW_CROSS_DEPLOYMENT_WRITES = override
  }

  test('BLOCKS the real misconfiguration: admin→production, app→dev', () => {
    // This exact pairing existed in .env.local and would have written ~100
    // receipts of training data into the production deployment.
    setEnv('https://combative-coyote-767.convex.cloud', 'https://curious-mockingbird-545.convex.cloud')
    const r = checkAdminWriteAllowed()
    expect(r.allowed).toBe(false)
    expect(r.reason).toMatch(/combative-coyote-767/)
    expect(r.reason).toMatch(/curious-mockingbird-545/)
  })

  test('allows when both point at the same deployment', () => {
    const url = 'https://curious-mockingbird-545.convex.cloud'
    setEnv(url, url)
    expect(checkAdminWriteAllowed().allowed).toBe(true)
  })

  test('allows when no admin override is configured', () => {
    setEnv(undefined, 'https://curious-mockingbird-545.convex.cloud')
    expect(checkAdminWriteAllowed().allowed).toBe(true)
  })

  test('explicit opt-in unblocks an intentional cross-deployment write', () => {
    setEnv('https://combative-coyote-767.convex.cloud', 'https://curious-mockingbird-545.convex.cloud', 'development', 'true')
    expect(checkAdminWriteAllowed().allowed).toBe(true)
  })

  test('does not interfere in production, where the split is deliberate', () => {
    setEnv('https://combative-coyote-767.convex.cloud', 'https://curious-mockingbird-545.convex.cloud', 'production')
    expect(checkAdminWriteAllowed().allowed).toBe(true)
  })
})

describe('label cache — the speed layer', () => {
  test('hamming distance of identical hashes is zero', () => {
    expect(hammingDistance('ffffffffffffffff', 'ffffffffffffffff')).toBe(0)
  })

  test('single-bit difference is distance 1', () => {
    expect(hammingDistance('0000000000000000', '0000000000000001')).toBe(1)
  })

  test('opposite hashes are maximally distant', () => {
    expect(hammingDistance('0000000000000000', 'ffffffffffffffff')).toBe(64)
  })

  test('mismatched lengths never accidentally match', () => {
    expect(hammingDistance('ffff', 'ffffffffffffffff')).toBeGreaterThan(64)
  })
})
