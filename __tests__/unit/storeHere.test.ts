/** Which store the phone says they're in, and when to ask instead. */
import { CHOICE_LASTS_MS, SEEN_LASTS_MS, decideStore, findStoreHere, storeStreet, type Here } from '@/lib/storeHere'

const publix = { id: 'publix', name: 'Publix', lat: 30.4628, lng: -84.28456 }
const aldi = { id: 'aldi', name: 'Aldi', lat: 30.4275, lng: -84.23995 }
/** About 80 m from Publix. */
const nextDoor = { id: 'cvs', name: 'CVS', lat: 30.4628, lng: -84.28373 }
const at = (s: { lat: number; lng: number }, accuracy = 15) => ({ lat: s.lat, lng: s.lng, accuracy })

describe('where the phone says they are', () => {
  it('is certain inside a store with nothing beside it', () => {
    expect(findStoreHere(at(publix), [publix, aldi])).toEqual({ status: 'at', storeId: 'publix' })
  })
  it("isn't when the store next door is about as close", () => {
    expect(findStoreHere({ lat: 30.4628, lng: -84.28410, accuracy: 20 }, [publix, nextDoor]).status).toBe('unsure')
  })
  it("isn't when the location is vague", () => {
    expect(findStoreHere(at(publix, 3000), [publix, aldi])).toEqual({ status: 'unsure', nearby: ['publix'] })
  })
  it('knows when they are nowhere near one', () => {
    expect(findStoreHere(at({ lat: 30.6, lng: -84.5 }), [publix, aldi, { id: 'x', name: 'No pin' }])).toEqual({ status: 'away' })
  })
})

describe('the store a price goes to', () => {
  const now = 1_800_000_000_000
  const decide = (over: Partial<Parameters<typeof decideStore>[0]>) => decideStore({ choice: null, here: null, seen: null, last: null, now, ...over })
  const inside = (storeId: string): Here => ({ status: 'at', storeId })

  it('is where they are, not where they went last time', () => {
    expect(decide({ here: inside('publix'), last: 'aldi' })).toEqual({ storeId: 'publix', sure: true })
  })
  it('is asked about when only the last visit is known', () => {
    expect(decide({ last: 'aldi' })).toEqual({ storeId: 'aldi', sure: false })
    expect(decide({ here: { status: 'away' }, last: 'aldi' }).sure).toBe(false)
    expect(decide({})).toEqual({ storeId: null, sure: false })
  })
  it('suggests one nearby over one across town', () => {
    const here: Here = { status: 'unsure', nearby: ['cvs', 'publix'] }
    expect(decide({ here, last: 'aldi' }).storeId).toBe('cvs')
    expect(decide({ here, last: 'publix' }).storeId).toBe('publix')
  })
  it('is the one they picked, even if the phone disagrees', () => {
    const choice = { storeId: 'cvs', at: now - 60_000, over: 'publix' }
    expect(decide({ choice, here: inside('publix') })).toEqual({ storeId: 'cvs', sure: true })
  })
  it('changes once they have driven to another store', () => {
    const choice = { storeId: 'cvs', at: now - 3_600_000, over: 'publix' }
    expect(decide({ choice, here: inside('aldi') }).storeId).toBe('aldi')
  })
  it('is asked again after a few hours', () => {
    expect(decide({ choice: { storeId: 'cvs', at: now - CHOICE_LASTS_MS }, last: 'cvs' })).toEqual({ storeId: 'cvs', sure: false })
  })
  it('survives a weak signal inside the store, but not for long', () => {
    const seen = { storeId: 'publix', at: now - 60_000 }
    expect(decide({ seen })).toEqual({ storeId: 'publix', sure: true })
    expect(decide({ seen, here: { status: 'unsure', nearby: ['cvs', 'publix'] } }).sure).toBe(true)
    expect(decide({ seen, here: { status: 'away' } }).sure).toBe(false)
    expect(decide({ seen: { ...seen, at: now - SEEN_LASTS_MS } }).sure).toBe(false)
  })
})

it('tells one Publix from another by its street', () => {
  expect(storeStreet('1700, West Tharpe Street, Tallahassee, FL, 32303')).toBe('West Tharpe Street')
  expect(storeStreet('5032, Unit 1, Capital Circle Southwest, Tallahassee, FL')).toBe('Capital Circle Southwest')
  expect(storeStreet('3122-600, Mahan Drive, Tallahassee, FL')).toBe('Mahan Drive')
  expect(storeStreet('1700 N Monroe St, Tallahassee, FL')).toBe('N Monroe St')
  expect(storeStreet(undefined)).toBeUndefined()
})
