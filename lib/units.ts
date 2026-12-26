/**
 * Every unit a price or package size can be in. Groceries aren't all sold by
 * the ounce: paper towels are per square foot, detergent per load, milk per
 * quart. Reading, maths and display all use this one list.
 */

type Kind = "weight" | "volume" | "count" | "area" | "length" | "sheet" | "roll" | "load" | "serving";

interface Unit {
  label: string;
  kind: Kind;
  /** How many of the kind's smallest common unit this is, for converting. */
  size: number;
  /** What tags and packages call it, as a regular expression. */
  names: string;
}

export const UNITS = {
  each: { label: "each", kind: "count", size: 1, names: "each|ea" },
  // Longer names first: "fl oz" before "oz", "100 ct" before "ct".
  fl_oz: { label: "fl oz", kind: "volume", size: 1, names: String.raw`fl(?:uid)?\.?[\s_-]*(?:oz|ounces?)` },
  "100sq_ft": { label: "100 sq ft", kind: "area", size: 100, names: String.raw`100[\s_-]*(?:sq(?:uare)?\.?[\s_-]*(?:ft|feet|foot))` },
  sq_ft: { label: "sq ft", kind: "area", size: 1, names: String.raw`sq(?:uare)?\.?[\s_-]*(?:ft|feet|foot)|sf` },
  "100ct": { label: "100 ct", kind: "count", size: 100, names: String.raw`(?:100|hundred)[\s_-]*(?:ct|count)` },
  "100sheet": { label: "100 sheets", kind: "sheet", size: 100, names: String.raw`100[\s_-]*(?:sheets?|sht)` },
  "100g": { label: "100 g", kind: "weight", size: 3.5274, names: String.raw`100[\s_-]*(?:grams?|g)` },
  "100ml": { label: "100 ml", kind: "volume", size: 3.3814, names: String.raw`100[\s_-]*ml` },
  oz: { label: "oz", kind: "weight", size: 1, names: "oz|ounces?" },
  lb: { label: "lb", kind: "weight", size: 16, names: "lbs?|pounds?" },
  kg: { label: "kg", kind: "weight", size: 35.274, names: "kg|kilograms?|kilos?" },
  gal: { label: "gal", kind: "volume", size: 128, names: "gal(?:lons?)?" },
  qt: { label: "qt", kind: "volume", size: 32, names: "qts?|quarts?" },
  pt: { label: "pt", kind: "volume", size: 16, names: "pts?|pints?" },
  ml: { label: "ml", kind: "volume", size: 0.033814, names: "ml|milliliters?|millilitres?" },
  l: { label: "L", kind: "volume", size: 33.814, names: "lit(?:er|re)s?|ltr?|l" },
  dozen: { label: "dozen", kind: "count", size: 12, names: "dozen|doz|dz" },
  sheet: { label: "sheet", kind: "sheet", size: 1, names: "sheets?|sht" },
  roll: { label: "roll", kind: "roll", size: 1, names: "rolls?" },
  load: { label: "load", kind: "load", size: 1, names: "loads?" },
  serving: { label: "serving", kind: "serving", size: 1, names: "servings?" },
  ct: { label: "ct", kind: "count", size: 1, names: "ct|count|cnt|tablets?|capsules?|caplets?|softgels?|gummies|pods?|wipes?|diapers?" },
  ft: { label: "ft", kind: "length", size: 1, names: "ft|feet|foot" },
  g: { label: "g", kind: "weight", size: 0.035274, names: "g|grams?" },
} satisfies Record<string, Unit>;

export type UnitId = keyof typeof UNITS;
export const UNIT_IDS = Object.keys(UNITS) as UnitId[];

const isUnit = (unit: string): unit is UnitId => Object.prototype.hasOwnProperty.call(UNITS, unit);

const PATTERNS = UNIT_IDS.map((id) => [new RegExp(`^(?:${UNITS[id].names})$`, "i"), id] as const);

/** For finding a unit after a number. "100 ct" there means a hundred of them. */
export const SIZE_UNIT_PATTERN = UNIT_IDS.filter((id) => !id.startsWith("100") && id !== "each")
  .map((id) => UNITS[id].names)
  .join("|");

/** "PER SQ. FT." → "sq_ft". Undefined when it's no unit we know. */
export function readUnit(text: string | null | undefined): UnitId | undefined {
  const name = text?.trim().replace(/^(?:per|\/)\s*/i, "").replace(/\.$/, "");
  if (!name) return undefined;
  if (isUnit(name.toLowerCase())) return name.toLowerCase() as UnitId;
  return PATTERNS.find(([pattern]) => pattern.test(name))?.[1];
}

/** "sq_ft" → "sq ft". A unit we don't know shows as it was printed. */
export function unitLabel(unit: string): string {
  return isUnit(unit) ? UNITS[unit].label : unit.replace(/_/g, " ");
}

/**
 * 1 gallon is 4 quarts. Null when one can't become the other: sheets never
 * become ounces. Tags write "oz" for liquids too, so ounces can be fluid ones.
 */
export function convertUnit(amount: number, from: string, to: string): number | null {
  if (from === to) return amount;
  if (!isUnit(from) || !isUnit(to)) return null;
  const [a, b] = [UNITS[from], UNITS[to]];
  const liquidOunces = (from === "oz" && b.kind === "volume") || (to === "oz" && a.kind === "volume");
  return a.kind === b.kind || liquidOunces ? (amount * a.size) / b.size : null;
}
