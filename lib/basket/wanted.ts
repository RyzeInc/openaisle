/**
 * What someone means by "eggs". A basket line can be a plain word instead of
 * one product, and this decides which products count as it, and how much of it
 * is being compared: a dozen eggs, a gallon of milk.
 */

import { parsePackageSize } from "../scanner/packageSize";
import { convertUnit, unitLabel } from "../units";
import { NOT_FRESH, NOT_PLAIN, STAPLES, type Amount, type Staple } from "./staples";

export type { Amount } from "./staples";

/** One tap each, for a list that's still short. */
export const SUGGESTIONS = [
  "Eggs", "Milk", "Bread", "Chicken breast", "Ground beef", "Cheese", "Bananas", "Potatoes", "Onions", "Rice", "Pasta",
  "Olive oil", "Butter", "Apples", "Yogurt", "Coffee", "Tomatoes", "Cereal",
];

const plain = (text: string) => text.toLowerCase().replace(/['’]/g, "").replace(/\s+/g, " ").trim();
const singular = (word: string) => (word.length > 3 ? word.replace(/ies$/, "y").replace(/oes$/, "o").replace(/s$/, "") : word);
const words = (text: string) => plain(text).split(/[^\p{L}\p{N}%]+/u).filter(Boolean).map(singular);

/** Said with an item without narrowing it down. */
const FILLER = new Set(
  "a an the of any some fresh plain regular pack package bag box loaf bunch bottle can jar carton head skinless boneless ct count lb oz".split(" ").map(singular),
);

/** The words a staple may use, taken out before looking for ones it may not. */
const OWN = new Map(
  STAPLES.map((s) => {
    // Only the words themselves. "Frozen … vegetables" mustn't hide the samosas in between.
    const own = s.own?.source ?? s.is.source.replaceAll(".*", "|");
    return [s, new RegExp(s.fine ? `${own}|${s.fine.source}` : own, "g")];
  }),
);

/** @param asked Someone's own words: "frozen broccoli" is still about broccoli. */
function fitsStaple(staple: Staple, name: string, asked = false): boolean {
  const text = plain(name);
  if (!staple.is.test(text) || staple.not?.test(text)) return false;
  if (staple.any) return true;
  // "Potato chips" is allowed its own "chips", but not somebody else's.
  const rest = text.replace(OWN.get(staple)!, " ");
  return rest.search(NOT_PLAIN) === -1 && (asked || !staple.fresh || !NOT_FRESH.test(rest));
}

/** The one item a product is: chocolate chips aren't also chocolate. */
const stapleOf = (name: string, asked = false) => STAPLES.find((s) => fitsStaple(s, name, asked));

/** Checks the item first, since almost nothing gets past that. */
function isStaple(staple: Staple, name: string, asked: boolean): boolean {
  if (!fitsStaple(staple, name, asked)) return false;
  const first = stapleOf(name, asked)!;
  return first === staple || !!staple.also?.includes(first.name);
}

/** Said of things kept in the pet and beauty sections, when it's nothing we know. */
const PET = /\b(?:dogs?|cats?|pupp(?:y|ies)|kittens?|pets?|birds?|hamsters?|litter)\b/;
const CARE = /\b(?:soap|wash|lotion|sunscreen|mouthwash|floss|razors?|shav(?:e|ing)|makeup|mascara|lip(?:stick| balm)|moisturizer|cleanser|perfume|cologne|hair|nails?|skin|face|facial|body|tampons?|pads|cotton|wipes|brush|toothbrush(?:es)?|cream)\b/;

/** Pet food named "Salmon" isn't salmon, and "dog food" is nowhere else. */
function inSection(staple: Staple | undefined, words: string, productType?: string): boolean {
  if (productType !== "petfood" && productType !== "beauty") return true;
  if (staple) return staple.section === productType || (!!staple.any && productType === "beauty");
  return (productType === "petfood" ? PET : CARE).test(words);
}

/** "Whole Milk Gallon" says how much it is without a number. */
function sizeInWords(text: string): Amount | null {
  if (/\bhalf[- ]?(?:a )?gal(?:lon)?\b/i.test(text)) return { size: 0.5, unit: "gal" };
  if (/\bgal(?:lon)?\b/i.test(text)) return { size: 1, unit: "gal" };
  if (/\bdozen\b/i.test(text)) return { size: 12, unit: "ct" };
  return null;
}

/** The size in a product's name or size text. Two sizes on one tag meet in the middle. */
export function readAmount(text: string | null | undefined, unit?: string): Amount | null {
  if (!text) return null;
  // "12ct 12oz" of a drink is twelve cans. Of anything else it's what they weigh together.
  const cans = unit && convertUnit(1, unit, "fl_oz") !== null && unit !== "oz" && text.match(/\b(\d{1,2})\s*(?:ct|count)\b[\s,x]*(?=\d)/i);
  const size = parsePackageSize(cans ? text.replace(cans[0], `${cans[1]} pack `) : text, { unit });
  if (size) return { size: (size.min + (size.max ?? size.min)) / 2, unit: size.unit };
  return sizeInWords(text);
}

export interface Wanted {
  /** How much of it is compared. Absent when we don't know what's usual. */
  amount?: Amount;
  amountLabel?: string;
  /** What to look products up by. */
  find: string;
  fits(product: { name?: string; brand?: string; productType?: string }): boolean;
}

/** Reads a basket line: "eggs", "whole milk", "5 lb potatoes", "dragon fruit". */
export function readWanted(text: string): Wanted {
  const said = readAmount(text);
  const bare = plain(text)
    .replace(said ? /\bhalf[- ]?(?:a )?gal(?:lon)?\b|\bgal(?:lon)?\b|\bdozen\b|(?:\d+(?:\.\d+)?|\.\d+)[\s-]*(?:fl\.? ?oz|oz|ounces?|lbs?|pounds?|ct|count|gal|qts?|quarts?|pts?|pints?|ml|l|liters?|kg|g|rolls?|pk|pack)\b/g : /$^/, " ")
    .trim();
  const staple = stapleOf(bare, true);
  const notFresh = !!staple?.fresh && NOT_FRESH.test(bare);
  const own = new Set(staple ? words(`${staple.name} ${staple.same ?? ""}`) : []);
  const asked = words(bare).filter((w) => !own.has(w) && !FILLER.has(w));

  return {
    amount: said ?? staple?.amount,
    amountLabel: said ? `${said.size} ${unitLabel(said.unit)}` : staple?.label,
    find: [...asked, staple?.find ?? staple?.name ?? ""].join(" ").trim(),
    fits({ name, brand, productType }) {
      if (!name || !inSection(staple, bare, productType)) return false;
      if (!staple && asked.length === 0) return false;
      if (staple && !isStaple(staple, name, notFresh)) return false;
      const inside = words(`${name} ${brand ?? ""}`);
      if (!asked.every((w) => inside.includes(w))) return false;
      // A word we don't know: "pickles" shouldn't become pickle chips.
      return !!staple || (plain(name).match(NOT_PLAIN) ?? []).every((w) => asked.includes(singular(w)));
    },
  };
}

/** The plain word for a product, so one brand can become any brand. */
export function stapleFor(productName: string): string | null {
  return stapleOf(productName)?.name ?? null;
}

/** Names two lines would share: "Egg" and "eggs" are one line. */
export const wantedKey = (text: string) => words(text).join(" ");

export interface ListEntry {
  name: string;
  quantity: number;
}

export const MAX_LIST = 60;

/**
 * Reads a typed or pasted list. Each line, comma or semicolon starts an item.
 * "1. Eggs" is a numbered list, "2 milk" and "milk x2" are two of them, and
 * "2% milk" or "5 lb potatoes" is neither.
 */
export function readList(text: string): ListEntry[] {
  const entries = new Map<string, ListEntry>();
  for (const part of text.split(/[\n,;]+/)) {
    let name = part
      .replace(/^[\s\-–—•*·▪◦☐☑✓✔]+/u, "")
      .replace(/^\[[ x]?\]\s*/i, "")
      .replace(/^\d{1,3}[.)]\s+/, "")
      .replace(/\s+/g, " ")
      .trim();
    let quantity = 1;
    const before = name.match(/^(\d{1,2})\s*(?:x\s+|×\s*|\s)(?=\p{L})/iu);
    const after = name.match(/\s*(?:\bx|×)\s*(\d{1,2})$|\s*\((\d{1,2})\)$/i);
    if (after) {
      quantity = Number(after[1] ?? after[2]);
      name = name.slice(0, after.index).trim();
    } else if (before && !readAmount(name.split(" ").slice(0, 2).join(" "))) {
      name = name.slice(before[0].length).trim();
      // "18 eggs" is one carton, not 18 of them.
      if (Number(before[1]) >= 6 && readWanted(name).amount?.unit === "ct") name = `${before[1]} ct ${name}`;
      else quantity = Number(before[1]);
    }
    name = name.slice(0, 60).trim();
    const key = wantedKey(name);
    if (!key || quantity < 1) continue;
    const seen = entries.get(key);
    if (seen) seen.quantity = Math.min(99, seen.quantity + quantity);
    else entries.set(key, { name: name[0].toUpperCase() + name.slice(1), quantity });
  }
  return [...entries.values()].slice(0, MAX_LIST);
}
