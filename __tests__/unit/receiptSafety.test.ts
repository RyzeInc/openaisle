/** What keeps receipts from going to the wrong store, twice, or nowhere. */
import { take } from '@/convex/limits'
import { isSameReceipt } from '@/lib/receipt/sameReceipt'
import { findReceiptStore, type KnownStore } from '@/lib/receipt/storeCheck'
import { normalizeShorthand, toChainKey } from '@/lib/receipt/shorthandNormalizer'
import { matchAllReceiptItems, searchProductsForItem } from '@/lib/receipt/productMatcher'
import { toReceiptItem } from '@/lib/receipt/receiptParser'
import { forgetSearches } from '@/lib/publicSearch'
import { pricesWaiting, savePrice, sendWaitingPrices, type ShelfPrice } from '@/lib/priceOutbox'
import { TimeoutError } from '@/lib/withTimeout'
import { tidyDetail } from '@/lib/problemKinds'

const key = (line: string) => normalizeShorthand(line).key

describe('what a receipt line is remembered under', () => {
  it('tells sizes and kinds of the same product apart', () => {
    expect(key('MILK 2% GAL')).not.toBe(key('MILK 1% GAL'))
    expect(key('SD C 7+ CKN 5.5 OZ')).not.toBe(key('SD C CKN 5.5 OZ'))
    expect(key('CHEERIOS 12 OZ')).not.toBe(key('CHEERIOS 18 OZ'))
  })
  it('ignores the price, the tax letters and how the size is spelled', () => {
    expect(key('ELF PWRGRP SPR 2.7 OZ 11.00T')).toBe(key('ELF PWRGRP SPR 2.70OZ'))
    expect(key('BANANAS 1.27 F')).toBe(key('BANANAS'))
  })
  it('gives a chain one name that stays the same', () => {
    for (const [printed, chain] of [['PUBLIX SUPER MARKET #1234', 'publix'], ['CVS/pharmacy', 'cvs'], ["Sam's Club", 'samsclub'], ['Whole Foods Market', 'wholefoods'], ["Pete's Corner", undefined]]) {
      if (chain) expect(toChainKey(printed)).toBe(chain)
      expect(toChainKey(toChainKey(printed))).toBe(toChainKey(printed))
    }
  })
})

describe('which store a receipt is from', () => {
  const publix: KnownStore = { id: 'p', name: 'Publix Lake Ella', chainName: 'Publix', address: '1700 N Monroe St, Tallahassee, FL' }
  const cvsA: KnownStore = { id: 'a', name: 'CVS Tennessee St', chainName: 'CVS', address: '100 W Tennessee St' }
  const cvsB: KnownStore = { id: 'b', name: 'CVS Monroe', chainName: 'CVS', address: '2050 N Monroe St' }
  const stores = [publix, cvsA, cvsB]
  const receipt = (storeName: string | null, storeAddress: string | null = null) => ({ storeName, storeAddress })

  const from = (r: Parameters<typeof findReceiptStore>[0], likelyId?: string) => {
    const { store, certain, candidates } = findReceiptStore(r, stores, likelyId)
    return { store: store?.id ?? null, certain, candidates: candidates.map((s) => s.id) }
  }

  it('is certain when the address or the number fits', () => {
    expect(from(receipt('PUBLIX', '1700 North Monroe Street'))).toMatchObject({ store: 'p', certain: true })
    expect(from(receipt('CVS Pharmacy', '2050 N. Monroe'))).toEqual({ store: 'b', certain: true, candidates: ['b', 'a'] })
    expect(findReceiptStore({ ...receipt('CVS'), storeNumber: '0042' }, [cvsA, { ...cvsB, storeNumber: '42' }])).toMatchObject({ store: { id: 'b' }, certain: true })
  })
  it('asks when only the name fits', () => {
    expect(from(receipt('Publix Super Markets'))).toMatchObject({ store: 'p', certain: false })
    expect(findReceiptStore(receipt("PETE'S CORNER MARKET"), [{ id: 'x', name: "Pete's Corner", chainName: 'Unknown' }])).toMatchObject({ store: { id: 'x' }, certain: false })
  })
  it("doesn't pick one of several at random, but where they are settles it", () => {
    expect(from(receipt('CVS'))).toMatchObject({ store: null, certain: false })
    expect(from(receipt('CVS'), 'b')).toMatchObject({ store: 'b', certain: false })
    expect(from(receipt('CVS'), 'p')).toMatchObject({ store: null })
  })
  it('never offers a store the address rules out', () => {
    expect(from(receipt('Publix', '9999 Elsewhere Rd'), 'p')).toEqual({ store: null, certain: false, candidates: ['p'] })
  })
  it('tells apart two stores with the same street number', () => {
    const twins = [{ ...publix, id: '1', address: '1700, West Tharpe Street, Tallahassee, FL, 32303' }, { ...publix, id: '2', address: '1700 Elm St, Ocala, FL 34470' }]
    expect(findReceiptStore(receipt('Publix', '1700 Elm St'), twins)).toMatchObject({ store: null, certain: false })
    expect(findReceiptStore({ ...receipt('Publix', '1700 Elm St'), zipCode: '34470-1234' }, twins)).toMatchObject({ store: { id: '2' }, certain: true })
    expect(findReceiptStore({ ...receipt(null, '1700 Elm St'), zipCode: '34470' }, twins)).toMatchObject({ store: { id: '2' }, certain: true })
  })
  it('has nothing to offer for a new chain, or an unnamed receipt', () => {
    expect(from(receipt("Trader Joe's"), 'p')).toEqual({ store: null, certain: false, candidates: [] })
    expect(from(receipt(null), 'p')).toEqual({ store: null, certain: false, candidates: [] })
  })
})

describe('the same receipt twice', () => {
  const at = Date.parse('2026-12-20T18:02:00')
  const a = { chainKey: 'cvs', receiptDate: at, receiptTime: '18:02', totalCents: 3225, transactionId: '9012' }
  it('is recognized, even when part of it was misread', () => {
    expect(isSameReceipt(a, { ...a })).toBe(true)
    expect(isSameReceipt(a, { ...a, transactionId: '9O12', receiptDate: at + 60_000 })).toBe(true)
    expect(isSameReceipt(a, { ...a, totalCents: undefined })).toBe(true)
  })
  it("isn't confused by another trip or store", () => {
    expect(isSameReceipt(a, { ...a, transactionId: '9013', receiptDate: at + 3 * 3_600_000, receiptTime: '21:02' })).toBe(false)
    expect(isSameReceipt(a, { ...a, chainKey: 'publix' })).toBe(false)
    expect(isSameReceipt(a, { ...a, receiptDate: at + 7 * 86_400_000 })).toBe(false)
  })
})

describe('matching asks our own products first', () => {
  const ours = { upc: '0609332847590', name: 'Power Grip Dewy Setting Spray', brand: 'e.l.f.', sizeText: '2.7 fl oz', imageUrl: 'https://ours/1.jpg' }
  const item = () =>
    toReceiptItem(
      { lineText: 'ELF PWRGRP SET SPR', brand: 'e.l.f.', productName: 'Power Grip Dewy Setting Spray', quantity: 1, unitPrice: 11, totalPrice: 11, confidence: 0.9, isPromotion: false, searchQuery: 'e.l.f. power grip setting spray' },
      0,
    )
  const answer = (body: object, status = 200) => ({ ok: status < 400, status, json: async () => body })
  let asked: string[]
  const answers = (reply: (url: string) => unknown) => {
    asked = []
    global.fetch = jest.fn(async (url: string) => {
      asked.push(url)
      return reply(url) ?? answer({ hits: [], products: [] })
    }) as unknown as typeof fetch
  }
  beforeEach(() => {
    forgetSearches()
    jest.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => jest.restoreAllMocks())

  it('and nobody else once one of them fits', async () => {
    answers((url) => (url.startsWith('/api/products?') ? answer({ products: [ours] }) : undefined))
    const [matched] = await matchAllReceiptItems([item()])
    expect(matched).toMatchObject({ matchConfidence: 'high', matchedProduct: { upc: ours.upc, imageUrl: ours.imageUrl } })
    expect(asked).toHaveLength(1)
  })
  it('then English, then the other languages', async () => {
    const spray = { code: '0609332847590', product_name: 'Power Grip Dewy Setting Spray', brands: ['e.l.f.'], image_url: 'https://x/2.jpg' }
    answers((url) => (/langs=nl/.test(url) ? answer({ hits: [spray] }) : undefined))
    const [matched] = await matchAllReceiptItems([item()])
    expect(matched.matchedProduct?.upc).toBe(spray.code)
    expect(asked.findIndex((u) => /langs=en/.test(u))).toBeLessThan(asked.findIndex((u) => /langs=nl/.test(u)))
  })
  it("doesn't call it 'nothing found' when a database was down", async () => {
    answers((url) => (/openfoodfacts/.test(url) ? answer({}, 503) : undefined))
    const [matched] = await matchAllReceiptItems([item()])
    expect(matched).toMatchObject({ matchedProduct: null, searchFailed: true })
    answers((url) => (url.startsWith('/api/products?') ? answer({}, 502) : undefined))
    await expect(searchProductsForItem('nobody sells this')).rejects.toThrow()
  })
})

describe('prices without signal', () => {
  const price = { storeId: 's', upc: '1', priceCents: 499, priceBasis: 'each' } as unknown as Omit<ShelfPrice, 'saveId'>
  const kept = new Map<string, string>()
  const online = (onLine: boolean) => Object.defineProperty(global, 'navigator', { value: { onLine }, configurable: true })
  beforeEach(() => {
    kept.clear()
    online(true)
    jest.spyOn(console, 'error').mockImplementation(() => {})
    Object.defineProperty(global, 'localStorage', {
      configurable: true,
      value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) },
    })
  })
  afterEach(() => jest.restoreAllMocks())

  it('wait on the phone, and are sent under the same id', async () => {
    const send = jest.fn<Promise<unknown>, [ShelfPrice]>().mockRejectedValueOnce(new TimeoutError('x')).mockResolvedValue({})
    expect(await savePrice(send, price)).toBe('waiting')
    expect(pricesWaiting()).toBe(1)
    expect(await sendWaitingPrices(send)).toBe(1)
    expect(pricesWaiting()).toBe(0)
    expect(send.mock.calls[0][0].saveId).toBe(send.mock.calls[1][0].saveId)
  })
  it("aren't tried forever when the database says no", async () => {
    expect(await savePrice(async () => Promise.reject(new Error('Store not found')), price)).toBe('refused')
    expect(pricesWaiting()).toBe(0)
  })
})

describe('the reading limit', () => {
  it('stops at the limit and starts over after a while', async () => {
    const rows: Record<string, unknown>[] = []
    const db = {
      query: () => ({ withIndex: (_: string, where: (q: unknown) => unknown) => {
        let wanted: unknown
        where({ eq: (_f: string, value: unknown) => (wanted = value) })
        return { first: async () => rows.find((r) => r.key === wanted) ?? null }
      } }),
      insert: async (_: string, row: object) => void rows.push({ ...row, _id: String(rows.length) }),
      patch: async (id: string, change: object) => void Object.assign(rows.find((r) => r._id === id)!, change),
    }
    const run = () => (take as unknown as { _handler: (ctx: unknown, args: object) => Promise<{ ok: boolean; retryAfter?: number }> })._handler({ db }, { windows: [{ key: 'tag', limit: 2, seconds: 600 }] })
    expect([(await run()).ok, (await run()).ok]).toEqual([true, true])
    const refused = await run()
    expect(refused.ok).toBe(false)
    expect(refused.retryAfter).toBeGreaterThan(590)
    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 601_000)
    expect((await run()).ok).toBe(true)
    jest.restoreAllMocks()
  })
})

it('keeps people out of the problem log', () => {
  const tidy = tidyDetail('sam@mail.com called (850) 555-0100, card 4111 1111 1111 1111, user_2abcDEF, item 0052742661308')
  expect(tidy).toBe('[email] called [phone], card [number], [person], item 0052742661308')
})
