/**
 * Receipts rarely print a barcode. Items without one still have to be saved,
 * and shop listings are a last resort for finding it.
 *
 * @jest-environment node
 */
import { cleanListing, isRealListing } from '@/lib/barcodeLookup'
import { normalizeBarcode } from '@/lib/barcodeUtils'
import { hasNoBarcode, joinInitials, nameKey } from '@/lib/productNames'
import { forgetSearches } from '@/lib/publicSearch'
import { createLocalMemoryProvider } from '@/lib/receipt/memoryProvider'
import { learnFromConfirmation, matchAllReceiptItems, searchProductsForItem } from '@/lib/receipt/productMatcher'
import { brandAgrees } from '@/lib/receipt/matchScore'
import { receiptLines } from '@/lib/receipt/receiptPrice'
import { toReceiptItem } from '@/lib/receipt/receiptParser'
import { searchTextFor } from '@/convex/lib/catalog'

const line = (over: object = {}) =>
  toReceiptItem(
    {
      lineText: '1 ELF PWRGRP SET SPR GREN', brand: 'e.l.f.', productName: 'Power Grip Setting Spray', quantity: 1,
      unitPrice: 11, totalPrice: 11, confidence: 0.8, isPromotion: false, searchQuery: 'e.l.f. Power Grip setting spray', ...over,
    },
    0,
  )

const realFetch = global.fetch
afterEach(() => {
  global.fetch = realFetch
  forgetSearches()
})
function answer(listings: object[] | null) {
  const asked: string[] = []
  global.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input)
    asked.push(decodeURIComponent(url))
    const shops = url.startsWith('/api/products/listings')
    if (url.startsWith('/api/products/name')) return { ok: false, status: 404, json: async () => ({}) }
    return { ok: !shops || !!listings, status: 200, json: async () => (shops ? { products: listings } : { hits: [], products: [] }) }
  }) as unknown as typeof fetch
  return asked
}
const spray = { code: '0609332847590', product_name: 'Power Grip Setting Spray - Dewy', brands: 'e.l.f.', quantity: '2.7 fl oz' }

describe('a product known only by name', () => {
  const key = nameKey({ name: 'Power Grip Setting Spray', brand: 'e.l.f.' })
  it('gets the same stand-in however it is written', () => {
    expect(nameKey({ name: ' power grip  SETTING spray!', brand: 'ELF' })).toBe(key)
    expect(nameKey({ name: 'Power Grip Primer', brand: 'e.l.f.' })).not.toBe(key)
    expect(nameKey({ name: 'Cheerios', sizeText: '12 oz' })).not.toBe(nameKey({ name: 'Cheerios', sizeText: '18 oz' }))
  })
  it('is never mistaken for a barcode', () => {
    expect(hasNoBarcode(key)).toBe(true)
    expect(hasNoBarcode('0609332847590')).toBe(false)
    expect(normalizeBarcode(key)).toBe(key)
    const item = { ...line(), matchedProduct: { upc: key, name: 'Power Grip Setting Spray', brand: 'e.l.f.' } }
    expect(receiptLines([item])[0]).toMatchObject({ upc: undefined, productName: 'Power Grip Setting Spray', brand: 'e.l.f.' })
  })
  it('is recognized on the next receipt', async () => {
    answer([])
    const memory = createLocalMemoryProvider()
    await learnFromConfirmation(memory, { rawText: line().rawText, upc: key, displayName: 'Power Grip Setting Spray' })
    const [again] = await matchAllReceiptItems([line()], undefined, memory, 'CVS Pharmacy')
    expect(again.matchedProduct).toMatchObject({ upc: key, name: 'Power Grip Setting Spray' })
  })
})

describe('initials', () => {
  it('match with or without the dots', () => {
    expect(joinInitials('e.l.f.').trim()).toBe('elf')
    expect(joinInitials('E. L.F. Cosmetics')).toBe('ELF Cosmetics')
    expect(joinInitials('Dr. Pepper 1.5 L')).toBe('Dr. Pepper 1.5 L')
    expect(brandAgrees('e.l.f.', { name: 'Brow Mascara', brand: 'ELF' })).toBe(true)
    expect(searchTextFor({ name: 'Drops', brand: 'e.l.f.', upc: '1' })).toContain('elf')
  })
})

describe('shop listings', () => {
  it('find what Open Food Facts lacks, for the shopper to check', async () => {
    const asked = answer([spray])
    const [item] = await matchAllReceiptItems([line()], undefined, undefined, 'CVS Pharmacy')
    expect(asked.some((u) => u.includes('listings?q=elf power grip setting spray'))).toBe(true)
    expect(item.matchedProduct).toMatchObject({ upc: spray.code, sizeText: '2.7 fl oz' })
    expect(item.matchConfidence).toBe('medium')
    expect(item.flags.needsReview).toBe(true)
  })
  it('put the closest name first', async () => {
    const brow = (code: string, product_name: string) => ({ code, product_name, brands: 'e.l.f.' })
    answer([brow('0609332022010', 'e.l.f. Wet Gloss Lash & Brow Mascara Clear'), brow('0609332216631', 'Clear Brow & Lash Mascara Crystal')])
    const [item] = await matchAllReceiptItems([line({ lineText: 'ELF CLR BRW&LSH MS', productName: 'Clear Brow & Lash Mascara', searchQuery: '' })])
    expect(item.matchedProduct?.upc).toBe('0609332216631')
    expect(item.matchConfidence).toBe('medium')
  })
  it('skip numbers a shop made up', async () => {
    answer([{ ...spray, code: '0200001249006' }])
    expect((await matchAllReceiptItems([line()]))[0].matchedProduct).toBeNull()
  })
  it('are not asked about loose produce, or when something else fits', async () => {
    const asked = answer([spray])
    await matchAllReceiptItems([line({ brand: null, productName: 'Yellow Onion' })])
    expect(asked.some((u) => u.includes('listings'))).toBe(false)
  })
  it('being over the limit is the same as finding nothing', async () => {
    answer(null)
    const [item] = await matchAllReceiptItems([line()])
    expect(item).toMatchObject({ matchedProduct: null, matchMethod: 'unmatched' })
    expect(item.searchFailed).toBeFalsy()
    expect(await searchProductsForItem('elf setting spray')).toEqual([])
  })
  it('count only when a real chain sells one of them', () => {
    const sold = (title: string, ...domains: string[]) => isRealListing({ title, offers: domains.map((domain) => ({ domain })) })
    expect(sold('e.l.f. SKIN Holy Hydration! Thirst Burst Drops - 1 fl oz', 'target.com', 'walmart.com')).toBe(true)
    expect(sold('e.l.f. Power Grip Setting Spray - 2.7 oz', 'walmart.com')).toBe(false)
    expect(sold('e.l.f. Drops - 1 oz- Pack of 2', 'target.com')).toBe(false)
    expect(sold('(3 Pack) e.l.f. Mascara', 'target.com')).toBe(false)
    expect(sold('Bounty Paper Towels, 12 pack', 'target.com')).toBe(true)
    expect(isRealListing({ title: 'Bounty' })).toBe(false)
  })
  it('lose their selling points and sizes', () => {
    expect(cleanListing({ title: 'e.l.f. Clear Brow & Lash Mascara Crystal - .08 fl oz: Paraben-Free, Vegan', brand: 'e.l.f.' })?.name).toBe('Clear Brow & Lash Mascara Crystal')
    expect(cleanListing({ title: 'e.l.f. Power Grip Setting Spray - Dewy - 2.7 fl oz', brand: 'e.l.f.' })?.name).toBe('Power Grip Setting Spray - Dewy')
  })
})
