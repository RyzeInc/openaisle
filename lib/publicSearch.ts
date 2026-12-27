/**
 * Name search across every section of Open Food Facts: food, pet food, beauty
 * and household products. Each section is a separate site with its own search.
 *
 * Runs in the shopper's browser, because the limit on searches is per person.
 */

const FIELDS =
  "code,product_name,product_name_en,brands,quantity,image_url,image_small_url,image_front_small_url,categories_tags,countries_tags";
const TIMEOUT_MS = 8000;

export const OTHER_LANGUAGES = "nl,fr,es,de";

/** The product database couldn't be reached. Not the same as finding nothing. */
export class ProductSearchError extends Error {}

export interface PublicProduct {
  code: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string | string[];
  quantity?: string;
  image_url?: string;
  image_small_url?: string;
  image_front_small_url?: string;
  categories_tags?: string[];
  countries_tags?: string[];
}

async function getJson(url: string): Promise<{ hits?: PublicProduct[]; products?: PublicProduct[] }> {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new ProductSearchError(`Product database answered ${response.status}`);
  return response.json();
}

/**
 * The food section. Every word has to appear in the product's name, so wording
 * matters. It doesn't look at the brand field, so enough come back to find the
 * brand among them. The older food search now turns away anyone not signed in.
 *
 * A product is only listed under the languages someone added it in, so one sold
 * here can be missing from English. Asking for every language at once lets the
 * others crowd out common words.
 */
export async function searchFood(query: string, languages: "en" | typeof OTHER_LANGUAGES = "en"): Promise<PublicProduct[]> {
  const url = `https://search.openfoodfacts.org/search?${new URLSearchParams({ q: query, page_size: "100", langs: languages, fields: FIELDS })}`;
  try {
    return (await getJson(url)).hits ?? [];
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 600));
    try {
      return (await getJson(url)).hits ?? [];
    } catch (err) {
      throw err instanceof ProductSearchError ? err : new ProductSearchError(String(err));
    }
  }
}

const OTHER_SECTIONS = ["openpetfoodfacts", "openbeautyfacts", "openproductsfacts"];

/**
 * Remembers answers, and stays under a limit per minute. Null when it can't ask
 * now or got no answer. Matching a receipt may only use part of the limit, so a
 * search someone types still goes through.
 */
function limited(perMinute: number, automaticPerMinute: number, ask: (query: string) => Promise<PublicProduct[] | null>) {
  let times: number[] = [];
  const answers = new Map<string, Promise<PublicProduct[] | null>>();
  return {
    search(query: string, automatic: boolean): Promise<PublicProduct[] | null> {
      const key = query.trim().toLowerCase();
      const before = answers.get(key);
      if (before) return before;
      const now = Date.now();
      times = times.filter((t) => now - t < 60_000);
      if (times.length >= (automatic ? automaticPerMinute : perMinute)) return Promise.resolve(null);
      times.push(now);
      const answer = ask(key);
      answers.set(key, answer);
      // Not an answer worth keeping.
      void answer.then((found) => found === null && answers.delete(key));
      return answer;
    },
    forget() {
      times = [];
      answers.clear();
    },
  };
}

async function askOtherSections(query: string): Promise<PublicProduct[] | null> {
  const params = new URLSearchParams({
    search_terms: query,
    search_simple: "1",
    action: "process",
    json: "1",
    page_size: "50",
    fields: FIELDS,
  });
  const found = await Promise.all(
    OTHER_SECTIONS.map((site) =>
      getJson(`https://world.${site}.org/cgi/search.pl?${params}`).then(
        (data) => data.products ?? [],
        () => null,
      ),
    ),
  );
  return found.every((f) => f === null) ? null : found.flatMap((f) => f ?? []);
}

/** They block anyone who searches more than 10 times a minute. */
const otherSections = limited(9, 5, askOtherSections);

/**
 * Pet food, beauty and household products. Null when none of them answered, or
 * when asking now would get this person blocked.
 */
export function searchOtherSections(query: string, automatic = false): Promise<PublicProduct[] | null> {
  return otherSections.search(query, automatic);
}

/** Through our own server, because UPCitemdb doesn't answer browsers. */
async function askShopListings(query: string): Promise<PublicProduct[] | null> {
  try {
    return (await getJson(`/api/products/listings?q=${encodeURIComponent(query)}`)).products ?? [];
  } catch {
    return null;
  }
}

/** They allow 2 every half minute and 40 a day, for everyone together. */
const shopListings = limited(4, 2, askShopListings);

/**
 * What shops sell, from UPCitemdb. It lists far more than Open Food Facts, but
 * it's strictly limited, so ask it last. Null when it didn't answer.
 */
export function searchShopListings(query: string, automatic = false): Promise<PublicProduct[] | null> {
  return shopListings.search(query, automatic);
}

/** For tests. */
export function forgetSearches() {
  otherSections.forget();
  shopListings.forget();
}
