/**
 * The Bean avatar catalog, shared by the app and Convex.
 *
 * A look stores each choice as its position in these lists, so the lists are
 * append-only: reordering or removing an entry changes avatars people saved.
 */

export const BEAN_PARTS = {
  top: ["None", "Overalls", "Aisle apron", "Varsity", "Bakery whites", "Hoodie", "Rugby polo", "Sun dress", "Raincoat", "Suit jacket", "Market tee", "Knit vest", null],
  bottom: ["None", "Jeans", "Picnic skirt", "Cargos", "Track pants", "Chinos", "Fruit shorts", "Tutu", "Kilt", "Wrap skirt", "Utility belt"],
  hair: ["None", "Wave", "Coils", "Twin puffs", "Box braids", "Bob", "Locs", "Faux hawk", "Bangs", "Topknot", "Long curls"],
  face: ["None", "Freckles", "Blush", "Bandage", "Gold hoops", "Star stamps", "Tiger stripes", "Pearl drops", "Whiskers", "Sunburst", "Heart stamp"],
  eyes: ["Classic", "Wink", "Joy", "Starry", "Hearts", "Sleepy", "Curious", "Determined", "Dewy", "Sparkle", "Buttons"],
  body: ["Vanilla", "Strawberry", "Mint chip", "Blueberry", "Cocoa", "Dragon fruit", "Citrus", "Lavender", "Kiwi", "Starfruit", "Calico"],
  beard: ["None", "Stubble", "Goatee", "Full beard", "Chin strap", "Handlebar", "Lumberjack", "Soul patch", "Sideburns", "Chevron", "Van Dyke"],
  mouth: ["Smile", "Grin", "Laugh", "Surprised", "Smirk", "Pout", "Playful", "Kiss", "Silly", "Toothy", "Whistle"],
  hat: ["None", "Straw hat", "Produce cap", "Chef hat", "Beanie", "Bucket hat", "Crown", "Sun visor", "Strawberry", "Bow", "Cowboy", "Sprout"],
  right: ["None", "Coffee", "Baguette", "Carrot", "Kite", "Frying pan", "Dumbbell", "Sunflower", "Ice cream", "Basketball", "Whisk"],
  left: ["None", "Market tote", "Basket", "Milk carton", "Apple", "Receipt", "Phone", "Honey jar", "Bouquet", "Juice cup", "Recipe book", "Avocado"],
  shoes: ["Bare", "Boots", "Sneakers", "Rain boots", "Loafers", "Slippers", "Sandals", "Skates", "Hiking boots", "Ballet flats", "Clogs", "High tops"],
  glasses: ["None", "Round", "Aviators", "Square", "Cat eye", "Heart frames", "Monocle", "Ski goggles", "Half moons", "Star shades", "Retro specs", "Tea shades"],
} as const;

export const OVERALLS = BEAN_PARTS.top.indexOf("Overalls");
// Index 12 was Wrap overalls. Reserve it for saved looks from that catalog.
const RETIRED_WRAP_OVERALLS = 12;

export type BeanSlot = keyof typeof BEAN_PARTS;
export const BEAN_SLOTS = Object.keys(BEAN_PARTS) as BeanSlot[];

export function beanChoices(slot: BeanSlot) {
  return BEAN_PARTS[slot].flatMap((name, choice) => name === null ? [] : [{ name, choice }]);
}

export const BEAN_SLOT_LABELS: Record<BeanSlot, string> = {
  top: "Tops",
  bottom: "Bottoms",
  hair: "Hair",
  face: "Face",
  eyes: "Eyes",
  body: "Body",
  beard: "Facial hair",
  mouth: "Expression",
  hat: "Hats",
  right: "Right hand",
  left: "Left hand",
  shoes: "Shoes",
  glasses: "Eyewear",
};

/** The slots that can be recolored, with the swatch each one starts on. */
const DEFAULT_DYES = { top: 0, bottom: 1, hair: 5, beard: 5, hat: 2, shoes: 4, glasses: 4 };
export type BeanDye = keyof typeof DEFAULT_DYES;
export const BEAN_DYE_SLOTS = Object.keys(DEFAULT_DYES) as BeanDye[];

export const BEAN_SWATCHES = [
  { name: "Moss", hex: "#568546" },
  { name: "Denim", hex: "#416b9a" },
  { name: "Clay", hex: "#d45b45" },
  { name: "Plum", hex: "#9862aa" },
  { name: "Ink", hex: "#303b46" },
  { name: "Chestnut", hex: "#64371e" },
  { name: "Honey", hex: "#e69d2b" },
  { name: "Teal", hex: "#159f9a" },
  { name: "Rose", hex: "#df74a2" },
  { name: "Oat", hex: "#e3d5bf" },
  { name: "Grape", hex: "#6b3d82" },
  { name: "Sky", hex: "#78b8db" },
] as const;

/** Base color for each entry in BEAN_PARTS.body. */
export const BEAN_SKINS = ["#f1d3a2", "#f39699", "#8bd8b4", "#93a7ea", "#ae6742", "#ee70b3", "#ffb348", "#c29de6", "#b8d45e", "#f9d655", "#f8dbad"];

export type BeanLook = Record<BeanSlot, number> & { dyes: Record<BeanDye, number> };

/** What sits behind the character. Append-only, like the part lists. */
export const BEAN_BACKGROUNDS = [
  "None", "Emerald gem",
  "Market stall", "Grocery aisle", "Orchard", "Farm hills", "Beach day", "City night", "Rainy day", "Kitchen",
  "Gingham", "Citrus", "Awning stripes", "Polka dots", "Checkerboard", "Confetti", "Sunburst",
  "Butter", "Sky", "Blush", "Lavender", "Charcoal",
] as const;
export type BeanBackground = (typeof BEAN_BACKGROUNDS)[number];

const DEFAULT_BACKGROUND = BEAN_BACKGROUNDS.indexOf("Market stall");

/** What is saved for a person. `background` is a position in BEAN_BACKGROUNDS. */
export interface BeanAvatarData {
  look: BeanLook;
  background: number;
}

/**
 * The background for a saved avatar. Before backgrounds, people could only turn
 * the emerald frame on or off, and those avatars keep what they had.
 */
export function savedBackground(saved: { background?: number; frame?: boolean }) {
  if (saved.background !== undefined) return saved.background;
  if (saved.frame === undefined) return DEFAULT_BACKGROUND;
  return BEAN_BACKGROUNDS.indexOf(saved.frame ? "Emerald gem" : "None");
}

export const BARE_LOOK: BeanLook = {
  top: 0, bottom: 0, hair: 0, face: 0, eyes: 0, body: 0, beard: 0,
  mouth: 0, hat: 0, right: 0, left: 0, shoes: 0, glasses: 0,
  dyes: DEFAULT_DYES,
};

export function normalizeBeanLook(look: BeanLook): BeanLook {
  return look.top === RETIRED_WRAP_OVERALLS ? { ...look, top: OVERALLS } : look;
}

export function makeLook(
  parts: Partial<Record<BeanSlot, number>>,
  dyes: Partial<Record<BeanDye, number>> = {},
): BeanLook {
  return normalizeBeanLook({ ...BARE_LOOK, ...parts, dyes: { ...DEFAULT_DYES, ...dyes } });
}

const MARKET_DAY = makeLook({ top: OVERALLS, hat: 1, shoes: 1, left: 1 });

export const BEAN_OUTFITS: readonly (readonly [string, BeanLook])[] = [
  ["Base", BARE_LOOK],
  ["Market day", MARKET_DAY],
  ["OpenAisle", makeLook({ hat: 2, top: 2, bottom: 1, shoes: 2, left: 2, face: 1, eyes: 1 }, { hat: 0 })],
  ["Baker", makeLook({ top: 4, bottom: 5, hat: 3, right: 2, left: 10, shoes: 10, beard: 5 }, { top: 9, bottom: 4, shoes: 5 })],
  ["Juice bar", makeLook({ body: 1, hat: 7, top: 10, bottom: 6, shoes: 5, left: 9, eyes: 2, face: 2 }, { top: 8, hat: 7, bottom: 9 })],
  ["Florist", makeLook({ hair: 4, top: 7, shoes: 9, face: 7, left: 8, mouth: 1, eyes: 8 }, { top: 3, shoes: 8, hair: 4 })],
  ["Team captain", makeLook({ top: 3, bottom: 4, shoes: 11, right: 9, hair: 2, eyes: 7, mouth: 4 }, { top: 2, bottom: 4, hair: 4, shoes: 2 })],
  ["Rain check", makeLook({ top: 8, hat: 5, body: 3, shoes: 3, eyes: 8, mouth: 3, bottom: 5 }, { top: 6, hat: 6, shoes: 6 })],
  ["Night shift", makeLook({ top: 9, bottom: 5, beard: 3, hair: 1, glasses: 3, shoes: 4, left: 6, body: 7 }, { top: 4, bottom: 4, hair: 4, beard: 6 })],
  ["Farm stand", makeLook({ top: 1, hat: 10, body: 2, right: 3, left: 4, shoes: 8, mouth: 2, face: 1 }, { top: 1, hat: 5, shoes: 5 })],
  ["Picnic", makeLook({ hair: 3, hat: 9, face: 2, eyes: 4, right: 8, bottom: 2, top: 10, shoes: 6 }, { top: 9, bottom: 2, hat: 2, shoes: 2 })],
  ["Skate club", makeLook({ hair: 5, body: 6, top: 5, bottom: 6, shoes: 7, glasses: 4, mouth: 6, right: 4 }, { top: 7, bottom: 3, shoes: 8, hair: 10 })],
];

export const DEFAULT_BEAN_AVATAR: BeanAvatarData = { look: MARKET_DAY, background: DEFAULT_BACKGROUND };

/** These original pieces are drawn in fixed colors, so their dye has no effect. */
export function hasFixedColor(slot: BeanSlot, choice: number) {
  return choice === 1 && ["hat", "left", "shoes", "glasses"].includes(slot);
}

/** True when two looks draw the same avatar, ignoring dyes that don't show. */
export function sameLook(first: BeanLook, second: BeanLook) {
  const a = normalizeBeanLook(first);
  const b = normalizeBeanLook(second);
  return BEAN_SLOTS.every((slot) => {
    if (a[slot] !== b[slot]) return false;
    if (!(slot in DEFAULT_DYES) || !a[slot] || hasFixedColor(slot, a[slot])) return true;
    return a.dyes[slot as BeanDye] === b.dyes[slot as BeanDye];
  });
}

/** True when every choice exists in the catalog. */
export function isValidAvatar({ look: savedLook, background }: BeanAvatarData) {
  const look = normalizeBeanLook(savedLook);
  const inList = (index: number, length: number) =>
    Number.isInteger(index) && index >= 0 && index < length;
  return (
    inList(background, BEAN_BACKGROUNDS.length) &&
    BEAN_SLOTS.every((slot) => inList(look[slot], BEAN_PARTS[slot].length) && BEAN_PARTS[slot][look[slot]] !== null) &&
    BEAN_DYE_SLOTS.every((slot) => inList(look.dyes[slot], BEAN_SWATCHES.length))
  );
}

/** The parts and hex colors saved by the avatar system this one replaced. */
export interface LegacyAvatar {
  parts: { top: string; bottom: string; hat: string; left_hand: string };
  colors: {
    body: string;
    hair: string;
    pants_primary: string;
    shirt_primary: string;
    shoes: string;
  };
}

function nearest(hex: string, options: readonly string[]) {
  const rgb = (value: string) => [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16));
  const target = rgb(hex);
  const distances = options.map((option) =>
    rgb(option).reduce((sum, channel, i) => sum + (channel - target[i]) ** 2, 0),
  );
  return distances.indexOf(Math.min(...distances));
}

/** The closest Bean look to an avatar saved in the old format. */
export function fromLegacyAvatar({ parts, colors }: LegacyAvatar): BeanAvatarData {
  const swatches = BEAN_SWATCHES.map((swatch) => swatch.hex);
  const hair = nearest(colors.hair, swatches);
  const wearsOveralls = parts.top !== "top_none";
  // The old boots could be recolored. Bean's classic boots can't, so a custom
  // color moves to the hiking boots.
  const plainBoots = colors.shoes.toUpperCase() === "#65472F";

  return {
    background: DEFAULT_BACKGROUND,
    look: makeLook(
      {
        body: nearest(colors.body, BEAN_SKINS),
        top: wearsOveralls ? OVERALLS : 0,
        // Bean's overalls are one piece, so trousers only apply without them.
        bottom: !wearsOveralls && parts.bottom !== "bottom_none" ? 5 : 0,
        hat: parts.hat === "hat_none" ? 0 : 1,
        left: parts.left_hand === "left_hand_none" ? 0 : 1,
        shoes: plainBoots ? 1 : 8,
      },
      {
        top: nearest(colors.shirt_primary, swatches),
        bottom: nearest(colors.pants_primary, swatches),
        hair,
        beard: hair,
        shoes: nearest(colors.shoes, swatches),
      },
    ),
  };
}
