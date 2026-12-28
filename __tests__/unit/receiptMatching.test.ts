import { brandAgrees, isOtherStoresBrand, scoreProduct, scoreToLevel } from '@/lib/receipt/matchScore'
import { learnFromConfirmation, matchAllReceiptItems, searchPhrases, searchProductsForItem } from '@/lib/receipt/productMatcher'
import { checkYear, countUnits, parseReceiptDate, toReceiptItem } from '@/lib/receipt/receiptParser'
import { isMemberPrice, receiptLines, receiptUnitPrice } from '@/lib/receipt/receiptPrice'
import { createLocalMemoryProvider } from '@/lib/receipt/memoryProvider'

const line = (over: object = {}) =>
  toReceiptItem(
    {
      lineText: 'PFD OG CHICKEN BONE BROTH', brand: 'Pacific Foods', productName: 'Organic Chicken Bone Broth',
      quantity: 1, unitPrice: 5.1, totalPrice: 5.1, confidence: 0.9, isPromotion: false,
      searchQuery: 'Pacific Foods organic chicken bone broth', ...over,
    },
    0,
  )
const level = (l: Parameters<typeof scoreProduct>[0], p: Parameters<typeof scoreProduct>[1]) => scoreToLevel(scoreProduct(l, p))

describe('receipt date', () => {
  it('is the day printed on the receipt, in the local time zone', () => {
    const d = parseReceiptDate('2026-11-29', '18:02')!
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2026, 10, 29, 18, 2])
    expect(parseReceiptDate('2026-11-29')!.getDate()).toBe(29)
  })
  it('rejects dates that do not exist', () => {
    expect(parseReceiptDate('2026-13-02')).toBeNull()
    expect(parseReceiptDate('11/29/2026')).toBeNull()
    expect(parseReceiptDate(null)).toBeNull()
  })
  it('takes a creased year from the number under the barcode', () => {
    const now = new Date(2026, 11, 27)
    const barcode = '6301104789 0624009 05132026 0'
    expect(checkYear('2024-05-13', barcode, now)).toBe('2026-05-13')
    expect(checkYear('2026-05-13', barcode, now)).toBe('2026-05-13')
    expect(checkYear('2024-05-13', '123456789012', now)).toBe('2024-05-13')
    expect(checkYear('2024-05-13', '', now)).toBe('2024-05-13')
  })
  it("doesn't believe a receipt from the future", () => {
    expect(checkYear('2028-05-13', '', new Date(2026, 11, 27))).toBe('2026-05-13')
    expect(checkYear('2029-12-30', '', new Date(2026, 11, 27))).toBe('2025-12-30')
    expect(checkYear(null, '', new Date())).toBeNull()
  })
})

describe('discounts and weights', () => {
  it('saves the regular price and the member price beside it', () => {
    const item = line({ regularPrice: 7.29, discountLabel: 'Savings with Prime' })
    expect(isMemberPrice(item)).toBe(true)
    expect(receiptUnitPrice(item)).toEqual({
      priceCents: 729, priceBasis: 'each', promotionText: 'Savings with Prime', promotionEffectiveCents: 510,
      promotion: { type: 'sale', savingsCents: 219, memberOnly: true },
    })
    const two = line({ quantity: 2, unitPrice: 5.1, totalPrice: 10.2, regularPrice: 14.58, discountLabel: 'Savings with Prime' })
    expect(receiptUnitPrice(two)).toMatchObject({ priceCents: 729, promotionEffectiveCents: 510 })
  })
  it('works out a member price per pound', () => {
    const fish = line({ quantity: 0.5, unit: 'lb', unitPrice: 20, totalPrice: 8, regularPrice: 10, discountLabel: 'Prime member deal' })
    expect(receiptUnitPrice(fish)).toMatchObject({ priceCents: 2000, priceBasis: 'lb', promotionEffectiveCents: 1600 })
  })
  it('saves both prices for a sale everyone gets', () => {
    expect(receiptUnitPrice(line({ regularPrice: 7.29, discountLabel: 'You saved' }))!).toEqual({
      priceCents: 729, priceBasis: 'each', promotionText: 'On sale', promotionEffectiveCents: 510,
      promotion: { type: 'sale', savingsCents: 219 },
    })
  })
  it('tells a sale rate per pound from a regular one', () => {
    const sale = line({ quantity: 2, unit: 'lb', unitPrice: 3, totalPrice: 6, regularPrice: 10, discountLabel: 'You saved' })
    expect(receiptUnitPrice(sale)).toMatchObject({ priceCents: 500, promotionEffectiveCents: 300 })
  })
  it('keeps the size and price per ounce when the line prints a size', () => {
    expect(receiptUnitPrice(line({ sizeText: '32 OZ' }))).toMatchObject({ sizeMin: 32, sizeUnit: 'oz', unitPriceCents: 15.94, unitBasis: 'oz' })
  })
  it('keeps every line, even unmatched, but not the ones skipped', () => {
    const lines = receiptLines([line({ itemCode: 4011, taxCode: 'F' }), { ...line(), skipped: true }])
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ text: 'PFD OG CHICKEN BONE BROTH', totalCents: 510, itemCode: '4011', taxCode: 'F' })
  })
  it('drops a "regular" price that is not higher', () => {
    expect(line({ regularPrice: 5.1, discountLabel: 'Prime' }).regularPrice).toBeNull()
  })
  it('keeps the weight and saves the price per pound', () => {
    const onion = line({ quantity: 0.84, unit: 'lb', unitPrice: 2.49, totalPrice: 2.09 })
    expect(onion.unit).toBe('lb')
    expect(receiptUnitPrice(onion)).toEqual({ priceCents: 249, priceBasis: 'lb' })
    expect(receiptUnitPrice(line({ quantity: 2, unit: 'lb', unitPrice: 0.59, totalPrice: 1.18 }))).toEqual({ priceCents: 59, priceBasis: 'lb' })
  })
})

describe('matching by brand and store', () => {
  const broth = { productName: 'Organic Chicken Bone Broth', brand: 'Pacific Foods' }

  it('accepts the same product from the same brand', () => {
    expect(level(broth, { name: 'Organic Bone Broth Chicken', brand: 'Pacific Foods' })).toBe('high')
    expect(level({ productName: 'Large Brown Eggs', brand: 'Latta' }, { name: 'Large Brown Eggs', brand: 'Latta’s Egg Ranch' })).toBe('high')
    expect(level({ productName: 'Organic Chicken Broth', brand: '365 by Whole Foods Market' }, { name: '365 Organic Chicken Broth', brand: 'Whole Foods Market' })).toBe('high')
  })
  it('does not link the same name from another brand, or from no brand', () => {
    expect(level(broth, { name: 'Organic Chicken Bone Broth', brand: "Trader Joe's" })).toBe('low')
    expect(level(broth, { name: 'Organic Chicken Bone Broth' })).toBe('low')
  })
  it('does not link a different product from the same brand', () => {
    expect(level(broth, { name: 'Organic Vegetable Broth', brand: 'Pacific Foods' })).toBe('low')
    expect(level({ productName: 'Organic Carrots', brand: '365' }, { name: '365 everyday value, organic dressing, sweet carrot & ginger miso', brand: '365 Everyday Value' })).toBe('low')
  })
  it('asks when the receipt shows no brand', () => {
    expect(level({ productName: 'Organic Yellow Onion' }, { name: 'Organic Yellow Onions', brand: 'Devine Organics' })).toBe('medium')
  })
  it("knows a store's own brand can't come from another store", () => {
    expect(isOtherStoresBrand({ brand: "Trader Joe's" }, 'Whole Foods Market')).toBe(true)
    expect(isOtherStoresBrand({ brand: "Trader Joe's" }, "TRADER JOE'S #741")).toBe(false)
    expect(isOtherStoresBrand({ brand: '365 Everyday Value' }, 'Whole Foods Market')).toBe(false)
    expect(isOtherStoresBrand({ brand: 'General Mills' }, 'Whole Foods Market')).toBe(false)
    expect(isOtherStoresBrand({ brand: "Trader Joe's" }, null)).toBe(false)
  })
  it("doesn't find a gas station's soup at a grocery store", () => {
    const wawa = { name: 'Wawa, Tomato Soup, Small', brand: 'Wawa' }
    expect(isOtherStoresBrand(wawa, 'Whole Foods Market')).toBe(true)
    expect(isOtherStoresBrand(wawa, 'Wawa #812')).toBe(false)
    expect(isOtherStoresBrand({ name: 'Brussels Sprouts' }, 'Publix')).toBe(false)
    expect(isOtherStoresBrand({ brand: 'Green Giant' }, 'Publix')).toBe(false)
  })
  it("doesn't turn a plain line into one company's version of it", () => {
    expect(level({ productName: 'Small Soup' }, { name: 'Tomato Soup, Small', brand: 'Acme' })).toBe('low')
    expect(level({ productName: 'Chicken Noodle Soup' }, { name: 'Chicken Noodle Soup', brand: 'Acme' })).toBe('medium')
  })
  it('reads brands past their filler words', () => {
    expect(brandAgrees('Lundberg Family Farms', { name: 'Rice wild blend lundberg farms' })).toBe(true)
    expect(brandAgrees('Simply Nature', { name: 'Orange Juice', brand: 'Simply Orange' })).toBe(false)
  })
  it("tries the reader's own phrase and simpler ones", () => {
    const phrases = searchPhrases({ productName: 'Plant-Based Creamer', brand: 'Califia Farms', searchQuery: 'califia almond creamer' })
    expect(phrases).toEqual(expect.arrayContaining(['califia plant based creamer', 'califia almond creamer', 'califia creamer']))
  })
})

describe('looking products up', () => {
  const realFetch = global.fetch
  afterEach(() => { global.fetch = realFetch })
  const answer = (handler: (url: string) => object | null) => {
    global.fetch = (async (url: string) => {
      const body = handler(String(url))
      return { ok: !!body, status: body ? 200 : 503, json: async () => body }
    }) as unknown as typeof fetch
  }

  it('drops a remembered match from another chain and finds the right one', async () => {
    answer((url) =>
      url.includes('/api/products/00582179')
        ? { found: true, named: 'listed', product: { upc: '00582179', name: 'Organic Chicken Bone Broth', brand: "Trader Joe's" } }
        : { hits: [
            { code: '00582179', product_name: 'Organic Chicken Bone Broth', brands: ['xx:trader-joe-s'] },
            { code: '0052603284752', product_name: 'Organic Bone Broth Chicken', brands: ['xx:pacific-foods'] },
          ] })
    const memory = createLocalMemoryProvider({
      'pfd organic chicken bone broth': { upc: '00582179', displayName: 'Organic Chicken Bone Broth', confidenceScore: 0.85, confidenceLevel: 'high', confirmCount: 1, scope: 'chain' },
    })
    const [item] = await matchAllReceiptItems([line()], undefined, memory, 'Whole Foods Market')
    expect(item.matchedProduct).toMatchObject({ upc: '0052603284752', brand: 'Pacific Foods' })
    expect(item.suggestions!.map((s) => s.upc)).not.toContain('00582179')
  })

  // A PetSmart receipt: the reader made "SD C" dog food, and it showed as certain.
  const can = (over: object = {}) =>
    line({
      lineText: 'SD C SVRY TKY 5.5 OZ', brand: "Stella & Chewy's", productName: 'Savory Turkey Dog Food', barcode: '052742661308',
      quantity: 4, unitPrice: 2.63, totalPrice: 10.52, regularPrice: 2.69, discountLabel: 'Points Redemption', sizeText: '5.5 OZ', ...over,
    })

  it('takes the name from the listing for the printed barcode', async () => {
    answer((url) => (url.endsWith('/api/products/052742661308')
      ? { found: true, named: 'listed', product: { upc: '0052742661308', name: 'Wet Cat Food, Adult, Savory Turkey Recipe', brand: "Hill's Science Diet" } }
      : null))
    const [item] = await matchAllReceiptItems([can()], undefined, undefined, 'PetSmart')
    expect(item).toMatchObject({ matchConfidence: 'high', matchedProduct: { name: 'Wet Cat Food, Adult, Savory Turkey Recipe', brand: "Hill's Science Diet" } })
    expect(item.matchedProduct!.nameFrom).toBeUndefined()
  })

  it('never calls a guessed name certain', async () => {
    global.fetch = (async () => ({ ok: false, status: 404, json: async () => ({ found: false }) })) as unknown as typeof fetch
    const [item] = await matchAllReceiptItems([can()], undefined, undefined, 'PetSmart')
    expect(item).toMatchObject({ matchConfidence: 'medium', matchedProduct: { upc: '0052742661308', nameFrom: 'reader' }, flags: { needsReview: true } })
  })

  it('asks once for a product rung up twice, and says when it could not ask', async () => {
    let asked = 0
    global.fetch = (async () => (asked++, { ok: false, status: 502, json: async () => ({}) })) as unknown as typeof fetch
    const items = await matchAllReceiptItems([can(), can()], undefined, undefined, 'PetSmart')
    expect(asked).toBe(1)
    expect(items[1]).toMatchObject({ searchFailed: true, matchedProduct: { nameFrom: 'reader' } })
  })

  it('trusts the printed barcode over what a similar line was last time', async () => {
    answer(() => ({ found: true, named: 'listed', product: { upc: '0052742661308', name: 'Savory Turkey' } }))
    const memory = createLocalMemoryProvider()
    await learnFromConfirmation(memory, { rawText: 'SD C SVRY TKY 5.5 OZ', upc: '0642863111303', displayName: 'Dental Treats' })
    const [item] = await matchAllReceiptItems([can()], undefined, memory, 'PetSmart')
    expect(item.matchedProduct!.name).toBe('Savory Turkey')
    await learnFromConfirmation(memory, { rawText: 'SD C SVRY TKY 5.5 OZ', upc: '0052742661308', displayName: 'Savory Turkey Entree', replacedUpc: '0642863111303' })
    const [again] = await matchAllReceiptItems([can()], undefined, memory, 'PetSmart')
    expect(again).toMatchObject({ matchConfidence: 'high', matchedProduct: { name: 'Savory Turkey Entree' } })
  })

  it('saves the full price when points paid for part of it', () => {
    expect(can().regularPrice).toBe(10.76) // printed for one: 2.69
    expect(receiptUnitPrice(can())).toMatchObject({ priceCents: 269, priceBasis: 'each', sizeMin: 5.5, unitPriceCents: 48.91 })
    expect(receiptUnitPrice(can())!.promotion).toBeUndefined()
    expect(receiptLines([can()])[0].discountLabel).toBeUndefined()
    // A price that already covers the whole line is left alone.
    expect(can({ regularPrice: 10.76 }).regularPrice).toBe(10.76)
    expect(can({ regularPrice: 10.52 }).regularPrice).toBeNull()
  })

  it("counts items the way the receipt's own tally does", () => {
    expect(countUnits([can(), can({ quantity: 12 }), can({ quantity: 0.84, unit: 'lb' })])).toBe(17)
  })

  it('says so when the database is down, instead of "no match"', async () => {
    answer(() => null)
    const [item] = await matchAllReceiptItems([line()], undefined, undefined, 'Whole Foods Market')
    expect(item).toMatchObject({ matchedProduct: null, searchFailed: true })
    await expect(searchProductsForItem('oat milk')).rejects.toThrow()
  })

  it('suggests, but does not link, a poor fit', async () => {
    answer(() => ({ hits: [{ code: '1', product_name: 'Organic Chicken Bone Broth', brands: ['xx:Kirkland'] }, { code: '2', product_name: 'Organic Chicken Bone Broth' }], products: [] }))
    const [item] = await matchAllReceiptItems([line()], undefined, undefined, 'Whole Foods Market')
    expect(item.matchedProduct).toBeNull()
    expect(item.suggestions!.map((s) => s.upc)).toEqual(['2'])
    expect(item.flags.needsReview).toBe(true)
  })
})
