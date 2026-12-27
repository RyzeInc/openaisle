/**
 * What someone means by "eggs". A basket line can be a plain word instead of
 * one product, and this decides which products count as it, and how much of it
 * is being compared: a dozen eggs, a gallon of milk.
 */

import { parsePackageSize } from "../scanner/packageSize";
import { unitLabel } from "../units";

export interface Amount {
  size: number;
  unit: string;
}

interface Staple {
  name: string;
  amount: Amount;
  /** The amount in words. */
  label: string;
  /** What products are called. */
  is: RegExp;
  /** Sounds like it, but isn't it. Added to NOT_PLAIN below. */
  not?: RegExp;
  /** Words from NOT_PLAIN that are fine here: sandwich bread is bread. */
  fine?: RegExp;
  /** Words to look products up by, when the name isn't enough. */
  find?: string;
}

/** Turns an ingredient into something else: "banana bread", "chicken cat food". */
const NOT_PLAIN =
  /\b(cats?|dogs?|feline|canine|pupp(?:y|ies)|kittens?|pets?|treats?|shampoo|conditioner|lotion|soap|candles?|scented|baby|toddler|flavou?r(?:s|ed)?|seasoning|cand(?:y|ies)|gum|gumm(?:y|ies)|cookies?|biscuits?|crackers?|chips?|crisps|snacks?|soup|sauces?|dips?|dressing|salad|sandwich(?:es)?|pizzas?|burritos?|ravioli|meals?|entrees?|dinner|bowls?|kit|mix|substitute|alternative|imitation|plant[- ]based|vegan|juice|drinks?|smoothies?|shakes?|lemonade|soda|sparkling|water|tea|coffee|latte|creamer|yogurt|kefir|bread|bagels?|muffins?|cakes?|cupcakes?|pies?|pastr(?:y|ies)|donuts?|cereal|granola|oatmeal|bars?|jams?|jelly|preserves|spread|ice cream|pudding|popcorn|protein|vitamins?|supplement|extract|syrup|vinegar|powder(?:ed)?|freeze[- ]dried|stuffed|breaded|nuggets?|tenders|patt(?:y|ies)|meatballs?|jerky|broth|stock|bouillon)\b/g;

const lb = (size: number): Pick<Staple, "amount" | "label"> => ({ amount: { size, unit: "lb" }, label: `${size} lb` });
const oz = (size: number): Pick<Staple, "amount" | "label"> => ({ amount: { size, unit: "oz" }, label: `${size} oz` });
const flOz = (size: number): Pick<Staple, "amount" | "label"> => ({ amount: { size, unit: "fl_oz" }, label: `${size} fl oz` });
const gallon = { amount: { size: 1, unit: "gal" }, label: "1 gallon" };
const halfGallon = { amount: { size: 0.5, unit: "gal" }, label: "half gallon" };

const PRODUCE_NOT = /\b(canned|frozen|dried|puree|paste|strawberry banana|rings?|fries|fried|hash|mashed|wedges|instant|tots|refried|relish)\b/;

/** The first that fits wins, so "peanut butter" is asked before "butter". */
const STAPLES: Staple[] = [
  // Dairy and eggs
  { name: "Eggs", amount: { size: 12, unit: "ct" }, label: "1 dozen", is: /\beggs?\b/, find: "eggs egg", not: /\b(noodles?|rolls?|plant|nog|whites|egg white|yolks?|bites?|liquid|beaters|boiled|chocolate|easter|creme|wraps?|omelets?|frittata|mayo(?:nnaise)?)\b/ },
  { name: "Almond milk", ...halfGallon, is: /\balmond ?milk\b/, find: "almond milk almondmilk" },
  { name: "Oat milk", ...halfGallon, is: /\boat ?milk\b/, find: "oat milk oatmilk" },
  { name: "Milk", ...gallon, is: /\bmilk\b/, not: /\b(almond|oat|soy|coconut|cashew|rice|goats?|chocolate|strawberry|vanilla|condensed|evaporated|dry|malted|lactose|ultra|butter|cheese|cream|magnesia)\b/ },
  { name: "Cream cheese", ...oz(8), is: /\bcream cheese\b/, fine: /\bspread\b/ },
  { name: "Cottage cheese", ...oz(16), is: /\bcottage cheese\b/ },
  { name: "Parmesan", ...oz(8), is: /\b(parmesan|parmigiano)\b/ },
  { name: "Cheese", ...oz(8), is: /\b(cheese|cheddar|mozzarella|colby|monterey jack|provolone|swiss|gouda)\b/, find: "cheese cheddar mozzarella colby monterey provolone swiss", not: /\b(mac(?:aroni)?|puffs?|balls?|curls?|steaks?|cream|cottage|parmesan|goldfish|ravioli|tortellini|sausage|burgers?|fries|grits|chard|rolls?)\b/ },
  { name: "Sour cream", ...oz(16), is: /\bsour cream\b/, not: /\bonions?\b/ },
  { name: "Greek yogurt", ...oz(32), is: /\bgreek\b.*\byogurt\b/, not: /\bfrozen\b/ },
  { name: "Yogurt", ...oz(32), is: /\byogurt\b/, not: /\b(frozen|greek|covered|raisins)\b/ },
  { name: "Peanut butter", ...oz(16), is: /\bpeanut butter\b/, fine: /\bspread\b/, not: /\b(cups?|filled|pretzels?|chocolate|with|puffs)\b/ },
  { name: "Butter", ...oz(16), is: /\bbutter\b/, not: /\b(peanut|almond|cashew|nut|cocoa|shea|body|apple|cookie|lettuce|beans?|popcorn|chicken|pickles?|noodles?|croissants?|squash|scotch)\b/ },
  { name: "Ice cream", ...flOz(48), is: /\bice cream\b/, fine: /\b(cookies?|cakes?|coffee|mint)\b/, not: /\b(cones?|sandwich|topping)\b/ },
  { name: "Heavy cream", ...flOz(16), is: /\b(heavy|whipping)\b.*\bcream\b/ },

  // Bread and grains
  { name: "Hamburger buns", amount: { size: 8, unit: "ct" }, label: "8 buns", is: /\b(hamburger|burger)\b.*\bbuns?\b/, find: "hamburger buns" },
  { name: "Tortillas", amount: { size: 10, unit: "ct" }, label: "10 tortillas", is: /\btortillas?\b/, find: "tortillas tortilla" },
  { name: "Bagels", amount: { size: 6, unit: "ct" }, label: "6 bagels", is: /\bbagels?\b/, find: "bagels bagel" },
  { name: "Bread", ...oz(20), is: /\b(bread|loaf)\b/, fine: /\bsandwich\b/, find: "bread loaf", not: /\b(crumbs?|banana|garlic|pudding|sticks?|gingerbread|flour|corn|meat|pumpkin|zucchini|yeast)\b/ },
  { name: "Cereal", ...oz(12), is: /\b(cereal|cheerios|corn flakes|frosted flakes)\b/, find: "cereal cheerios flakes" },
  { name: "Oatmeal", ...oz(42), is: /\b(oatmeal|rolled oats|quick oats|old fashioned oats|oats)\b/, find: "oatmeal oats" },
  { name: "Rice", ...lb(2), is: /\brice\b/, not: /\b(cakes?|krispies|noodles?|cauliflower|fried|milk|pilaf|spanish|beans?|cheesy|paper|wine|instant|minute|ready|microwave|a roni)\b/ },
  { name: "Pasta sauce", ...oz(24), is: /\b(pasta|spaghetti|marinara)\b.*\bsauce\b|\bsauce\b.*\b(marinara|pasta)\b|\bmarinara\b/, find: "pasta sauce marinara spaghetti" },
  { name: "Pasta", ...oz(16), is: /\b(pasta|spaghetti|penne|rigatoni|rotini|linguine|fettuccine|farfalle|fusilli|macaroni|angel hair)\b/, find: "pasta spaghetti penne rigatoni rotini linguine fettuccine macaroni", not: /\b(cheese|marinara|chickpea|roni|os|meatballs?|alfredo|fresh|frozen|sides?)\b/ },
  { name: "Flour", ...lb(5), is: /\bflour\b/, not: /\b(tortillas?|almond|coconut|oat|rice|tapioca|cassava)\b/ },
  { name: "Sugar", ...lb(4), is: /\bsugar\b/, not: /\b(free|no|zero|less|low|reduced|added|snap|peas|brown|scrub|cookie|coconut|cubes|sugars)\b/ },

  // Meat and fish
  { name: "Chicken breast", ...lb(1), is: /\bchicken\b.*\bbreasts?\b|\bbreasts?\b.*\bchicken\b/, find: "chicken breast breasts", not: /\b(deli|lunch ?meat|canned|cooked|grilled|fried|smoked|sliced|strips?|roasted|chunk)\b/ },
  { name: "Chicken thighs", ...lb(1), is: /\bchicken\b.*\bthighs?\b/, find: "chicken thighs thigh" },
  { name: "Ground turkey", ...lb(1), is: /\bground turkey\b/ },
  { name: "Ground beef", ...lb(1), is: /\bground (?:beef|chuck|sirloin|round)\b|\bbeef\b.*\bground\b/, find: "ground beef chuck sirloin" },
  { name: "Bacon", ...oz(16), is: /\bbacon\b/, not: /\b(bits|turkey|canadian|ranch|cheddar|wrapped|burgers?|egg|dog)\b/ },
  { name: "Salmon", ...lb(1), is: /\bsalmon\b/, not: /\b(canned|smoked|burgers?|pouch|cakes?|pink|sushi|roll)\b/ },
  { name: "Tuna", ...oz(5), is: /\btuna\b/, not: /\b(steaks?|helper|sushi|roll)\b/ },

  // Fruit and vegetables
  { name: "Bananas", ...lb(1), is: /\bbananas?\b/, find: "bananas banana", not: /\b(strawberry|peppers?|boat|split|nut|armor|foster|pancakes?)\b/ },
  { name: "Applesauce", ...oz(24), is: /\bapple ?sauce\b/ },
  { name: "Apples", ...lb(1), is: /\bapples?\b/, find: "apples apple", not: /\b(pineapples?|cider|cinnamon|crisp mix|butter|turnovers?|sausage|caramel)\b/ },
  { name: "Orange juice", ...flOz(52), is: /\borange juice\b/ },
  { name: "Oranges", ...lb(1), is: /\b(oranges?|clementines?|mandarins?)\b/, find: "oranges orange clementines", not: /\b(chicken|zest|crush|fanta|cups?|peel|mandarin orange|dream)\b/ },
  { name: "Grapes", ...lb(1), is: /\bgrapes\b/ },
  { name: "Strawberries", ...oz(16), is: /\bstrawberries\b/ },
  { name: "Avocados", amount: { size: 1, unit: "each" }, label: "1 avocado", is: /\bavocados?\b/, find: "avocados avocado", not: /\b(oil|mayo|toast|guacamole)\b/ },
  { name: "Potato chips", ...oz(8), is: /\bpotato (?:chips|crisps)\b/, fine: /\b(snacks?|flavou?r(?:ed)?)\b/ },
  { name: "Sweet potatoes", ...lb(1), is: /\bsweet potato(?:es)?\b/, find: "sweet potatoes potato" },
  { name: "Potatoes", ...lb(5), is: /\bpotato(?:es)?\b/, find: "potatoes potato", not: /\b(sweet|buns?|rolls?|starch|pierogi(?:es)?|gnocchi|scalloped|au gratin|skins)\b/ },
  { name: "Onions", ...lb(1), is: /\bonions?\b/, find: "onions onion", not: /\b(sour cream|green|french|crispy|funyuns|cheese|garlic|minced|chopped)\b/ },
  { name: "Garlic", amount: { size: 1, unit: "each" }, label: "1 head", is: /\bgarlic\b/, not: /\b(salt|bread|toast|minced|butter|parmesan|herb|croutons|knots|granulated|roasted|hummus|sausage|pepper)\b/ },
  { name: "Tomato sauce", ...oz(15), is: /\btomato sauce\b/ },
  { name: "Canned tomatoes", ...oz(28), is: /\b(canned|diced|crushed|peeled)\b.*\btomatoes\b/, find: "diced crushed peeled canned tomatoes" },
  { name: "Tomatoes", ...lb(1), is: /\btomato(?:es)?\b/, find: "tomatoes tomato", not: /\b(diced|crushed|peeled|sun|ketchup|basil|salsa|stewed|chil(?:i|e|es))\b/ },
  { name: "Lettuce", amount: { size: 1, unit: "each" }, label: "1 head", is: /\b(lettuce|romaine)\b/, find: "lettuce romaine" },
  { name: "Spinach", ...oz(10), is: /\bspinach\b/, not: /\b(creamed|artichoke|tortillas?|feta|canned|quiche)\b/ },
  { name: "Broccoli", ...lb(1), is: /\bbroccoli\b/, not: /\b(cheddar|cheese|slaw|rice|beef|chicken)\b/ },
  { name: "Carrots", ...lb(1), is: /\bcarrots?\b/, find: "carrots carrot", not: /\b(peas|shredded)\b/ },

  // Pantry
  { name: "Olive oil", ...flOz(16.9), is: /\bolive oil\b/, not: /\b(mayo(?:nnaise)?|spray|tuna|sardines|anchov(?:y|ies)|in olive oil|with olive oil|blend|butter|body|hummus)\b/ },
  { name: "Vegetable oil", ...flOz(48), is: /\b(vegetable|canola) oil\b/, find: "vegetable canola oil", not: /\b(spray|olive|spread)\b/ },
  { name: "Black beans", ...oz(15), is: /\bblack beans?\b/, find: "black beans", not: /\b(burgers?|rice|corn)\b/ },
  { name: "Chicken broth", ...flOz(32), is: /\bchicken (?:broth|stock)\b/, find: "chicken broth stock" },
  { name: "Ketchup", ...oz(32), is: /\b(ketchup|catsup)\b/ },
  { name: "Mustard", ...oz(12), is: /\bmustard\b/, not: /\b(greens|honey|pretzels?|seeds?)\b/ },
  { name: "Mayonnaise", ...flOz(30), is: /\b(mayonnaise|mayo)\b/, find: "mayonnaise mayo" },
  { name: "Jelly", ...oz(18), is: /\b(jelly|jam|preserves)\b/, find: "jelly jam preserves", not: /\b(beans?|donuts?|petroleum|peanut|pepper|royal|filled)\b/ },
  { name: "Honey", ...oz(12), is: /\bhoney\b/, not: /\b(nut|roasted|wheat|mustard|graham|ham|bbq|turkey|oats|bunches|peanuts|almonds|garlic|maid|sriracha|crisp|dew|glazed|butter|comb|cough|lemon)\b/ },
  { name: "Salt", ...oz(26), is: /\bsalt\b/, not: /\b(no|low|unsalted|garlic|epsom|vinegar|caramel|chocolate|pepper|ice|bath|lightly|dark|added|butter|water softener|celery|onion)\b/ },
  { name: "Coffee", ...oz(12), is: /\bcoffee\b/, not: /\b(filters?|liqueur|frappuccino|iced|cold brew|k[- ]?cups?|pods?|bottled|table|mate)\b/ },
  { name: "Bottled water", amount: { size: 24, unit: "ct" }, label: "24 bottles", is: /\b(bottled|drinking|spring|purified) water\b/, find: "bottled drinking spring purified water", not: /\b(sparkling|filter|coconut)\b/ },

  // Household
  { name: "Toilet paper", amount: { size: 12, unit: "roll" }, label: "12 rolls", is: /\b(toilet paper|toilet tissue|bath tissue|bathroom tissue)\b/, find: "toilet paper bath tissue bathroom" },
  { name: "Paper towels", amount: { size: 6, unit: "roll" }, label: "6 rolls", is: /\bpaper towels?\b/, find: "paper towels towel" },
  { name: "Dish soap", ...flOz(20), is: /\b(dish soap|dishwashing liquid|dish liquid)\b/, find: "dish soap dishwashing liquid" },
  { name: "Laundry detergent", ...flOz(92), is: /\blaundry\b.*\bdetergent\b|\bdetergent\b.*\blaundry\b/, find: "laundry detergent" },
];

/** One tap each, for a list that's still short. */
export const SUGGESTIONS = [
  "Eggs", "Milk", "Bread", "Chicken breast", "Ground beef", "Cheese", "Bananas", "Potatoes", "Onions", "Rice", "Pasta",
  "Olive oil", "Butter", "Apples", "Yogurt", "Coffee", "Tomatoes", "Cereal",
];

const plain = (text: string) => text.toLowerCase().replace(/['’]/g, "").replace(/\s+/g, " ").trim();
const singular = (word: string) => (word.length > 3 ? word.replace(/ies$/, "y").replace(/(?<=o)es$|s$/, "") : word);
const words = (text: string) => plain(text).split(/[^\p{L}\p{N}%]+/u).filter(Boolean).map(singular);

/** Said with an item without narrowing it down. */
const FILLER = new Set(
  "a an the of any some fresh plain regular pack package bag box loaf bunch bottle can jar carton head skinless boneless ct count lb oz".split(" ").map(singular),
);

function fitsStaple(staple: Staple, name: string): boolean {
  const text = plain(name);
  if (!staple.is.test(text) || staple.not?.test(text)) return false;
  // "Potato chips" is allowed its own "chips", but not somebody else's.
  const own = staple.fine ? `${staple.is.source}|${staple.fine.source}` : staple.is.source;
  const rest = text.replace(new RegExp(own, "g"), " ");
  return rest.search(NOT_PLAIN) === -1;
}

const PRODUCE = new Set(["Bananas", "Apples", "Oranges", "Grapes", "Strawberries", "Potatoes", "Sweet potatoes", "Onions", "Tomatoes", "Broccoli", "Carrots"]);

/** "Whole Milk Gallon" says how much it is without a number. */
function sizeInWords(text: string): Amount | null {
  if (/\bhalf[- ]?(?:a )?gallon\b/i.test(text)) return { size: 0.5, unit: "gal" };
  if (/\bgallon\b/i.test(text)) return { size: 1, unit: "gal" };
  if (/\bdozen\b/i.test(text)) return { size: 12, unit: "ct" };
  return null;
}

/** The size in a product's name or size text. Two sizes on one tag meet in the middle. */
export function readAmount(text: string | null | undefined, unit?: string): Amount | null {
  if (!text) return null;
  const size = parsePackageSize(text, { unit });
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
    .replace(said ? /\bhalf[- ]?(?:a )?gallon\b|\bgallon\b|\bdozen\b|(?:\d+(?:\.\d+)?|\.\d+)[\s-]*(?:fl\.? ?oz|oz|ounces?|lbs?|pounds?|ct|count|gal|qts?|quarts?|pts?|pints?|ml|l|liters?|kg|g|rolls?|pk|pack)\b/g : /$^/, " ")
    .trim();
  const staple = STAPLES.find((s) => fitsStaple(s, bare));
  const own = new Set(staple ? words(staple.name) : []);
  const asked = words(bare).filter((w) => !own.has(w) && !FILLER.has(w));

  return {
    amount: said ?? staple?.amount,
    amountLabel: said ? `${said.size} ${unitLabel(said.unit)}` : staple?.label,
    find: [...asked, staple?.find ?? staple?.name ?? ""].join(" ").trim(),
    fits({ name, brand, productType }) {
      if (!name || productType === "petfood" || productType === "beauty") return false;
      if (!staple && asked.length === 0) return false;
      if (staple && !fitsStaple(staple, name)) return false;
      if (staple && PRODUCE.has(staple.name) && PRODUCE_NOT.test(plain(name)) && !PRODUCE_NOT.test(bare)) return false;
      const inside = words(`${name} ${brand ?? ""}`);
      if (!asked.every((w) => inside.includes(w))) return false;
      // A word we don't know: "pickles" shouldn't become pickle chips.
      return !!staple || (plain(name).match(NOT_PLAIN) ?? []).every((w) => asked.includes(singular(w)));
    },
  };
}

/** The plain word for a product, so one brand can become any brand. */
export function stapleFor(productName: string): string | null {
  return STAPLES.find((s) => fitsStaple(s, productName))?.name ?? null;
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
