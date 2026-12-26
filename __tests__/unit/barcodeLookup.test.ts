import { cleanListing, lookupBarcodeOnline } from '@/lib/barcodeLookup'

const realFetch = global.fetch
afterEach(() => { global.fetch = realFetch })
const answer = (handler: (url: string) => object | number) => {
  const asked: string[] = []
  global.fetch = (async (url: string) => {
    asked.push(url)
    const body = handler(url)
    return typeof body === 'number' ? { ok: false, status: body, headers: new Headers({ 'Retry-After': '54' }), json: async () => ({}) } : { ok: true, status: 200, json: async () => body }
  }) as unknown as typeof fetch
  return asked
}

// What UPCitemdb returned for the cans, bag and treats on a real receipt.
it.each([
  ["Hill's Science Diet Adult 7+ Savory Chicken Entr&eacute;e Canned Cat Food, 5.5 oz, 24-pack", "Hill's Science Diet", 'Adult 7+ Savory Chicken Entree Canned Cat Food', "Hill's Science Diet"],
  ["Hill's Science Diet Wet Cat Food, Adult, Savory Turkey Recipe, 5.5 Ounce (Pack of 12) (B002Z9HI6S)", "Hill's Science Diet", 'Wet Cat Food, Adult, Savory Turkey Recipe', "Hill's Science Diet"],
  ['Hill s Science Diet Adult Indoor Chicken Recipe Dry Cat Food  3.5 lb bag', 'Hill s Pet Nutrition', "Hill's Science Diet Adult Indoor Chicken Recipe Dry Cat Food", "Hill's Pet Nutrition"],
  ['Greenies Feline Oven Roasted Chicken Flavor Adult Natural Dental Cat Treats  2.1 oz Pouch', 'GREENIES', 'Feline Oven Roasted Chicken Flavor Adult Natural Dental Cat Treats', 'GREENIES'],
])('tidies the listing "%s"', (title, brand, name, cleanBrand) => {
  expect(cleanListing({ title, brand, category: 'Animals & Pet Supplies > Pet Supplies' })).toEqual({ name, brand: cleanBrand, productType: 'petfood' })
})

it('asks every Open Facts site at once, then the general list', async () => {
  const asked = answer((url) => (url.includes('openfoodfacts') ? 404 : { items: [{ title: 'Cat Treats', brand: 'Greenies' }] }))
  expect(await lookupBarcodeOnline('0642863111303')).toMatchObject({ found: true, source: 'upcitemdb', product: { name: 'Cat Treats', upc: '0642863111303' } })
  expect(asked[0]).toContain('product_type=all')
  expect(asked[1]).toContain('upc=642863111303')
})

it('keeps pet food as pet food and stops at the first answer', async () => {
  const asked = answer(() => ({ status: 1, product: { code: '0052742221007', product_name: 'Science Diet Cat Food', product_type: 'petfood' } }))
  expect(await lookupBarcodeOnline('0052742221007')).toMatchObject({ found: true, product: { productType: 'petfood' } })
  expect(asked).toHaveLength(1)
})

it('tells "not listed" from "no answer"', async () => {
  answer(() => 404)
  expect((await lookupBarcodeOnline('0642863111303')).error).toBeUndefined()
  answer((url) => (url.includes('upcitemdb') ? 429 : 404))
  expect(await lookupBarcodeOnline('0642863111303')).toMatchObject({ found: false, error: expect.any(String) })
  // Told to slow down, so it isn't asked again right away.
  const asked = answer(() => 404)
  expect((await lookupBarcodeOnline('0052742661308')).error).toBeDefined()
  expect(asked).toHaveLength(1)
})
