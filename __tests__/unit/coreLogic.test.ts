/**
 * Unit tests for real production logic (NOT mocks).
 *
 * These exercise the actual shipping code that powers barcode scanning and
 * price normalization — the economic core of the app. Unlike the integration
 * suite (which drives mock clients), every assertion here runs real functions
 * from lib/ against known-good reference values.
 */

import {
  computeUpcACheckDigit,
  computeEan13CheckDigit,
  computeEan8CheckDigit,
  validateBarcode,
  normalizeBarcode,
  isLikelyValidBarcode,
  findDuplicateScan,
  type ScannedProduct,
} from '@/lib/barcodeUtils'
import {
  parsePriceToCents,
  formatUnitPrice,
  formatPriceBasis,
  tryDeriveUpcFromShelfTag,
  shelfLabelToInferred,
} from '@/lib/priceBasisInference'
import type { ShelfLabelData } from '@/lib/scanner/types'

describe('barcodeUtils — check digits (reference values)', () => {
  test('UPC-A check digit matches the canonical 036000291452 example', () => {
    // 11-digit body 03600029145 → check digit 2
    expect(computeUpcACheckDigit('03600029145')).toBe('2')
  })

  test('EAN-13 check digit matches the canonical 4006381333931 example', () => {
    expect(computeEan13CheckDigit('400638133393')).toBe('1')
  })

  test('EAN-8 check digit matches the canonical 96385074 example', () => {
    expect(computeEan8CheckDigit('9638507')).toBe('4')
  })

  test('throws on wrong-length input', () => {
    expect(() => computeUpcACheckDigit('123')).toThrow()
    expect(() => computeEan13CheckDigit('123')).toThrow()
    expect(() => computeEan8CheckDigit('123')).toThrow()
  })
})

describe('barcodeUtils — validateBarcode', () => {
  test('valid UPC-A is recognized and normalized to 13 digits', () => {
    const r = validateBarcode('036000291452')
    expect(r.isValid).toBe(true)
    expect(r.format).toBe('UPC-A')
    expect(r.checkDigitValid).toBe(true)
    expect(r.normalized).toBe('0036000291452')
    expect(r.normalized).toHaveLength(13)
  })

  test('valid EAN-13 is recognized and kept at 13 digits', () => {
    const r = validateBarcode('4006381333931')
    expect(r.isValid).toBe(true)
    expect(r.format).toBe('EAN-13')
    expect(r.checkDigitValid).toBe(true)
    expect(r.normalized).toBe('4006381333931')
  })

  test('valid EAN-8 is recognized', () => {
    const r = validateBarcode('96385074')
    expect(r.isValid).toBe(true)
    expect(r.format).toBe('EAN-8')
    expect(r.checkDigitValid).toBe(true)
  })

  test('bad check digit is flagged but format still parsed', () => {
    const r = validateBarcode('036000291453') // last digit wrong
    expect(r.format).toBe('UPC-A')
    expect(r.checkDigitValid).toBe(false)
    expect(r.error).toBe('Invalid check digit')
  })

  test('empty input is invalid', () => {
    const r = validateBarcode('')
    expect(r.isValid).toBe(false)
    expect(r.format).toBe('UNKNOWN')
  })

  test('nonsense length is invalid', () => {
    const r = validateBarcode('12345')
    expect(r.isValid).toBe(false)
    expect(r.error).toMatch(/Invalid barcode length/)
  })

  test('strips non-digit characters before validating', () => {
    const r = validateBarcode('0-36000-29145-2')
    expect(r.isValid).toBe(true)
    expect(r.format).toBe('UPC-A')
    expect(r.checkDigitValid).toBe(true)
  })
})

describe('barcodeUtils — normalize / dedupe', () => {
  test('normalizeBarcode pads to 13 digits', () => {
    expect(normalizeBarcode('036000291452')).toBe('0036000291452')
    expect(normalizeBarcode('96385074')).toBe('0000096385074')
  })

  test('normalizeBarcode returns empty string for no digits', () => {
    expect(normalizeBarcode('abc')).toBe('')
  })

  test('isLikelyValidBarcode true for good barcode, false for junk', () => {
    expect(isLikelyValidBarcode('036000291452')).toBe(true)
    expect(isLikelyValidBarcode('12345')).toBe(false)
  })

  test('findDuplicateScan matches across differing formats of the same code', () => {
    const session: ScannedProduct[] = [
      {
        barcode: '036000291452',
        normalizedBarcode: normalizeBarcode('036000291452'),
        scannedAt: 1,
      },
    ]
    // Same UPC written with separators normalizes to the same value.
    expect(findDuplicateScan('0-36000-29145-2', session)).not.toBeNull()
    expect(findDuplicateScan('4006381333931', session)).toBeNull()
  })
})

describe('priceBasisInference — parsePriceToCents', () => {
  test('parses dollar amounts', () => {
    expect(parsePriceToCents('$3.99')).toBe(399)
    expect(parsePriceToCents('3.99')).toBe(399)
    expect(parsePriceToCents('$12')).toBe(1200)
  })

  test('parses cent amounts', () => {
    expect(parsePriceToCents('99¢')).toBe(99)
    expect(parsePriceToCents('49c')).toBe(49)
  })

  test('returns null for missing or non-numeric input', () => {
    expect(parsePriceToCents(undefined)).toBeNull()
    expect(parsePriceToCents('')).toBeNull()
    expect(parsePriceToCents('abc')).toBeNull()
  })
})

describe('priceBasisInference — formatting & shelf-tag derivation', () => {
  test('formatUnitPrice uses cents notation below $1 and dollars at/above', () => {
    expect(formatUnitPrice(48, 'oz')).toBe('48¢/oz')
    expect(formatUnitPrice(299, 'lb')).toBe('$2.99/lb')
  })

  test('formatPriceBasis returns human labels', () => {
    expect(formatPriceBasis('lb')).toBe('Per lb')
    expect(formatPriceBasis('each')).toBe('Each')
  })

  test('tryDeriveUpcFromShelfTag completes an 11-digit body with a check digit', () => {
    expect(tryDeriveUpcFromShelfTag('03600029145')).toBe('036000291452')
  })

  test('tryDeriveUpcFromShelfTag returns null when it cannot resolve a code', () => {
    expect(tryDeriveUpcFromShelfTag('123')).toBeNull()
  })
})

describe('priceBasisInference — shelfLabelToInferred (vision label mapping)', () => {
  const base: ShelfLabelData = {
    displayPrice: null,
    displayBasis: null,
    unitPrice: null,
    unitBasis: null,
    isVariableWeight: false,
    sizeText: null,
    promo: null,
    productName: null,
    confidence: 0.9,
  }

  test('per-lb variable-weight produce tag', () => {
    const inferred = shelfLabelToInferred({
      ...base,
      displayPrice: 3.99,
      displayBasis: 'lb',
      isVariableWeight: true,
      productName: 'FRESH STRAWBERRIES',
      confidence: 1,
    })!
    expect(inferred.displayPriceCents).toBe(399)
    expect(inferred.priceBasis).toBe('lb')
    expect(inferred.isVariableWeight).toBe(true)
    expect(inferred.confidence).toBe('high')
  })

  test('multibuy + unit price + size tag (all forms at once)', () => {
    const inferred = shelfLabelToInferred({
      ...base,
      displayPrice: 3.5,
      displayBasis: 'each',
      unitPrice: 0.19,
      unitBasis: 'oz',
      sizeText: '18.8 oz',
      promo: { type: 'multibuy', text: '2 FOR $7', quantity: 2, totalPrice: 7, effectiveEach: 3.5 },
      confidence: 0.95,
    })!
    expect(inferred.displayPriceCents).toBe(350)
    expect(inferred.priceBasis).toBe('each')
    expect(inferred.unitPriceCents).toBe(19) // $0.19/oz -> 19¢
    expect(inferred.unitBasis).toBe('oz')
    expect(inferred.sizeMin).toBe(18.8)
    expect(inferred.sizeUnit).toBe('oz')
    expect(inferred.promotionText).toBe('2 FOR $7')
    expect(inferred.promotionEffectiveCents).toBe(350)
  })

  test('plain each tag', () => {
    const inferred = shelfLabelToInferred({
      ...base,
      displayPrice: 2.49,
      displayBasis: 'each',
      unitPrice: 0.078,
      unitBasis: 'oz',
      confidence: 0.6,
    })!
    expect(inferred.displayPriceCents).toBe(249)
    expect(inferred.priceBasis).toBe('each')
    expect(inferred.confidence).toBe('medium')
  })

  test('derives effectiveEach from totalPrice/quantity when not provided', () => {
    const inferred = shelfLabelToInferred({
      ...base,
      displayPrice: 2.5,
      promo: { type: 'multibuy', text: '2/$5', quantity: 2, totalPrice: 5, effectiveEach: null },
    })!
    expect(inferred.promotionEffectiveCents).toBe(250)
  })

  test('returns null when no readable price', () => {
    expect(shelfLabelToInferred({ ...base, displayPrice: null })).toBeNull()
  })

  test('unknown basis falls back to each', () => {
    const inferred = shelfLabelToInferred({ ...base, displayPrice: 1.0, displayBasis: 'bushel' })!
    expect(inferred.priceBasis).toBe('each')
  })
})
