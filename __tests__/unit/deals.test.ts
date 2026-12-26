import readings from '../fixtures/shelfTagReadings.json'
import { describeDeal, formatDealPrice, labelPrices, readTagDate } from '@/lib/deal'
import { formatUnitPrice, inferredToShelfLabel, shelfLabelToInferred } from '@/lib/priceBasisInference'
import { SHELF_LABEL_SYSTEM_PROMPT } from '@/lib/scanner/shelfLabelPrompt'
import { normalizeLabel } from '@/lib/scanner/normalizeLabel'
import { parsePackageSize } from '@/lib/scanner/packageSize'
import { convertUnit, readUnit, UNIT_IDS, unitLabel } from '@/lib/units'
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

  it('does not take a shipping case for a multipack', () => {
    const carton = read({ ...readings.somePulp, packCount: 6, casePack: 6 })
    expect(carton).toMatchObject({ sizeMin: 46, sizeMax: 46, unitPriceCents: 10.41 })
    expect(carton.tagDetails?.packCount).toBeUndefined()
    expect(carton.tagDetails?.casePack).toBe(6)
    // A real six-pack is priced by all six.
    expect(read({ ...readings.snapple, sizeText: '16 oz', packCount: 6 })).toMatchObject({ sizeMin: 96 })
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
    ['64 loads', { min: 64, max: 64, unit: 'load' }],
    ['120 sheets', { min: 120, max: 120, unit: 'sheet' }],
    ['75 sq. ft.', { min: 75, max: 75, unit: 'sq_ft' }],
    ['1 dozen', { min: 1, max: 1, unit: 'dozen' }],
    ['90 tablets', { min: 90, max: 90, unit: 'ct' }],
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

describe('things not sold by the ounce', () => {
  it.each([
    // printed on the tag, unit price in cents, unit, shown as
    [{ displayPrice: 12.99, unitPrice: 0.0289, unitBasis: 'per sq ft', sizeText: '6 rolls, 450 sq ft' }, 2.89, 'sq_ft', '2.89¢/sq ft'],
    [{ displayPrice: 11.99, unitPrice: 0.187, unitBasis: 'LOAD', sizeText: '64 loads' }, 18.7, 'load', '18.70¢/load'],
    [{ displayPrice: 3.99, unitPrice: 1, unitBasis: 'qt', sizeText: '1 gallon' }, 100, 'qt', '$1.00/qt'],
    [{ displayPrice: 9.99, unitPrice: 11.1, unitBasis: '100 CT', sizeText: '90 tablets' }, 1110, '100ct', '$11.10/100 ct'],
    [{ displayPrice: 4.99, unitPrice: 0.42, unitBasis: 'dose', sizeText: '12 doses' }, 42, 'dose', '42¢/dose'],
    // No unit price printed: worked out in the package's own unit
    [{ displayPrice: 5.0, sizeText: '20 lb' }, 25, 'lb', '25¢/lb'],
    [{ displayPrice: 6.0, sizeText: '12 rolls' }, 50, 'roll', '50¢/roll'],
  ])('%j', (raw, cents, unit, shown) => {
    const result = read({ displayBasis: 'each', confidence: 0.9, ...raw })
    expect(result).toMatchObject({ unitPriceCents: cents, unitBasis: unit, priceBasis: 'each' })
    expect(formatUnitPrice(result.unitPriceCents!, result.unitBasis!)).toBe(shown)
  })

  it('does not call a "Low Price" slogan a sale', () => {
    const chips = { displayPrice: 3.29, displayBasis: 'each', promo: { type: 'sale', text: 'Low Price' } }
    expect(label(chips)).toMatchObject({ promo: null, badges: ['Low Price'] })
    expect(read({ ...chips, confidence: 0.9 }).promotionEffectiveCents).toBeUndefined()
    expect(label({ ...chips, wasPrice: 3.99 }).promo).not.toBeNull()
    expect(label({ ...chips, promo: { type: 'sale', text: 'Sale' } }).promo).not.toBeNull()
  })

  it('keeps the unit the big price is for', () => {
    expect(read({ displayPrice: 3.5, displayBasis: 'per pint' }).priceBasis).toBe('pt')
    expect(read({ ...readings.chicken, displayBasis: 'each', savingsBasis: 'each' }).priceBasis).toBe('lb')
    expect(read({ displayPrice: 1.99, displayBasis: 'bunch' }).priceBasis).toBe('each')
  })
  it('knows cents from dollars by the size of the package', () => {
    expect(read({ displayPrice: 12.99, unitPrice: 5.41, unitBasis: 'ct', sizeText: '240 ct' }).unitPriceCents).toBe(5.41)
  })
  it('matches a sale to its unit price across units', () => {
    const promo = { type: 'multibuy', text: '2 for $7', quantity: 2, totalPrice: 7 }
    const milk = read({ displayPrice: 3.5, wasPrice: 4.5, promo, unitPrice: 0.875, unitBasis: 'qt', sizeText: '1 gal' })
    expect(milk).toMatchObject({ unitPriceCents: 112.5, promotion: { unitPriceCents: 87.5 } })
  })
  it('converts only what can be converted', () => {
    expect(convertUnit(1, 'gal', 'qt')).toBe(4)
    expect(convertUnit(46, 'oz', 'fl_oz')).toBe(46)
    expect(convertUnit(6, 'roll', 'sq_ft')).toBeNull()
  })
  it('recognizes every unit by its own name, and offers each to the reader', () => {
    for (const id of UNIT_IDS) {
      expect(readUnit(unitLabel(id))).toBe(id)
      expect(SHELF_LABEL_SYSTEM_PROMPT).toContain(`"${id}"`)
    }
  })
})
