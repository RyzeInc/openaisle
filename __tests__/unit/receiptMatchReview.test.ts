import { checkMatches, matchKey, uncheckedMatches } from '@/lib/receipt/matchReview'
import { isScaleLabel, learnFromConfirmation } from '@/lib/receipt/productMatcher'
import { toReceiptItem } from '@/lib/receipt/receiptParser'
import { createLocalMemoryProvider } from '@/lib/receipt/memoryProvider'

const linked = (name: string, upc: string, over: object = {}) => ({
  ...toReceiptItem(
    {
      lineText: name.toUpperCase(), productName: name, quantity: 1, unitPrice: 2, totalPrice: 2,
      confidence: 0.9, isPromotion: false, searchQuery: name,
    },
    0,
  ),
  matchedProduct: { upc, name },
  ...over,
})

describe('second look at the matches', () => {
  const realFetch = global.fetch
  afterEach(() => { global.fetch = realFetch })
  const answer = (checks: unknown, ok = true) => {
    const spy = jest.fn(async (_url: string, _init: { body: string }) => ({ ok, status: ok ? 200 : 502, json: async () => ({ checks }) }))
    global.fetch = spy as unknown as typeof fetch
    return spy
  }

  it('covers what will be saved, and nothing twice', () => {
    const a = linked('Eggs', '1')
    const done = linked('Rice', '2')
    done.checkedKey = matchKey(done)
    const skipped = linked('Celery', '3', { skipped: true })
    const unlinked = linked('Creamer', '4', { matchedProduct: null })
    expect(uncheckedMatches([a, done, skipped, unlinked])).toEqual([a])
  })

  it('looks again after the product or the price changes', () => {
    const item = linked('Eggs', '1')
    item.checkedKey = matchKey(item)
    expect(uncheckedMatches([{ ...item, totalPrice: 3 }])).toHaveLength(1)
    expect(uncheckedMatches([{ ...item, matchedProduct: { upc: '9', name: 'Eggs' } }])).toHaveLength(1)
  })

  it('pairs each verdict with its item, whatever order they come back in', async () => {
    const items = [linked('Eggs', '1'), linked('Broth', '2', { scannedBarcode: true })]
    const spy = answer([{ n: 2, verdict: 'wrong', reason: ' Different broth. ' }, { n: 1, verdict: 'right', reason: '' }])
    const checks = await checkMatches(items, 'abc', 'Publix')
    expect(checks.map((c) => [c.itemId, c.verdict, c.reason])).toEqual([
      [items[0].id, 'right', ''],
      [items[1].id, 'wrong', 'Different broth.'],
    ])
    const sent = JSON.parse(spy.mock.calls[0][1].body)
    expect(sent.lines.map((l: { n: number; scanned: boolean }) => [l.n, l.scanned])).toEqual([[1, false], [2, true]])
  })

  it('leaves out items the reader skipped or answered oddly, so they are not counted as checked', async () => {
    answer([{ n: 1, verdict: 'probably' }])
    expect(await checkMatches([linked('Eggs', '1'), linked('Rice', '2')], 'abc')).toEqual([])
  })

  it('throws when the reader is down', async () => {
    answer(null, false)
    await expect(checkMatches([linked('Eggs', '1')], 'abc')).rejects.toThrow('502')
  })
})

describe('scanning a package for a receipt line', () => {
  it("rejects the store's own weight labels", () => {
    expect(isScaleLabel('201234505999')).toBe(true)
    expect(isScaleLabel('0201234505999')).toBe(true)
    expect(isScaleLabel('016000124790')).toBe(false)
    expect(isScaleLabel('20123451')).toBe(false)
  })
  it('replaces a wrong product that was remembered', async () => {
    const memory = createLocalMemoryProvider()
    await learnFromConfirmation(memory, { rawText: 'PFD OG CHICKEN BONE BROTH', upc: 'wrong' })
    await learnFromConfirmation(memory, { rawText: 'PFD OG CHICKEN BONE BROTH', upc: 'right', replacedUpc: 'wrong' })
    expect(Object.values(memory.dump()).map((h) => h.upc)).toEqual(['right'])
  })
})
