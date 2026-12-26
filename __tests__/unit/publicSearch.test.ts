/**
 * Searching by name has to cover pet food, beauty and household products too.
 *
 * @jest-environment node
 */
import { matchAllReceiptItems, searchProductsForItem } from '@/lib/receipt/productMatcher'
import { forgetSearches, searchOtherSections } from '@/lib/publicSearch'
import { toReceiptItem } from '@/lib/receipt/receiptParser'

const realFetch = global.fetch
afterEach(() => {
  global.fetch = realFetch
  forgetSearches()
})

/** Answers per site; undefined is a site that's down. Returns the addresses asked. */
function answer(sites: Record<string, unknown>) {
  const asked: string[] = []
  global.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input)
    asked.push(url)
    const site = Object.keys(sites).find((s) => url.includes(s))
    return { ok: !!site, status: site ? 200 : 503, json: async () => sites[site!] }
  }) as unknown as typeof fetch
  return asked
}
const none = { hits: [], products: [] }
const listing = (code: string, product_name: string, brands: string) => ({ code, product_name, brands, countries_tags: ['en:united-states'] })
const sections = {
  '/api/products?q=': none,
  'search.openfoodfacts.org': none,
  openpetfoodfacts: { products: [listing('0642863107030', 'Dental Treats', 'Greenies')] },
  openbeautyfacts: { products: [listing('0011111018723', 'Original Beauty Bar', 'Dove')] },
  openproductsfacts: { products: [listing('0030772087114', 'Paper towels', 'Bounty')] },
}

it('finds pet food, beauty and household products by name', async () => {
  answer(sections)
  expect((await searchProductsForItem('greenies dental treats'))[0]).toMatchObject({ upc: '0642863107030', brand: 'Greenies' })
  expect((await searchProductsForItem('dove beauty bar'))[0].upc).toBe('0011111018723')
  expect((await searchProductsForItem('bounty paper towels'))[0].upc).toBe('0030772087114')
})

it('puts the brand someone typed ahead of the same words from others', async () => {
  answer({ ...sections, openpetfoodfacts: { products: [listing('1', 'Dog food', 'co op'), listing('2', 'One Adult Dog Food', 'Purina')] } })
  expect((await searchProductsForItem('purina dog food')).slice(0, 2).map((p) => p.upc)).toEqual(['2', '1'])
})

it('puts products already in OpenAisle first, once each', async () => {
  answer({ ...sections, '/api/products?q=': { products: [{ upc: '0642863107030', name: 'Greenies Dental Treats, Cat', nameFrom: 'shopper' }] } })
  const found = await searchProductsForItem('greenies dental treats')
  expect(found[0]).toMatchObject({ name: 'Greenies Dental Treats, Cat', nameFrom: 'shopper' })
  expect(found.filter((p) => p.upc === '0642863107030')).toHaveLength(1)
})

it('still answers when one section is down, and says so when all are', async () => {
  answer({ openpetfoodfacts: sections.openpetfoodfacts })
  expect((await searchProductsForItem('greenies dental treats'))[0].upc).toBe('0642863107030')
  forgetSearches()
  answer({})
  await expect(searchProductsForItem('greenies dental treats')).rejects.toThrow()
})

it("stays under the databases' limit, keeping room for what someone types", async () => {
  const asked = answer(sections)
  const pet = () => asked.filter((u) => u.includes('openpetfoodfacts')).length
  for (let i = 0; i < 20; i++) await searchOtherSections(`receipt line ${i}`, true)
  expect(pet()).toBe(5)
  await searchOtherSections('receipt line 1', true) // Already answered.
  expect(await searchOtherSections('typed by the shopper')).not.toBeNull()
  for (let i = 0; i < 20; i++) await searchOtherSections(`typed ${i}`)
  expect(pet()).toBe(9)
})

it('matches a receipt line to a product outside the food section', async () => {
  answer(sections)
  const line = toReceiptItem(
    { lineText: 'BNTY PAPER TOWELS', brand: 'Bounty', productName: 'Paper Towels', quantity: 1, unitPrice: null, totalPrice: 5.99, confidence: 0.9, isPromotion: false, searchQuery: 'Bounty paper towels' },
    0,
  )
  const [item] = await matchAllReceiptItems([line], undefined, undefined, 'Publix')
  expect(item.matchedProduct?.upc).toBe('0030772087114')
})
