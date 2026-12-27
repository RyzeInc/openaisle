/**
 * Where a store is, from the address its receipt printed.
 *
 * OpenStreetMap knows the building. A plain address lookup only knows the
 * street, often 200 m from the door, which is too far to tell that someone is
 * inside. So only the store itself will do: a wrong place would send prices to
 * the wrong store, and no place just means we ask.
 */

import { calculateDistance } from "./geo";
import { sameChain } from "./receipt/storeCheck";
import { toChainKey } from "./receipt/shorthandNormalizer";

const USER_AGENT = "OpenAisle - Web - Version 1.0 - https://openaisle.app";
const TIMEOUT_MS = 10_000;
/** OpenStreetMap asks for no more than one request a second. */
export const PAUSE_MS = 1100;
/** Two listings farther apart than this aren't one store. */
const ONE_STORE_M = 300;
/** How far a street address can be from the store it belongs to. */
const NEAR_ADDRESS_M = 500;
const METERS_PER_MILE = 1609.34;

export interface StoreToPlace {
  chain: string;
  /** The first line only: "1700 W Tharpe St". */
  street: string;
  city?: string;
  state?: string;
  zipCode?: string;
}

export interface Place {
  lat: number;
  lng: number;
}

/** What we use of an OpenStreetMap search result. */
export interface Listing {
  lat: string;
  lon: string;
  name?: string;
  category?: string;
  type?: string;
  address?: { house_number?: string; road?: string; postcode?: string; "ISO3166-2-lvl4"?: string };
}

type GetJson = (url: string) => Promise<unknown>;

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "User-Agent": USER_AGENT } });
  if (!response.ok) throw new Error(`${new URL(url).hostname} said ${response.status}`);
  return await response.json();
}

const meters = (a: Place, b: Place) => calculateDistance(a.lat, a.lng, b.lat, b.lng) * METERS_PER_MILE;
const placeOf = (l: Listing): Place => ({ lat: Number(l.lat), lng: Number(l.lon) });
const zip5 = (text?: string) => text?.match(/\d{5}/)?.[0];

const NOT_A_NAME = /^(north|south|east|west|n|s|e|w|ne|nw|se|sw|northeast|northwest|southeast|southwest|street|st|road|rd|avenue|ave|boulevard|blvd|drive|dr|lane|ln|highway|hwy|parkway|pkwy|place|pl|court|ct|circle|cir|way|the)$/;
const streetWords = (road?: string) => (road?.toLowerCase().replace(/[.']/g, "").match(/[a-z0-9]+/g) ?? []).filter((w) => !NOT_A_NAME.test(w));
const sameStreet = (a?: string, b?: string) => streetWords(a).some((w) => streetWords(b).includes(w));

/** "1700 W. Tharpe St, Ste 4" → 1700 and "W Tharpe St" */
function splitStreet(line: string): { number: string; road: string } | null {
  const plain = line.replace(/\./g, "").replace(/[\s,]+(?:(?:ste|suite|unit|bldg|building|apt|space|spc|rm)\b|#).*$/i, "").trim();
  const [, number, road] = plain.match(/^(\d+)[\d-]*[\s,]+(.*\p{L}.*)$/u) ?? [];
  return number ? { number, road: road.replace(/[\s,]+$/, "") } : null;
}

const MAIN = /^(supermarket|department_store|wholesale|convenience|grocery|variety_store|general|greengrocer|chemist)$/;
/** Same name and address, but across the parking lot. */
const SIDE = /^(fuel|alcohol|garden_centre|car_repair|tyres|charging_station|payment_terminal|atm|parking|optician)$/;
const rank = (l: Listing) => (MAIN.test(l.type ?? "") ? 0 : SIDE.test(l.type ?? "") ? 2 : 1);

/** The store among these, unless they could be different ones. */
function theOne(listings: Listing[]): Place | null {
  const best = Math.min(...listings.map(rank));
  const [first, ...rest] = listings.filter((l) => rank(l) === best).map(placeOf);
  return first && rest.every((p) => meters(first, p) <= ONE_STORE_M) ? first : null;
}

/**
 * Null when nobody lists it. Throws when someone couldn't be asked, which is
 * worth trying again.
 */
export async function findStorePlace(store: StoreToPlace, get: GetJson = getJson, pauseMs = PAUSE_MS): Promise<Place | null> {
  const street = splitStreet(store.street);
  const zipCode = zip5(store.zipCode);
  const town = store.city || zipCode;
  if (!street || !town) return null;
  const key = toChainKey(store.chain);

  let asked = 0;
  const search = async (query: Record<string, string | undefined>): Promise<Listing[]> => {
    if (asked++) await new Promise((resolve) => setTimeout(resolve, pauseMs));
    const params = new URLSearchParams({ countrycodes: "us", format: "jsonv2", addressdetails: "1", limit: "40" });
    for (const [name, value] of Object.entries(query)) if (value) params.set(name, value);
    const found = (await get(`https://nominatim.openstreetmap.org/search?${params}`)) as Listing[];
    return found.filter((l) => {
      const state = l.address?.["ISO3166-2-lvl4"];
      return !!l.name && sameChain(toChainKey(l.name), key) && (!store.state || !state || state === `US-${store.state.toUpperCase()}`);
    });
  };
  const atAddress = (l: Listing) =>
    l.address?.house_number?.match(/^\d+/)?.[0] === street.number &&
    (sameStreet(l.address.road, street.road) || (!!zipCode && zip5(l.address.postcode) === zipCode));
  const words = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(", ");

  const onStreet = await search({ q: words(store.chain, street.road, town, store.state) });
  const byName = theOne(onStreet.filter(atAddress));
  if (byName) return byName;

  // Finds "Trader Joe's" for a receipt that says TRADER JOES.
  const here = await search({ street: `${street.number} ${street.road}`, city: store.city, state: store.state, postalcode: zipCode });
  const byAddress = theOne(here.filter(atAddress));
  if (byAddress) return byAddress;

  // Finds it when the street is written differently.
  const inTown = await search({ q: words(store.chain, town, store.state) });
  const byTown = theOne(inTown.filter(atAddress));
  if (byTown) return byTown;

  // Listed without a number: it has to be the only one near that address.
  const unnumbered = [...onStreet, ...inTown].filter((l) => !l.address?.house_number);
  if (unnumbered.length === 0) return null;
  const address = new URLSearchParams({ street: `${street.number} ${street.road}`, benchmark: "Public_AR_Current", format: "json" });
  for (const [name, value] of Object.entries({ city: store.city, state: store.state, zip: zipCode })) if (value) address.set(name, value);
  const census = (await get(`https://geocoding.geo.census.gov/geocoder/locations/address?${address}`)) as {
    result?: { addressMatches?: { coordinates: { x: number; y: number } }[] };
  };
  const match = census.result?.addressMatches?.[0]?.coordinates;
  if (!match) return null;
  return theOne(unnumbered.filter((l) => meters(placeOf(l), { lat: match.y, lng: match.x }) <= NEAR_ADDRESS_M));
}
