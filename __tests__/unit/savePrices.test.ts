/** Runs the real save functions against a small in-memory database. */
import { keepListing } from '@/convex/keepData'
import { confirmReceiptScan, confirmShelfScan } from '@/convex/scans'
import { promotionFields } from '@/convex/lib/priceFields'
import { labelPromotion } from '@/lib/deal'
import { normalizeLabel } from '@/lib/scanner/normalizeLabel'

jest.mock('@/convex/lib/auth', () => ({ resolveOwnerForWrite: async () => ({ ownerKey: 'anon_test' }) }))
jest.mock('@/convex/lib/contributions', () => ({ recordContribution: async () => 0 }))

type Row = Record<string, unknown> & { _id: string }

function fakeDb() {
  const tables: Record<string, Row[]> = {}
  const all = () => Object.values(tables).flat()
  let next = 0
  const db = {
    insert: async (table: string, row: object) => {
      const _id = `${table}${next++}`
      ;(tables[table] ??= []).push({ ...row, _id })
      return _id
    },
    get: async (id: string) => all().find((row) => row._id === id) ?? null,
    patch: async (id: string, change: object) => void Object.assign(all().find((row) => row._id === id)!, change),
    query: (table: string) => ({
      withIndex: (_: string, where: (q: unknown) => unknown) => {
        const wanted: [string, unknown][] = []
        const q = { eq: (field: string, value: unknown) => (wanted.push([field, value]), q) }
        where(q)
        const match = () => (tables[table] ?? []).find((row) => wanted.every(([f, v]) => row[f] === v)) ?? null
        return { unique: async () => match(), first: async () => match() }
      },
    }),
  }
  return { ctx: { db, storage: {}, scheduler: { runAfter: async () => {} } }, tables }
}

const run = (fn: unknown, ctx: unknown, args: object) =>
  (fn as { _handler: (ctx: unknown, args: object) => Promise<unknown> })._handler(ctx, args)

const DAY = 86_400_000
const promotion = { type: 'multibuy', quantity: 2, totalCents: 1000 }
const shelf = {
  storeId: 's1', upc: '1', priceCents: 699, priceBasis: 'each', unitPriceCents: 14.57, unitBasis: 'oz',
  sizeMin: 48, sizeMax: 48, sizeUnit: 'oz', promotionText: '2 for $10.00', promotionEffectiveCents: 500, promotion,
  tagDetails: { sku: '287494', sizeText: '48 oz' },
  productName: 'Cold Brew Coffee', productBrand: 'Bizzy', productSizeText: '48 oz',
}
const receipt = (item: object, over: object = {}) => ({
  storeId: 's1', batchId: 'b1', items: [{ upc: '1', priceCents: 729, ...item }], ...over,
})

it('saves both prices, the deal, the size and the tag details', async () => {
  const { ctx, tables } = fakeDb()
  await run(confirmShelfScan, ctx, shelf)
  expect(tables.priceObservations[0]).toMatchObject({
    priceCents: 699, promotionEffectiveCents: 500, promotion, unitPriceCents: 14.57,
    tagDetails: { sku: '287494' }, observedSizeText: '48 oz', observedSizeNumeric: 48,
  })
  expect(tables.storeProducts[0]).toMatchObject({ name: 'Cold Brew Coffee', brand: 'Bizzy', sizeText: '48 oz', promotion })
  expect(tables.products[0]).toMatchObject({ name: 'Cold Brew Coffee', brand: 'Bizzy', sizeText: '48 oz' })
})

it("fills in a product's blanks without overwriting what's there", async () => {
  const { ctx, tables } = fakeDb()
  await ctx.db.insert('products', { upc: '1', name: 'Bizzy Organic Cold Brew' })
  await run(confirmShelfScan, ctx, shelf)
  expect(tables.products[0]).toMatchObject({ name: 'Bizzy Organic Cold Brew', brand: 'Bizzy', sizeText: '48 oz' })
})

it('clears a sale that is over', async () => {
  const { ctx, tables } = fakeDb()
  await run(confirmShelfScan, ctx, shelf)
  await run(confirmShelfScan, ctx, { ...shelf, promotionText: undefined, promotionEffectiveCents: undefined, promotion: undefined })
  expect(tables.storeProducts).toHaveLength(1)
  expect(tables.storeProducts[0].promotion).toBeUndefined()
  expect(tables.priceObservations[0].promotion).toEqual(promotion)
})

it('keeps the size and moves the unit price when a receipt has neither', async () => {
  const { ctx, tables } = fakeDb()
  await run(confirmShelfScan, ctx, shelf)
  await run(confirmReceiptScan, ctx, receipt({}))
  expect(tables.storeProducts[0]).toMatchObject({ priceCents: 729, sizeMin: 48, sizeUnit: 'oz', unitPriceCents: 15.2, unitBasis: 'oz' })
})

it('never lets an old receipt replace a newer price', async () => {
  const { ctx, tables } = fakeDb()
  await run(confirmShelfScan, ctx, shelf)
  await run(confirmReceiptScan, ctx, receipt({ priceCents: 599 }, { receiptDate: Date.now() - 90 * DAY }))
  expect(tables.storeProducts[0].priceCents).toBe(699)
  expect(tables.priceObservations).toHaveLength(2)
})

it('saves every receipt line but nothing about the shopper', async () => {
  const { ctx, tables } = fakeDb()
  const lines = [{ text: 'MYSTERY ITEM', totalCents: 250 }]
  await run(confirmReceiptScan, ctx, receipt({}, { receiptMeta: { lines, loyaltyId: '555', cashierName: 'Sam', storePhone: '555-0100' } }))
  expect(tables.receipts[0]).toMatchObject({ lines, storePhone: '555-0100' })
  expect(JSON.stringify(tables.receipts[0])).not.toMatch(/Sam|"555"/)
})

it('accepts every part of a deal the app can send', () => {
  const drop = labelPromotion(normalizeLabel({ displayPrice: 1.69, wasPrice: 2.69, tagType: 'price_drop' }))!
  expect(drop.wasCents).toBe(269)
  const accepted = Object.keys((promotionFields as unknown as { fields: object }).fields)
  expect(accepted).toEqual(expect.arrayContaining(Object.keys(drop)))
})

it('lets a shopper fix an unlisted name, but not a listed one', async () => {
  const { ctx, tables } = fakeDb()
  await run(confirmReceiptScan, ctx, receipt({ productName: 'Savory Turkey Dog Food', productBrand: "Stella & Chewy's" }))
  const fix = { productName: 'Savory Turkey Cat Food', productBrand: "Hill's Science Diet", nameCorrected: true }
  await run(confirmReceiptScan, ctx, receipt(fix, { batchId: 'b2' }))
  expect(tables.products[0]).toMatchObject({ name: 'Savory Turkey Cat Food', brand: "Hill's Science Diet" })
  expect(tables.storeProducts[0]).toMatchObject({ name: 'Savory Turkey Cat Food', brand: "Hill's Science Diet" })
  // A listing found later fills in the rest, and leaves their name alone.
  await run(keepListing, ctx, { upc: '1', name: 'Wet Cat Food', sizeText: '5.5 oz', productType: 'petfood', source: 'openfoodfacts' })
  expect(tables.products[0]).toMatchObject({ name: 'Savory Turkey Cat Food', sizeText: '5.5 oz', source: 'openfoodfacts' })

  await run(keepListing, ctx, { upc: '2', name: 'Oat Milk', productType: 'food', source: 'openfoodfacts' })
  await run(confirmReceiptScan, ctx, receipt({ upc: '2', productName: 'Nonsense', nameCorrected: true }, { batchId: 'b3' }))
  expect(tables.products[1].name).toBe('Oat Milk')
})
