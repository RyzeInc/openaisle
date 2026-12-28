/**
 * A list that belongs to no store: reading it, finding what fits, and ranking
 * stores without being fooled by gaps, old prices or odd sizes.
 *
 * @jest-environment node
 */
import { amountForProduct, compareStores, costOf, pickOffer, type Offer } from '@/lib/basket/compareStores'
import { readList, readWanted, stapleFor, SUGGESTIONS } from '@/lib/basket/wanted'

const NOW = Date.UTC(2026, 11, 27)
const DAY = 86_400_000

describe('reading a list', () => {
  it('reads a pasted numbered list', () => {
    const pasted = '1. Eggs\n2. Milk\n3. Bread\n4. Chicken breast\n5. Ground beef\n6. Cheese\n7. Bananas\n8. Potatoes\n9. Onions\n10. Rice\n11. Pasta\n12. Olive oil'
    const list = readList(pasted)
    expect(list.map((e) => e.name)).toEqual(['Eggs', 'Milk', 'Bread', 'Chicken breast', 'Ground beef', 'Cheese', 'Bananas', 'Potatoes', 'Onions', 'Rice', 'Pasta', 'Olive oil'])
    expect(list.every((e) => e.quantity === 1)).toBe(true)
    // Every one of them has a usual amount to compare.
    expect(list.every((e) => readWanted(e.name).amount)).toBe(true)
  })

  it.each([
    ['eggs, milk; bread', [['Eggs', 1], ['Milk', 1], ['Bread', 1]]],
    ['2 milk', [['Milk', 2]]],
    ['2x bread\nrice x3\nPasta (2)', [['Bread', 2], ['Rice', 3], ['Pasta', 2]]],
    ['2% milk', [['2% milk', 1]]],
    ['5 lb potatoes', [['5 lb potatoes', 1]]],
    ['18 eggs', [['18 ct eggs', 1]]],
    ['- [ ] egg\n• Eggs', [['Egg', 2]]],
    ['\n , 3. \n', []],
  ])('reads %j', (text, expected) => {
    expect(readList(text).map((e) => [e.name, e.quantity])).toEqual(expected)
  })
})

describe('what counts as it', () => {
  const fits = (wanted: string, name: string, more = {}) => readWanted(wanted).fits({ name, ...more })

  it.each([
    ['Eggs', 'Large Eggs'], ['Eggs', 'Large White Eggs'], ['Eggs', 'Cage Free Large Brown Eggs, 12 Count'],
    ['Milk', 'Whole Milk Gallon'], ['Milk', '2% Reduced Fat Milk'],
    ['Bread', 'White Sandwich Bread'], ['Bread', 'Honey Wheat Bread'],
    ['Chicken breast', 'Boneless Skinless Chicken Breasts'],
    ['Ground beef', 'Ground Beef 80/20'], ['Ground beef', 'Ground Chuck'],
    ['Cheese', 'Great Value Shredded Mozzarella'], ['Cheddar cheese', 'Shredded Cheddar Cheese'],
    ['Bananas', 'Bananas'], ['Potatoes', 'Russet Potatoes 5 lb'], ['Onions', 'Yellow Onions'],
    ['Rice', 'Long Grain White Rice'], ['Pasta', 'Pasta Spaghetti'], ['Pasta', 'Penne Rigate'],
    ['Olive oil', 'Extra Virgin Olive Oil'], ['Potato chips', 'Classic Potato Chips'],
  ])('%s: %s', (wanted, name) => expect(fits(wanted, name)).toBe(true))

  it.each([
    ['Eggs', 'Wide Egg Noodles'], ['Eggs', 'Liquid Egg Whites'], ['Eggs', '100% Egg White'],
    ['Milk', 'Unsweetened Almond Milk'], ['Milk', 'Milk Chocolate Bar'],
    ['Bread', 'Italian Bread Crumbs'], ['Bread', 'Banana Bread'],
    ['Chicken breast', 'Adult 7+ Savory Chicken Entree Canned Cat Food'],
    ['Cheese', 'Macaroni & Cheese Dinner'], ['Cheese', 'Cream Cheese'],
    ['Bananas', 'Body armor strawberry banana'], ['Potatoes', 'Classic Potato Chips'], ['Potatoes', 'Sweet Potatoes'],
    ['Onions', 'Toasted chips sour cream and onion'], ['Rice', 'Rice Krispies Treats'],
    ['Pasta', 'Pasta Sauce Marinara'], ['Olive oil', 'Tuna in Olive Oil'],
    ['Butter', 'Peanut Butter Creamy'], ['Honey', 'Honey Roasted Peanuts'], ['Apples', 'Apple Juice'],
    ['Whole milk', '2% Reduced Fat Milk'], ['Spaghetti', 'Penne Rigate'], ['Cheddar', 'Shredded Mozzarella'],
  ])('%s, not %s', (wanted, name) => expect(fits(wanted, name)).toBe(false))

  it('skips pet food and beauty products whatever they are called', () => {
    expect(fits('Salmon', 'Salmon', { productType: 'petfood' })).toBe(false)
  })

  it('needs every word of something it has no rule for', () => {
    expect(fits('dragon fruit', 'Dragon Fruit')).toBe(true)
    expect(fits('dragon fruit', 'Dragon Fruit Drink')).toBe(false)
    expect(fits('dragon fruit', 'Fruit Cocktail')).toBe(false)
    expect(readWanted('dragon fruit').amount).toBeUndefined()
  })

  it('looks for a brand in the brand', () => {
    expect(fits('barilla pasta', 'Penne', { brand: 'Barilla' })).toBe(true)
    expect(fits('barilla pasta', 'Penne', { brand: 'De Cecco' })).toBe(false)
  })

  it('takes the size someone asks for', () => {
    expect(readWanted('half gallon milk').amount).toEqual({ size: 0.5, unit: 'gal' })
    expect(readWanted('5 lb potatoes').amount).toEqual({ size: 5, unit: 'lb' })
    expect(fits('5 lb potatoes', 'Russet Potatoes')).toBe(true)
    expect(fits('18 ct eggs', 'Large Eggs')).toBe(true)
  })

  it('knows every suggestion, and the plain word for a product', () => {
    for (const name of SUGGESTIONS) expect([name, stapleFor(name)]).toEqual([name, name])
    expect(stapleFor('Whole Milk Gallon')).toBe('Milk')
    expect(stapleFor('Oreo Cookies')).toBe('Cookies')
    expect(stapleFor('Glass Dropper Bottle')).toBeNull()
  })
})

describe('the same amount everywhere', () => {
  const tag = (priceCents: number, over = {}) => ({ priceCents, observedAt: NOW, ...over })
  const dozen = { size: 12, unit: 'ct' }
  const pound = { size: 1, unit: 'lb' }

  it('turns 18 eggs into the price of a dozen', () => {
    expect(costOf(tag(450), { sizeText: '18 ct' }, dozen)).toEqual({ costCents: 300, sameAmount: true })
  })
  it('reads the size from the name, or from the unit price', () => {
    expect(costOf(tag(368), { name: 'Whole Milk Gallon' }, { size: 1, unit: 'gal' })).toEqual({ costCents: 368, sameAmount: true })
    expect(costOf(tag(400, { unitPriceCents: 25, unitBasis: 'oz' }), { name: 'Pasta' }, { size: 16, unit: 'oz' })).toEqual({ costCents: 400, sameAmount: true })
  })
  it('charges by weight for what is sold by weight', () => {
    expect(costOf(tag(59, { priceBasis: 'lb' }), {}, { size: 5, unit: 'lb' })).toEqual({ costCents: 295, sameAmount: true })
    expect(costOf(tag(25, { priceBasis: 'oz' }), {}, pound)).toEqual({ costCents: 400, sameAmount: true })
  })
  it("doesn't trust an unknown size or a huge sack", () => {
    expect(costOf(tag(399), { name: 'Large Eggs' }, dozen)).toEqual({ costCents: 399, sameAmount: false })
    expect(costOf(tag(2000), { sizeText: '20 lb' }, { size: 2, unit: 'lb' })).toEqual({ costCents: 200, sameAmount: false })
  })
  it("leaves out what can't be compared", () => {
    expect(costOf(tag(99, { priceBasis: 'lb' }), {}, dozen)).toBeNull()
  })
  it('compares one product by weight only when a store sells it that way', () => {
    expect(amountForProduct({}, [tag(399)])).toBeUndefined()
    expect(amountForProduct({ sizeText: '12 oz (340g)' }, [tag(399), tag(24, { priceBasis: 'oz' })])).toEqual({ size: 12, unit: 'oz' })
    expect(amountForProduct({}, [tag(59, { priceBasis: 'lb' })])).toEqual({ size: 1, unit: 'lb' })
  })
  it('picks the cheapest that is recent and the right amount', () => {
    const offers = [
      { id: 'old', costCents: 100, sameAmount: true, observedAt: NOW - 90 * DAY },
      { id: 'unsure', costCents: 150, sameAmount: false, observedAt: NOW },
      { id: 'dear', costCents: 300, sameAmount: true, observedAt: NOW },
      { id: 'good', costCents: 250, sameAmount: true, observedAt: NOW },
    ]
    expect(pickOffer(offers, NOW)).toMatchObject({ id: 'good' })
  })
})

describe('ranking stores', () => {
  const offer = (storeId: string, costCents: number, over: Partial<Offer> = {}): Offer => ({
    storeId, productId: 'p', productName: 'P', priceCents: costCents, priceBasis: 'each', observedAt: NOW, costCents, sameAmount: true, ...over,
  })
  const line = (id: string, offers: Offer[], quantity = 1) => ({ id, quantity, offers })

  it('names the cheapest of the complete stores', () => {
    const result = compareStores([line('a', [offer('x', 300), offer('y', 200)]), line('b', [offer('x', 100), offer('y', 150)], 2)], NOW)
    expect(result.stores.map((s) => [s.storeId, s.totalCents])).toEqual([['x', 500], ['y', 500]])
    expect(result.best).toBeNull() // A tie saves nothing.
    const other = compareStores([line('a', [offer('x', 300), offer('y', 200)])], NOW)
    expect(other).toMatchObject({ best: { storeId: 'y' }, savingCents: 100 })
  })

  it('never puts a store with one price above a complete one', () => {
    const { stores, best } = compareStores([line('a', [offer('full', 300), offer('gap', 280)]), line('b', [offer('full', 400)])], NOW)
    expect(stores.map((s) => s.storeId)).toEqual(['full', 'gap'])
    expect(best).toBeNull()
    expect(stores[1]).toMatchObject({ pricedCount: 1, itemCount: 2, versusFirst: { items: 1, deltaCents: -20 } })
  })

  it('counts old prices and odd sizes, but never lets them win', () => {
    const { stores, best } = compareStores(
      [line('a', [offer('new', 300), offer('old', 100, { observedAt: NOW - 60 * DAY }), offer('odd', 90, { sameAmount: false })])],
      NOW,
    )
    expect(stores[0].storeId).toBe('new')
    expect(best).toBeNull()
    expect(stores.find((s) => s.storeId === 'old')).toEqual({ storeId: 'old', totalCents: 100, itemCount: 1, pricedCount: 1, oldCount: 1, otherAmountCount: 0 })
    expect(stores.find((s) => s.storeId === 'odd')).toMatchObject({ otherAmountCount: 1 })
  })

  it('has nothing to say about an empty basket', () => {
    expect(compareStores([], NOW)).toEqual({ stores: [], best: null, savingCents: 0 })
  })
})
