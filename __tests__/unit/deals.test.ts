import readings from '../fixtures/shelfTagReadings.json'
import { describeDeal, formatDealPrice, labelPrices, readTagDate } from '@/lib/deal'
import { inferredToShelfLabel, shelfLabelToInferred } from '@/lib/priceBasisInference'
import { SHELF_LABEL_SYSTEM_PROMPT } from '@/lib/scanner/shelfLabelPrompt'
import { normalizeLabel } from '@/lib/scanner/normalizeLabel'
import { parsePackageSize } from '@/lib/scanner/packageSize'
import { diffShelfLabels } from '@/lib/training/recordTrainingData'

const label = (raw: object) => normalizeLabel(raw as Record<string, unknown>)
const read = (raw: object) => shelfLabelToInferred(label(raw))!

// What the model returned for ten tags photographed at Publix and Whole Foods.
describe('ten real shelf tags', () => {
  it.each([
    // tag, price, per, deal, price per unit, unit, deal per unit, size
    ['snapple', 879, 'each', 440, 9.16, 'oz', 4.59, 96],
    ['bizzy', 699, 'each', 500, 14.57, 'oz', 10.42, 48],
    ['cheese', 349, 'each', 300, undefined, undefined, undefined, 6],
    ['tropicanaLight', 499, 'each', 400, 10.85, 'oz', 8.7, 46],
    ['chicken', 499, 'lb', 250, undefined, undefined, undefined, 4],
    ['macadamia', 1349, 'each', undefined, 169, 'oz', undefined, 8],
    ['noPulp', 479, 'each', undefined, 10.41, 'fl_oz', undefined, 46],
    ['somePulp', 479, 'each', undefined, 10.41, 'fl_oz', undefined, 46],
    ['uncleMatts', 899, 'each', undefined, 17, 'fl_oz', undefined, 52],
    ['blueCorn', 329, 'each', undefined, 27, 'oz', undefined, 12],
  ] as const)('%s', (tag, price, basis, deal, unit, unitBasis, dealUnit, size) => {
    const result = read(readings[tag])
    expect(result).toMatchObject({ displayPriceCents: price, priceBasis: basis, sizeMin: size })
    expect(result.promotionEffectiveCents).toBe(deal)
    expect(result.unitPriceCents).toBe(unit)
    expect(result.unitBasis).toBe(unitBasis)
    expect(result.promotion?.unitPriceCents).toBe(dealUnit)
  })

  it('keeps the codes, case size and dietary labels', () => {
    expect(read(readings.somePulp).tagDetails).toMatchObject({
      upcPrinted: '4850020567', distributor: 'UNFI', distributorItemNumber: '3108479', casePack: 6,
      department: 'DAIR', printedOn: '2025-02-13', dietaryLabels: ['Kosher'], printedUnitPrice: 0.1041,
    })
    expect(read(readings.bizzy).promotion).toMatchObject({ quantity: 2, totalCents: 1000, savingsCents: 398, savingsQuantity: 2 })
  })

  it('saves nothing the database would reject', () => {
    for (const tag of Object.values(readings)) {
      const { promotion, tagDetails } = read(tag)
      for (const value of [...Object.values(promotion ?? {}), ...Object.values(tagDetails!)]) expect(value ?? null).not.toBeNull()
    }
  })

  it('does not count an unedited scan as corrected', () => {
    for (const tag of Object.values(readings)) {
      const predicted = label(tag)
      expect(diffShelfLabels(predicted, inferredToShelfLabel(shelfLabelToInferred(predicted)!, predicted))).toEqual([])
    }
  })
})

describe('deal maths', () => {
  const prices = (raw: object) => labelPrices(label(raw))

  it('reads a sale with a regular price, or with savings only', () => {
    expect(prices({ displayPrice: 3.99, wasPrice: 4.99, tagType: 'sale' })).toMatchObject({ priceCents: 499, dealCents: 399 })
    expect(prices({ displayPrice: 3.99, savingsAmount: 1 })).toMatchObject({ priceCents: 499, dealCents: 399 })
  })
  it('keeps the everyday price when the deal is for members', () => {
    const promo = { type: 'sale', text: 'With Prime', effectiveEach: 5.1, memberOnly: true }
    expect(prices({ displayPrice: 7.29, wasPrice: 8.99, promo })).toMatchObject({ priceCents: 729, dealCents: 510 })
  })
  it('handles other buy-and-get deals', () => {
    const promo = (over: object) => ({ type: 'bogo', text: 'x', buyQuantity: 1, getQuantity: 1, percentOff: 100, ...over })
    expect(prices({ displayPrice: 6, promo: promo({ buyQuantity: 2 }) })?.dealCents).toBe(400)
    expect(prices({ displayPrice: 6, promo: promo({ percentOff: 50 }) })?.dealCents).toBe(450)
  })
  it('is unsure of a regular price worked out from "save up to"', () => {
    const promo = { type: 'bogo', text: 'BOGO' }
    expect(read({ savingsAmount: 4, savingsUpTo: true, promo, confidence: 0.9 }).confidence).toBe('low')
  })
  it("keeps today's price on a price drop, with the old one beside it", () => {
    const drop = read({ displayPrice: 1.69, wasPrice: 2.69, tagType: 'price_drop', badges: ['PRICE DROPS'] })
    expect(drop.displayPriceCents).toBe(169)
    expect(describeDeal({ priceCents: 169, promotionText: drop.promotionText, promotion: drop.promotion })).toEqual({ text: 'PRICE DROPS', wasCents: 269 })
  })
  it('invents no price when none is printed', () => {
    expect(prices({ productName: 'Oats' })).toBeNull()
    expect(prices({ promo: { type: 'bogo', text: 'BOGO' } })).toBeNull()
  })
})

describe('showing deals', () => {
  const now = Date.parse('2026-12-26T18:00:00Z')
  it('stops when the sale has ended or was seen long ago', () => {
    const deal = { priceCents: 699, promotionText: '2 for $10.00', promotionEffectiveCents: 500 }
    expect(describeDeal({ ...deal, observedAt: now }, now)).toMatchObject({ text: '2 for $10.00', cents: 500 })
    expect(describeDeal({ ...deal, promotion: { endsOn: '2026-12-26' } }, now)).not.toBeNull()
    expect(describeDeal({ ...deal, promotion: { endsOn: '2026-12-20' } }, now)).toBeNull()
    expect(describeDeal({ ...deal, observedAt: now - 40 * 86_400_000 }, now)).toBeNull()
  })
  it('says what the price is for', () => {
    expect(formatDealPrice(500, 'each')).toBe('$5.00 each')
    expect(formatDealPrice(250, 'lb')).toBe('$2.50/lb')
  })
  it('reads the dates tags print', () => {
    expect(readTagDate('02/13/25', now)).toBe('2025-02-13')
    expect(readTagDate('1204', now)).toBe('2026-12-04')
    expect(readTagDate('0102', now)).toBe('2026-01-02')
    expect(readTagDate('Thursday', now)).toBe('Thursday')
  })
})

describe('package sizes', () => {
  it.each([
    ['6-pk. 16-oz bot.', { min: 96, max: 96, unit: 'oz' }],
    ['4-6-16 OZ', { min: 96, max: 96, unit: 'oz' }],
    ['6 or 8-oz pkg.', { min: 6, max: 8, unit: 'oz' }],
    ['9-14 oz', { min: 9, max: 14, unit: 'oz' }],
    ['12 x 12 fl oz', { min: 144, max: 144, unit: 'fl_oz' }],
    ['8 OZ 12/CS', { min: 8, max: 8, unit: 'oz' }],
    ['4 LBS OR MORE PKG', { min: 4, unit: 'lb' }],
    ['1/2 gal', { min: 0.5, max: 0.5, unit: 'gal' }],
    ['1 gallon', { min: 1, max: 1, unit: 'gal' }],
    ['12 ct', { min: 12, max: 12, unit: 'ct' }],
    ['500 g', { min: 500, max: 500, unit: 'g' }],
    ['2 L', { min: 2, max: 2, unit: 'l' }],
  ])('%s', (text, size) => expect(parsePackageSize(text)).toEqual(size))
  it('leaves words alone', () => {
    expect(parsePackageSize('Family Size')).toBeNull()
    expect(parsePackageSize(null)).toBeNull()
  })
})

it('asks for every field the cleanup keeps', () => {
  for (const field of Object.keys(label({}))) expect(SHELF_LABEL_SYSTEM_PROMPT).toContain(`"${field}"`)
})
