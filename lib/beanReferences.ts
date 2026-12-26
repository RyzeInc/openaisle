/** Review fixtures only. The customer catalog and saved indices live in beanAvatar. */
import {
  BEAN_BACKGROUNDS,
  BEAN_OUTFITS,
  BEAN_PARTS,
  BEAN_SLOTS,
  BEAN_SLOT_LABELS,
  makeLook,
  OVERALLS,
  beanChoices,
  type BeanSlot,
  type BeanLook,
  type BeanAvatarData,
} from "./beanAvatar";

export type AssetSlot = BeanSlot | "background" | "outfit";

export interface BeanAsset {
  id: string;
  slot: AssetSlot;
  choice: number;
  name: string;
  description: string;
  pilot: boolean;
  reference: boolean;
  solo: BeanAvatarData;
  equipped: BeanAvatarData;
  stress: BeanAvatarData;
}

const pilot = new Set([
  "top-3",
  "top-5",
  "top-8",
  "bottom-3",
  "shoes-2",
  "shoes-3",
  "shoes-11",
  "right-1",
  "right-2",
  "left-2",
]);

// A reference is a curated drawing with a specific thing to study. Review decisions
// belong to the reviewer. Selection here never implies approval by a person.
type Notes = {
  [S in BeanSlot]: Partial<Record<NonNullable<(typeof BEAN_PARTS)[S][number]>, string>>;
} & {
  background: Partial<Record<(typeof BEAN_BACKGROUNDS)[number], string>>;
  outfit: Record<string, string>;
};

const references: Notes = {
  top: {
    Overalls: "Use low, curved body straps, a single bib pocket and an uninterrupted rounded hem.",
    "Aisle apron": "Keep the leaf embroidery and pencil above the wide patch pocket.",
    Varsity: "Contrast padded sleeves with a snap front, striped ribbing and a varsity patch.",
    "Bakery whites": "Space double rows of buttons around the center of the chest.",
    Hoodie: "Build the hood behind the shoulders, then overlap the waist with a soft pouch and ribbed hem.",
    "Rugby polo": "Bend broad stripes around the torso and leave space for the little crest.",
    "Sun dress": "Echo the flared hem in the trim and space flowers between pleats.",
    Raincoat: "Use broad glints and a flared waterproof shell to separate the coat from softer fabric.",
    "Suit jacket": "Frame the tie with broad lapels and keep the pocket square clear of the arm.",
    "Knit vest": "Keep the argyle diamonds aligned under a contrasting V neck.",
  },
  bottom: {
    Jeans: "Use pocket rivets and pale stitching, with rolled cuffs that show below a long coat.",
    "Picnic skirt": "Follow the flared sides and scalloped hem with gingham checks.",
    Cargos: "Set flap pockets out from the hips so the utility cut reads at small sizes.",
    "Track pants": "Curve the twin stripes inward and center a tied cord over the waistband.",
    "Fruit shorts": "Alternate the height and rotation of the fruit print across the curved leg.",
    "Wrap skirt": "Describe the overlapping panel with a single sweeping border.",
  },
  hair: {
    Wave: "Sweep the front locks to one side and echo their curve in the highlights.",
    Coils: "Build a crown of overlapping coils with small crescent highlights.",
    "Twin puffs": "Preserve the two rounded masses behind open headwear.",
    "Box braids": "Alternate the twist direction and finish each braid with a gold bead.",
    Bob: "Separate the straight fringe from the back of the bob around each temple.",
    Locs: "Fan the locks away from the center and stagger the ends behind the face.",
    "Faux hawk": "Vary the height of the pointed locks while keeping the eyes clear.",
    Bangs: "Break the blunt edge with narrow triangular separations.",
    Topknot: "Place the wrapped knot behind the swept front hair.",
    "Long curls": "Let the curls show on both sides while the shoulders cover the ends.",
  },
  hat: {
    "Straw hat": "Split the brim around the head and cast its curved shadow across the forehead.",
    "Produce cap": "Curve each stitched panel toward the button and project the bill to Bean’s right.",
    "Chef hat": "Balance the pale fabric lobes against a narrow colored band.",
    Beanie: "Change the rib direction where the knit folds back over the forehead.",
    "Bucket hat": "Show the underside of the brim and trace its flare in the seams.",
    Crown: "Keep bright metal edges around the colored central stone and smaller gems.",
    "Sun visor": "Leave the top of the hair exposed above the projecting bill.",
    Strawberry: "Keep the seeds and leaves distinct from the dyed fruit.",
  },
  shoes: {
    Boots: "Match the warm leather and low rounded toe of the starting outfit.",
    Sneakers: "Separate the toe cap, laces and rubber outsole at profile size.",
    "Rain boots": "Show the raised cuff above the ankle and shine along the molded toe.",
    Slippers: "Build a plush face out of rounded ears and a pale muzzle.",
    Skates: "Leave space below each shoe for a pair of contrasting wheels.",
    "High tops": "Carry the upper above the foot and contrast its lacing with the side panel.",
  },
  mouth: {
    Smile: "Keep the dark smile open with a warm tongue and a small reflected edge.",
    Grin: "Use one curved stroke for a closed smile.",
    Laugh: "Leave room for the tongue inside the open mouth.",
    Surprised: "Center the oval below the eyes and shade its lower edge.",
    Smirk: "Lift one corner above the other.",
    Pout: "Turn the corners down while keeping the center clear of the eyewear.",
    Playful: "Offset the tongue to one side of a narrow smile.",
    Toothy: "Hold a pale tooth shape within the warm outline.",
  },
  glasses: {
    Round: "Follow the unequal eye positions with two thin rims.",
    Aviators: "Separate the dark lenses from the face with a warm metal rim.",
    "Cat eye": "Mirror the lifted corners while preserving the bridge position.",
    Monocle: "Trace the curve from the rim toward the chest with a hanging chain.",
    "Ski goggles": "Join both eyes in one lens with a diagonal reflection.",
  },
  face: {
    Freckles: "Keep the two clusters irregular and clear of the eyes.",
    Blush: "Pair soft translucent cheeks with small highlights.",
    "Gold hoops": "Anchor each metallic ring at the edge of the cheek.",
    "Pearl drops": "Suspend a pale bead below each gold pin.",
    Whiskers: "Angle the lines along the cheeks and leave the smile open.",
  },
  right: {
    Coffee: "Wrap the cup sleeve around the taper and let steam rise clear of the hand.",
    Baguette: "Vary the scored crust and fold the paper around the lower end.",
    Carrot: "Balance a tapered orange root against three spreading leaves.",
    "Frying pan": "Keep the egg centered inside the tilted rim and finish the handle with its rivet.",
    "Ice cream": "Stack contrasting scoops over a marked cone with a cherry at the top.",
  },
  left: {
    "Market tote": "Overlap the bread, bottle, fruit and leaves behind a folded paper rim.",
    Basket: "Place the groceries inside the rim, with the arched handle behind the mitten.",
    Apple: "Define the cleft around the stem and pick out the skin with two reflections.",
    "Honey jar": "Keep the bee label visible above the fingers and below the lid.",
    Bouquet: "Fan several flower heads above folded kraft paper and a red tie.",
  },
  eyes: {
    Classic: "Preserve the unequal eye sizes and high catchlights of the original Bean.",
    Wink: "Hold the open eye steady as the far eye closes.",
    Dewy: "Layer blue reflections below white catchlights.",
  },
  body: {
    Vanilla: "Use the original upper-left light source and warm bounce at the lower edge.",
    "Mint chip": "Scatter dark chips away from the face on the mint base.",
    Calico: "Clip large patches to the original outline.",
  },
  beard: {
    Stubble: "Distribute short strokes along the curved chin.",
    Goatee: "Center the tapered tuft just below the smile.",
    "Full beard": "Frame both cheeks around an open mouth area.",
  },
  background: {
    "Emerald gem": "Keep the silhouette inside the bright faceted frame.",
    "Market stall": "Place the striped canopy above the head and produce along the sides.",
    "Grocery aisle": "Reserve the edges for shelves and the center for the shopper.",
    Orchard: "Let foliage and fruit peek around the head.",
    "Farm hills": "Arrange overlapping fields around the lower body.",
    "Beach day": "Keep the horizon visible on either side of Bean.",
    "City night": "Use small lit windows to break up the dark skyline.",
    Gingham: "Repeat the checks consistently across a clipped field.",
  },
  outfit: {
    "Market day": "Straw hat, overalls, boots and a full grocery tote.",
    OpenAisle: "Match cap and apron while leaving room for the basket and shoes.",
    Florist: "Repeat the bouquet colors in the dress and flats.",
    "Team captain": "Carry the jacket colors into the shoes and contrast them with dark track pants.",
    "Rain check": "Bring the bucket hat, raincoat and molded boots together in honey yellow.",
  },
};

const everyday = makeLook({ top: 10, bottom: 1, shoes: 2, face: 1, hair: 1 }, { top: 0, shoes: 2 });
const layered = makeLook(
  { body: 4, top: 5, bottom: 3, hair: 3, hat: 7, shoes: 11, right: 1, left: 2, mouth: 1 },
  { top: 7, bottom: 4, hair: 4, hat: 6, shoes: 9 },
);

// Use the same dye in all three views. These presentation choices do not
// change defaults, the saved presets, or the item a customer has equipped.
const pairings: Record<string, BeanLook> = {
  [`top-${OVERALLS}`]: makeLook(
    { top: OVERALLS, shoes: 2, hat: 2, left: 2 },
    { hat: 0, top: 1, shoes: 5 },
  ),
  "top-2": makeLook({ hat: 2, bottom: 1, shoes: 2 }, { hat: 0 }),
  "top-3": makeLook({ hair: 2, bottom: 4, shoes: 11, eyes: 7 }, { hair: 4, top: 2, bottom: 4, shoes: 2 }),
  "top-4": makeLook({ hat: 3, bottom: 5, shoes: 10 }, { top: 9, bottom: 4, shoes: 5 }),
  "top-5": makeLook({ hair: 3, bottom: 3, shoes: 11 }, { top: 7, hair: 5, bottom: 4, shoes: 9 }),
  "top-7": makeLook({ hair: 4, shoes: 9, face: 7 }, { top: 3, shoes: 8, hair: 4 }),
  "top-8": makeLook({ body: 3, eyes: 8, hat: 5, bottom: 1, shoes: 3 }, { top: 6, hat: 6, shoes: 6 }),
  "top-9": makeLook({ hair: 1, bottom: 5, shoes: 4 }, { top: 4, bottom: 4 }),
  "bottom-3": makeLook({ hat: 4, top: 10, shoes: 8 }, { top: 9, bottom: 0, shoes: 5 }),
  "shoes-2": makeLook({ hair: 1, top: 6, bottom: 1 }, { top: 1, shoes: 2 }),
  "shoes-3": makeLook({ hat: 5, top: 8, bottom: 1 }, { hat: 6, top: 6, shoes: 6 }),
  "shoes-11": makeLook({ hair: 7, top: 3, bottom: 4 }, { top: 3, bottom: 4, shoes: 3 }),
  "right-1": makeLook({ hat: 4, top: 5, bottom: 3, shoes: 2 }, { hat: 2, top: 9, bottom: 0 }),
  "right-2": makeLook({ hat: 3, top: 4, bottom: 5, shoes: 10 }, { top: 9, bottom: 4, shoes: 5 }),
  "left-1": makeLook({ hat: 1, top: 1, shoes: 1 }),
  "left-2": makeLook({ hat: 2, top: 2, bottom: 1, face: 1, shoes: 2, eyes: 1 }, { hat: 0 }),
};

function example(slot: AssetSlot, choice: number, base: BeanLook, background = 0): BeanAvatarData {
  if (slot === "outfit") return { look: BEAN_OUTFITS[choice][1], background };
  if (slot === "background") return { look: base, background: choice };
  return { look: { ...base, [slot]: choice }, background };
}

function entry(slot: AssetSlot, name: string, choice: number): BeanAsset {
  const id = `${slot}-${choice}`;
  const note = (references[slot] as Record<string, string>)[name];
  const category = slot === "background" ? "Background" : slot === "outfit" ? "Outfit" : BEAN_SLOT_LABELS[slot];
  const worn = pairings[id] ?? everyday;
  const crowded = slot === "shoes" ? { ...layered, bottom: 2 } : layered;
  const dyes = { ...layered.dyes };
  if (slot in worn.dyes) {
    const key = slot as keyof BeanLook["dyes"];
    dyes[key] = worn.dyes[key];
  }
  return {
    id,
    slot,
    name,
    choice,
    pilot: pilot.has(id),
    reference: !!note,
    description: note ?? `${category} · ${name}`,
    solo: example(slot, choice, makeLook({}, worn.dyes)),
    equipped: example(slot, choice, worn, slot === "outfit" ? 2 : 0),
    stress: example(slot, choice, { ...crowded, dyes }, 7),
  };
}

export const BEAN_ASSETS: readonly BeanAsset[] = [
  ...BEAN_SLOTS.flatMap((slot) =>
    beanChoices(slot).flatMap(({ name, choice }) =>
      choice || ["eyes", "body", "mouth"].includes(slot) ? [entry(slot, name, choice)] : [],
    ),
  ),
  ...BEAN_BACKGROUNDS.flatMap((name, i) => (i ? [entry("background", name, i)] : [])),
  ...BEAN_OUTFITS.flatMap(([name], i) => (i ? [entry("outfit", name, i)] : [])),
];
