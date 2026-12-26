/**
 * Name search across every section of Open Food Facts: food, pet food, beauty
 * and household products. Each section is a separate site with its own search.
 *
 * Runs in the shopper's browser, because the limit on searches is per person.
 */

const FIELDS =
  "code,product_name,product_name_en,brands,quantity,image_url,image_small_url,image_front_small_url,categories_tags,countries_tags";
const TIMEOUT_MS = 8000;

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
 */
export async function searchFood(query: string): Promise<PublicProduct[]> {
  const url = `https://search.openfoodfacts.org/search?${new URLSearchParams({ q: query, page_size: "100", langs: "en", fields: FIELDS })}`;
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

/** They block anyone who searches more than 10 times a minute. */
const PER_MINUTE = 9;
/** What matching a receipt may use, so a search someone types still goes through. */
const PER_MINUTE_AUTOMATIC = 5;

let searchTimes: number[] = [];
const answers = new Map<string, Promise<PublicProduct[] | null>>();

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

/**
 * Pet food, beauty and household products. Null when none of them answered, or
 * when asking now would get this person blocked.
 */
export function searchOtherSections(query: string, automatic = false): Promise<PublicProduct[] | null> {
  const key = query.trim().toLowerCase();
  const before = answers.get(key);
  if (before) return before;

  const now = Date.now();
  searchTimes = searchTimes.filter((t) => now - t < 60_000);
  if (searchTimes.length >= (automatic ? PER_MINUTE_AUTOMATIC : PER_MINUTE)) return Promise.resolve(null);
  searchTimes.push(now);

  const answer = askOtherSections(key);
  answers.set(key, answer);
  // Not an answer worth keeping.
  void answer.then((found) => found === null && answers.delete(key));
  return answer;
}

/** For tests. */
export function forgetSearches() {
  searchTimes = [];
  answers.clear();
}
