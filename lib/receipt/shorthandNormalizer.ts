// lib/receipt/shorthandNormalizer.ts
//
// Receipt shorthand normalization — OUR OWN expertise, no API, no model.
//
// Receipt printers have ~32 characters per line, so every chain compresses
// product names into cryptic shorthand: "GV SHRD MZZRLLA 8Z", "ORG BNLS SKNLS
// CHKN BRST". Matching that to a real product is the single hardest step in
// receipt scanning.
//
// This module turns raw receipt text into a stable, canonical key so that:
//   1. The same product always produces the same key (enables the learning
//      memory table — see convex/shorthandMemory.ts).
//   2. The key is human-readable enough to feed a product search.
//
// It is deterministic, runs in <1ms, and costs nothing. Every mapping the
// system learns is stored against the key this produces.

/**
 * Grocery abbreviation dictionary.
 *
 * Sourced from the abbreviation styles used across major US chains
 * (Walmart/Great Value, Kroger, Publix, Target/Good & Gather, Costco, Aldi,
 * Safeway, HEB). Extend freely — every entry here permanently improves
 * matching for every user, with no training run required.
 */
const ABBREVIATIONS: Record<string, string> = {
  // ---- Organic / dietary / preparation ----
  ORG: "organic", ORGNC: "organic", OG: "organic",
  NAT: "natural", NATRL: "natural",
  GF: "gluten free", GLTN: "gluten",
  FF: "fat free", LF: "low fat", RF: "reduced fat",
  WHL: "whole", WH: "whole", WHT: "wheat",
  RED: "reduced", RDCD: "reduced", LT: "light", LGT: "light",
  UNSWT: "unsweetened", UNSWTND: "unsweetened", SWT: "sweet", SWTND: "sweetened",
  NSA: "no salt added", LS: "low sodium", SDM: "sodium",
  FRZ: "frozen", FRZN: "frozen", FRSH: "fresh", FRS: "fresh",
  RTS: "roasted", RSTD: "roasted", GRLD: "grilled", SMKD: "smoked", SMK: "smoked",
  DRD: "dried", CND: "canned", RAW: "raw",

  // ---- Cuts / forms ----
  BNLS: "boneless", BNLSS: "boneless", BONELESS: "boneless",
  SKNLS: "skinless", SKNLSS: "skinless",
  BRST: "breast", BRSTS: "breasts", THGH: "thigh", THGHS: "thighs",
  GRND: "ground", GRD: "ground", GR: "ground",
  SHRD: "shredded", SHRDD: "shredded", SLCD: "sliced", SLC: "sliced",
  CHNK: "chunk", CHNKS: "chunks", CRMBL: "crumbled",
  DCD: "diced", CHPD: "chopped", MNCD: "minced",
  FLLT: "fillet", FILET: "fillet", TNDR: "tender", TNDRS: "tenders",
  STK: "steak", RST: "roast", CHP: "chop", CHPS: "chops",
  HLVS: "halves", QTRS: "quarters", WNGS: "wings", DRMSTK: "drumstick",

  // ---- Proteins ----
  CHKN: "chicken", CHK: "chicken", CKN: "chicken",
  BF: "beef", PRK: "pork", TRKY: "turkey", TRK: "turkey",
  SLMN: "salmon", SHRMP: "shrimp", SHRM: "shrimp", TLPA: "tilapia",
  SAUS: "sausage", SSG: "sausage", BCN: "bacon", HM: "ham",
  EGG: "egg", EGGS: "eggs",

  // ---- Dairy ----
  MLK: "milk", MK: "milk", CHZ: "cheese", CHS: "cheese", CHEDR: "cheddar",
  MZZRLLA: "mozzarella", MOZZ: "mozzarella", MZRL: "mozzarella",
  PARM: "parmesan", PRMSN: "parmesan", AMER: "american",
  YGT: "yogurt", YOG: "yogurt", YGRT: "yogurt", GRK: "greek",
  BTR: "butter", BTTR: "butter", CRM: "cream", CRMCHS: "cream cheese",
  SC: "sour cream", SRCRM: "sour cream", HLFHLF: "half and half",
  CTG: "cottage", CTGCHS: "cottage cheese",

  // ---- Produce ----
  BNNA: "banana", BNN: "banana", APL: "apple", APLS: "apples",
  TOM: "tomato", TMTO: "tomato", TOMS: "tomatoes",
  PEPR: "pepper", PPR: "pepper", GRN: "green", GREN: "green", RD: "red", YLW: "yellow", YEL: "yellow",
  ONN: "onion", ONIN: "onion", GRLC: "garlic",
  POT: "potato", POTS: "potatoes", PTO: "potato",
  LETT: "lettuce", LTTC: "lettuce", ROM: "romaine", SPNCH: "spinach",
  BROC: "broccoli", BRCLI: "broccoli", CARR: "carrot", CRRT: "carrot",
  CUCUMB: "cucumber", CCMBR: "cucumber", AVO: "avocado", AVCDO: "avocado",
  STRW: "strawberry", STRWB: "strawberry", BLUB: "blueberry", BLBRY: "blueberry",
  GRP: "grape", GRPS: "grapes", LMN: "lemon", LM: "lime",
  MSHRM: "mushroom", MSHRMS: "mushrooms", CELRY: "celery", CLRY: "celery",

  // ---- Pantry / bakery ----
  BRD: "bread", BR: "bread", BGL: "bagel", BGLS: "bagels",
  TORT: "tortilla", TRTLA: "tortilla", BN: "bun", BNS: "buns",
  CRL: "cereal", CRLS: "cereal", OATML: "oatmeal",
  PSTA: "pasta", SPGHT: "spaghetti", MAC: "macaroni", NDL: "noodle", NDLS: "noodles",
  SC_SAUCE: "sauce", SAUC: "sauce", SCE: "sauce", MARIN: "marinara",
  KTCHP: "ketchup", MSTRD: "mustard", MAYO: "mayonnaise", MYO: "mayonnaise",
  DRSSNG: "dressing", DRSG: "dressing", DRESS: "dressing",
  PNT: "peanut", PB: "peanut butter", JLY: "jelly", JM: "jam",
  FLR: "flour", SGR: "sugar", SLT: "salt", PPPR: "pepper",
  OL: "oil", OLV: "olive", VEG: "vegetable", VEGT: "vegetable", VGTBL: "vegetable",
  RC: "rice", BNS_BEANS: "beans", BLK: "black", BEAN: "bean",
  SP: "soup", SOUP: "soup", BRTH: "broth", STK_STOCK: "stock",
  CRKR: "cracker", CRKRS: "crackers", CHIP: "chip", CHPS_CHIPS: "chips",
  CKY: "cookie", CKYS: "cookies", CNDY: "candy", CHOC: "chocolate", CHCLT: "chocolate",

  // ---- Beverages ----
  WTR: "water", SPRK: "sparkling", SODA: "soda",
  JC: "juice", JUC: "juice", ORNG: "orange", ORNJ: "orange",
  CFF: "coffee", COFF: "coffee", CFE: "coffee", ESPR: "espresso",
  TEA: "tea", GRNTEA: "green tea", LMND: "lemonade",
  BR_BEER: "beer", WN: "wine",

  // ---- Household / personal ----
  PPR_TWL: "paper towel", TWL: "towel", TP: "toilet paper", TSSU: "tissue",
  DTRGNT: "detergent", DETRG: "detergent", LNDRY: "laundry",
  DSH: "dish", DISHWSH: "dishwasher", CLNR: "cleaner", CLN: "clean",
  SHMP: "shampoo", SHMPO: "shampoo", CNDTNR: "conditioner",
  TTHPST: "toothpaste", DEOD: "deodorant", SOAP: "soap",
  DPR: "diaper", DPRS: "diapers", WIPE: "wipes", WPS: "wipes",

  // ---- Store brands (normalize to the brand name) ----
  GV: "great value", MM: "market pantry", SB: "store brand",
  KRO: "kroger", PUB: "publix", HEB: "heb", TJ: "trader joes",
  KS: "kirkland signature", KRKLND: "kirkland",
  GG: "good and gather", SIMPTRU: "simply truth",

  // ---- Sizes / misc modifiers ----
  LRG: "large", LG: "large", SM: "small", SML: "small", MD: "medium", MED: "medium",
  XL: "extra large", JMB: "jumbo", MINI: "mini",
  PK: "pack", PKG: "package", CT: "count", BX: "box", BG: "bag",
  BTL: "bottle", BTTL: "bottle", CN: "can", JR: "jar", TB: "tub",
  ASST: "assorted", VAR: "variety", ORIG: "original", CLSSC: "classic",
  DBL: "double", TRPL: "triple", THN: "thin", THCK: "thick",
};

/**
 * Tokens that carry no product identity — dropped after expansion.
 * These appear constantly on receipts but never help identify a product.
 */
const NOISE_TOKENS = new Set([
  "the", "a", "an", "of", "and", "with", "w", "in", "for",
  "ea", "each", "lb", "lbs", "oz", "fl", "ml", "l", "g", "kg", "ct", "pk",
  "item", "items", "sku", "upc", "plu", "qty", "reg", "sale", "price",
  "tax", "taxable", "nontaxable", "food", "nonfood",
  "f", "t", "n", "b", "x",
]);

/**
 * Tax / department flags printed at the end of a line: "3.99 F", "2.49 TF".
 *
 * Restricted to a KNOWN flag set rather than "any short uppercase run" —
 * a naive /[A-Z]{1,3}$/ silently eats real product words like "MLK" and
 * "WHL", which then breaks the memory key for that product.
 */
const TRAILING_FLAG = /\s+(?:F|T|N|B|X|O|TF|FT|NF|NT|FN)$/;

/** Money anywhere in the line, with any tax letters stuck to it: $3.99, -1.00, 11.00T */
const MONEY = /-?\$?\d+\.\d{2}(?=(?:TF|FT|NF|NT|FN|[FTNBXO])?\b)(?:TF|FT|NF|NT|FN|[FTNBXO])?/g;

/** Leading item/PLU/UPC codes: "007225003712 ", "0001234 " */
const LEADING_CODE = /^\s*\d{4,14}\s+/;

/** Quantity prefixes: "2 @ ", "3 X ", "2/" */
const QTY_PREFIX = /^\s*\d+\s*(?:@|x|\/)\s*/i;

/** Weight lines: "1.23 lb @ 2.99/lb" */
const WEIGHT_CLAUSE = /\d+(?:\.\d+)?\s*(?:lb|lbs|oz|kg|g)\b\s*@?\s*/gi;

/** Size suffixes we strip from the identity key: "8Z", "16OZ", "2L", "12PK" */
const SIZE_TOKEN = /^\d+(?:\.\d+)?(?:z|oz|ozs|lb|lbs|g|kg|ml|l|ct|pk|pc)$/i;

/** A size, but not a weight at the scale ("1.23 lb @ 2.99/lb"). */
const PRINTED_SIZE = /(\d*\.?\d+)\s*(fl\s?oz|ozs?|z|lbs?|g|kg|ml|l|ct|pk|pc)\b(?!\s*@|\/)/gi;

/** "7+", "2%", "93/7" and "7": the only thing telling some products apart. */
const DETAIL = /^(?:\d{1,3}(?:\.\d+)?[%+]|\d{1,3}\/\d{1,2}|\d{1,3})$/;

export interface NormalizedShorthand {
  /**
   * What a confirmed match is remembered under. Unlike `normalized` it keeps
   * the size and the details, so a small bag isn't taken for the big one, nor
   * 2% milk for 1%.
   */
  key: string;
  /** Canonical, expanded, order-preserving key. The primary join key. */
  normalized: string;
  /** Sorted unique tokens — order-insensitive key for fuzzy fallback. */
  tokenKey: string;
  /** Individual expanded tokens. */
  tokens: string[];
  /** Size extracted from the line, if any (e.g. "8 oz"). */
  sizeText: string | null;
  /** A natural-language query suitable for a product search. */
  searchQuery: string;
  /** True when nothing identifiable remained (pure noise line). */
  isEmpty: boolean;
}

/**
 * Expand a single receipt token using the abbreviation dictionary.
 * Falls back to the lowercase token when unknown.
 */
export function expandToken(token: string): string {
  const upper = token.toUpperCase();
  const direct = ABBREVIATIONS[upper];
  if (direct) return direct;

  // Handle possessive/plural forms of known abbreviations: "CHKNS" -> chicken
  if (upper.endsWith("S") && ABBREVIATIONS[upper.slice(0, -1)]) {
    return ABBREVIATIONS[upper.slice(0, -1)];
  }

  return token.toLowerCase();
}

/**
 * Extract a printed size from a receipt line, e.g. "8Z" -> "8 oz".
 * Returns null when no size is present.
 */
export function extractSize(raw: string): string | null {
  // Common compact forms: 8Z, 16OZ, 2L, 12PK, 1.5LB
  const m = raw.match(/\b(\d+(?:\.\d+)?)\s*(z|oz|lb|lbs|g|kg|ml|l|ct|pk)\b/i);
  if (!m) return null;
  const value = m[1];
  let unit = m[2].toLowerCase();
  if (unit === "z") unit = "oz";
  if (unit === "lbs") unit = "lb";
  return `${value} ${unit}`;
}

/** Every size on the line, in one spelling: "2.1 OZ" and "2.10oz" are "2.1oz". */
function sizesIn(raw: string): string[] {
  return [...raw.matchAll(PRINTED_SIZE)].map(([, amount, unit]) => {
    const name = unit.toLowerCase().replace(/\s/g, "").replace(/^(?:z|ozs|floz)$/, "oz").replace(/^lbs$/, "lb");
    return `${Number(amount)}${name}`;
  });
}

/** The line's words and details, spelled out, without prices, sizes and codes. */
function memoryWords(raw: string): string {
  const words = raw
    .replace(PRINTED_SIZE, " ")
    .replace(MONEY, " ")
    .replace(WEIGHT_CLAUSE, " ")
    .replace(QTY_PREFIX, " ")
    // Counts and codes at the start: "1 ELF…", "007225003712 BANANAS".
    .replace(/^\s*(?:\d{1,2}|\d{4,14})\s+(?=\S)/, " ")
    .replace(TRAILING_FLAG, " ")
    .split(/[^A-Za-z0-9%+/]+/)
    .flatMap((token) => (DETAIL.test(token) ? [token] : token.split(/[%+/]+/)))
    .filter((token) => token && (DETAIL.test(token) || !/^\d+$/.test(token)))
    .flatMap((token) => (/\d/.test(token) ? [token.toLowerCase()] : expandToken(token).split(" ")))
    .filter((word) => !NOISE_TOKENS.has(word));
  return [...new Set(words)].join(" ");
}

/**
 * Normalize a raw receipt line. `normalized` is for reading and searching;
 * confirmed matches are remembered under `key`.
 */
export function normalizeShorthand(raw: string): NormalizedShorthand {
  if (!raw || typeof raw !== "string") {
    return { key: "", normalized: "", tokenKey: "", tokens: [], sizeText: null, searchQuery: "", isEmpty: true };
  }

  const sizeText = extractSize(raw);

  const working = raw
    .replace(MONEY, " ")
    .replace(WEIGHT_CLAUSE, " ")
    .replace(LEADING_CODE, " ")
    .replace(QTY_PREFIX, " ")
    .replace(TRAILING_FLAG, " ");

  // Split on anything that isn't a letter or digit. Receipts use '.', '/',
  // '-', and '*' as separators inconsistently.
  const rawTokens = working
    .split(/[^A-Za-z0-9]+/)
    .filter((t) => t.length > 0);

  const expanded: string[] = [];
  for (const token of rawTokens) {
    // Drop standalone size tokens ("8Z") — captured separately in sizeText
    if (SIZE_TOKEN.test(token)) continue;
    // Drop bare numbers (item counts, codes)
    if (/^\d+$/.test(token)) continue;

    const exp = expandToken(token);
    // An expansion can be multi-word ("peanut butter") — split it back out
    for (const word of exp.split(/\s+/)) {
      if (!word) continue;
      if (NOISE_TOKENS.has(word)) continue;
      expanded.push(word);
    }
  }

  // De-duplicate while preserving order ("organic organic bananas")
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const t of expanded) {
    if (seen.has(t)) continue;
    seen.add(t);
    tokens.push(t);
  }

  const normalized = tokens.join(" ");
  const key = tokens.length ? [memoryWords(raw), ...sizesIn(raw)].join(" ").trim() : "";
  const tokenKey = [...tokens].sort().join(" ");
  const searchQuery = sizeText ? `${normalized} ${sizeText}` : normalized;

  return {
    key,
    normalized,
    tokenKey,
    tokens,
    sizeText,
    searchQuery: searchQuery.trim(),
    isEmpty: tokens.length === 0,
  };
}

/**
 * Similarity between two normalized shorthands (0..1).
 *
 * Jaccard over token sets, with a bonus for matching token order. Used to
 * find a near-miss memory hit when there is no exact key match (e.g. one
 * receipt prints "GV MLK WHL" and another "GV WHOLE MILK").
 */
export function shorthandSimilarity(a: NormalizedShorthand, b: NormalizedShorthand): number {
  if (a.isEmpty || b.isEmpty) return 0;

  const setA = new Set(a.tokens);
  const setB = new Set(b.tokens);

  let intersection = 0;
  for (const t of setA) if (setB.has(t)) intersection++;
  const union = setA.size + setB.size - intersection;
  if (union === 0) return 0;

  const jaccard = intersection / union;

  // Order bonus: reward when the shared tokens appear in the same sequence
  const sharedA = a.tokens.filter((t) => setB.has(t));
  const sharedB = b.tokens.filter((t) => setA.has(t));
  const sameOrder = sharedA.length > 0 && sharedA.join(" ") === sharedB.join(" ");

  return Math.min(1, jaccard + (sameOrder ? 0.1 : 0));
}

/**
 * Decide whether a receipt line is a product at all.
 *
 * Filters out totals, tax lines, payment lines, and store headers before we
 * waste a lookup (or an LLM call) on them.
 */
export function isLikelyProductLine(raw: string): boolean {
  if (!raw || raw.trim().length < 2) return false;
  const lower = raw.toLowerCase();

  const nonProduct = [
    /\b(sub)?total\b/, /\btax\b/, /\bchange\b/, /\bcash\b/, /\bcredit\b/, /\bdebit\b/,
    /\bvisa\b/, /\bmastercard\b/, /\bamex\b/, /\bdiscover\b/, /\btender\b/,
    /\bbalance\b/, /\bsavings\b/, /\bthank you\b/, /\breceipt\b/, /\bcashier\b/,
    /\bregister\b/, /\bstore\s*#/, /\bmember\b/, /\brewards?\b/, /\bpoints\b/,
    /^\s*\d{2}[/\-]\d{2}[/\-]\d{2,4}/, // date line
    /\b(www\.|\.com|phone|tel)\b/,
  ];
  if (nonProduct.some((re) => re.test(lower))) return false;

  // A product line should leave something identifiable after normalization
  return !normalizeShorthand(raw).isEmpty;
}

/**
 * Number of abbreviations the dictionary knows. Surfaced in admin/debug UI
 * so the team can see the local knowledge base growing.
 */
export function abbreviationCount(): number {
  return Object.keys(ABBREVIATIONS).length;
}

/** Chains we recognize by name, longest-first so "sam's club" beats "sams". */
const KNOWN_CHAINS = [
  "cvs", "walgreens", "rite aid", "petsmart", "petco", "pet supplies plus", "chewy",
  "fresh market", "food giant", "amazon", "best buy", "home depot", "lowe's", "ulta",
  "sephora", "lidl", "whole foods", "walmart", "kroger", "publix", "target", "costco", "aldi", "safeway",
  "heb", "meijer", "wegmans", "trader joe", "sam's club",
  "sams club", "food lion", "giant", "albertsons", "winn dixie", "sprouts",
  "harris teeter", "stop shop", "shoprite", "hy-vee", "piggly wiggly",
  "dollar general", "family dollar", "dollar tree", "bj's", "sav-a-lot",
];

/**
 * Collapse a printed store name into a stable chain key.
 *
 * Shorthand knowledge is chain-wide, not per-store: "GV" means Great Value at
 * every Walmart in the country, so "Walmart Supercenter #1234" and "WALMART
 * NEIGHBORHOOD MARKET" must both key to "walmart". Price observations stay
 * per-store; only the learned vocabulary is shared.
 */
export function toChainKey(storeName?: string | null): string {
  if (!storeName) return "__global__";
  const n = storeName.toLowerCase().replace(/[’`]/g, "'");
  for (const k of [...KNOWN_CHAINS].sort((a, b) => b.length - a.length)) {
    // Whole words, so "Giantess" isn't Giant. "Sams" and "Lowes" lose the mark.
    if (new RegExp(`\\b${k.replace("'", "'?")}`).test(n)) return k.replace(/[^a-z]/g, "");
  }
  return (
    n.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) ||
    "__global__"
  );
}
