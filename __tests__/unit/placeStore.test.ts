import { findStorePlace, type Listing } from "@/lib/placeStore";

const listing = (name: string, number: string | undefined, road: string, at: [number, number], more: { type?: string; zip?: string; state?: string } = {}): Listing => ({
  name,
  type: more.type ?? "supermarket",
  lat: String(at[0]),
  lon: String(at[1]),
  address: { house_number: number, road, postcode: more.zip ?? "32303", "ISO3166-2-lvl4": `US-${more.state ?? "FL"}` },
});

/** Answers the searches in the order they're made. */
function answers(...searches: Listing[][]) {
  const urls: URL[] = [];
  const get = async (url: string) => {
    urls.push(new URL(url));
    if (url.includes("census.gov")) return { result: { addressMatches: [{ coordinates: { x: -84.28, y: 30.46 } }] } };
    return searches.shift() ?? [];
  };
  return { urls, get };
}

const publix = { chain: "Publix", street: "1700 W THARPE ST", city: "Tallahassee", state: "FL", zipCode: "32303" };
const find = (store: Parameters<typeof findStorePlace>[0], get: (url: string) => Promise<unknown>) => findStorePlace(store, get, 0);

describe("finding where a store is", () => {
  it("takes the store of that name at that address, not its other stores", async () => {
    const { urls, get } = answers([
      listing("Publix", "800", "Ocala Road", [30.44, -84.31]),
      listing("Publix", "1700", "West Tharpe Street", [30.4628, -84.2845]),
    ]);
    expect(await find(publix, get)).toEqual({ lat: 30.4628, lng: -84.2845 });
    expect(urls).toHaveLength(1);
  });

  it("prefers the store over its gas station or liquor store", async () => {
    const { get } = answers([
      listing("Publix Liquors", "1700", "West Tharpe Street", [30.4638, -84.2845], { type: "alcohol" }),
      listing("Publix", "1700", "West Tharpe Street", [30.4628, -84.2845]),
    ]);
    expect(await find(publix, get)).toEqual({ lat: 30.4628, lng: -84.2845 });
  });

  it("leaves the suite and the dots out of the search", async () => {
    const { urls, get } = answers();
    await find({ ...publix, street: "2111 CAPITAL CIR N.E., STE 4" }, get);
    expect(urls[0].searchParams.get("q")).toBe("Publix, CAPITAL CIR NE, Tallahassee, FL");
    expect(urls[1].searchParams.get("street")).toBe("2111 CAPITAL CIR NE");
  });

  it("finds a store the receipt spells differently, by its address", async () => {
    const { get } = answers([], [
      listing("Starbucks", "3425", "Thomasville Road", [30.504, -84.25]),
      listing("Trader Joe's", "3425", "Thomasville Road", [30.5031, -84.2501]),
    ]);
    expect(await find({ ...publix, chain: "TRADER JOES", street: "3425 THOMASVILLE RD" }, get)).toEqual({ lat: 30.5031, lng: -84.2501 });
  });

  it.each([
    ["another business at that address", listing("Starbucks", "1700", "West Tharpe Street", [30.46, -84.28])],
    ["another address", listing("Publix", "1701", "West Tharpe Street", [30.46, -84.28])],
    ["the same number on another street", listing("Publix", "1700", "Ocala Road", [30.46, -84.28], { zip: "32304" })],
    ["another state", listing("Publix", "1700", "West Tharpe Street", [30.46, -84.28], { state: "GA" })],
  ])("won't settle for %s", async (_, wrong) => {
    const { get } = answers([wrong], [wrong], [wrong]);
    expect(await find(publix, get)).toBeNull();
  });

  it("won't pick between two places that both fit", async () => {
    const both = [listing("Publix", "1700", "West Tharpe Street", [30.46, -84.28]), listing("Publix", "1700", "East Tharpe Street", [30.46, -84.25])];
    const { get } = answers(both, both, both);
    expect(await find(publix, get)).toBeNull();
  });

  it("takes one without a number only when it's the one near that address", async () => {
    const near = listing("Publix", undefined, "Shopping Way", [30.4615, -84.2815]);
    const far = listing("Publix", undefined, "Ocala Road", [30.44, -84.31]);
    expect(await find(publix, answers([], [], [far, near]).get)).toEqual({ lat: 30.4615, lng: -84.2815 });
    expect(await find(publix, answers([], [], [far]).get)).toBeNull();
  });

  it("doesn't ask anyone without a street number or a town", async () => {
    const { urls, get } = answers();
    expect(await find({ ...publix, street: "Tharpe St" }, get)).toBeNull();
    expect(await find({ ...publix, city: undefined, zipCode: undefined }, get)).toBeNull();
    expect(urls).toHaveLength(0);
  });

  it("says so when a search fails, so it's tried again", async () => {
    await expect(find(publix, async () => Promise.reject(new Error("503")))).rejects.toThrow("503");
  });
});
