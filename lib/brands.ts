/**
 * One name per brand.
 *
 * Every database and shopper writes a brand their own way: "365", "365
 * Everyday Value" and "365 Whole Foods Market" are the same shelf at Whole
 * Foods. Prices of one brand should read, search and filter as one. Lines that
 * really differ ("Simple Truth Organic") keep their own name.
 */

/** Matched against the whole name, in lower case, with only letters, digits and spaces. */
const SPELLINGS: [RegExp, string][] = [
  [/^(whole foods( market)? )?365( (by|from))?( (amazon|whole foods( market)?( ip( l ?p)?)?))?( (organics?|everyday value|organic everyday value))?( (by )?whole foods( market)?)?$/, "365 by Whole Foods Market"],
  [/^whole foods( market)?( ip( l ?p)?| inc)?$/, "Whole Foods Market"],
  [/^(walmart )?great value( walmart)?$/, "Great Value"],
  [/^(costco )?kirkland( signature)?( costco)?$/, "Kirkland Signature"],
  [/^(target )?good (and )?gather( target)?$/, "Good & Gather"],
  [/^trader joe ?s?( s)?$/, "Trader Joe's"],
  [/^publix( super ?markets?)?( inc)?$/, "Publix"],
  [/^(sam s club |sams club )?member s? ?mark$/, "Member's Mark"],
  [/^alani( nu)?$/, "Alani Nu"],
];

export function canonicalBrand(brand: string | null | undefined): string | undefined {
  const written = brand?.replace(/\s+/g, " ").trim();
  if (!written) return undefined;
  const plain = written.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
  return SPELLINGS.find(([spelling]) => spelling.test(plain))?.[1] ?? written;
}
