export const AVATAR_SCHEMA_VERSION = 1 as const;

export const AVATAR_EQUIPMENT_SLOTS = [
  "background",
  "bottom",
  "top",
  "hair",
  "face",
  "eyes",
  "hat",
  "left_hand",
  "right_hand",
] as const;

export const AVATAR_COLOR_SLOTS = [
  "body",
  "eyes",
  "hair",
  "facial_hair",
  "pants_primary",
  "shirt_primary",
  "shirt_secondary",
  "shoes",
] as const;

export type AvatarEquipmentSlot = (typeof AVATAR_EQUIPMENT_SLOTS)[number];
export type AvatarColorSlot = (typeof AVATAR_COLOR_SLOTS)[number];
export type AvatarParts = Record<AvatarEquipmentSlot, string>;
export type AvatarColors = Record<AvatarColorSlot, string>;

export interface AvatarCustomization {
  schemaVersion: typeof AVATAR_SCHEMA_VERSION;
  parts: AvatarParts;
  colors: AvatarColors;
}

export interface AvatarCustomizationInput {
  schemaVersion?: number;
  parts?: Partial<AvatarParts>;
  colors?: Partial<AvatarColors>;
}

export interface AvatarPartManifestEntry {
  readonly slug: string;
  readonly slot: AvatarEquipmentSlot;
  readonly label: string;
  readonly colorChannels: readonly AvatarColorSlot[];
  readonly removable?: boolean;
}

export const DEFAULT_AVATAR_PARTS: AvatarParts = {
  background: "bg_mint",
  bottom: "bottom_market_overalls",
  top: "top_market_overalls",
  hair: "hair_none",
  face: "face_friendly",
  eyes: "eyes_round",
  hat: "hat_market",
  left_hand: "left_hand_basket",
  right_hand: "right_hand_none",
};

export const DEFAULT_AVATAR_COLORS: AvatarColors = {
  body: "#E7D4AC",
  eyes: "#403B32",
  hair: "#5B4633",
  facial_hair: "#5B4633",
  pants_primary: "#2F684A",
  shirt_primary: "#477E56",
  shirt_secondary: "#9AAA5D",
  shoes: "#65472F",
};

export const DEFAULT_AVATAR_CUSTOMIZATION: AvatarCustomization = {
  schemaVersion: AVATAR_SCHEMA_VERSION,
  parts: DEFAULT_AVATAR_PARTS,
  colors: DEFAULT_AVATAR_COLORS,
};

/**
 * Code-side asset manifest. A professional SVG layer should be registered here
 * and seeded in `COSMETIC_DEFINITIONS` under the same slug and slot.
 */
export const AVATAR_PART_MANIFEST: readonly AvatarPartManifestEntry[] = [
  { slug: "bg_mint", slot: "background", label: "Teal Market Token", colorChannels: [] },
  { slug: "bottom_market_overalls", slot: "bottom", label: "Market Overalls Bottom", colorChannels: ["pants_primary", "shoes"] },
  { slug: "bottom_none", slot: "bottom", label: "No Bottom", colorChannels: [], removable: true },
  { slug: "top_market_overalls", slot: "top", label: "Market Overalls Top", colorChannels: ["shirt_primary", "shirt_secondary"] },
  { slug: "top_none", slot: "top", label: "No Top", colorChannels: [], removable: true },
  { slug: "hair_none", slot: "hair", label: "No Hair", colorChannels: ["hair"], removable: true },
  { slug: "face_friendly", slot: "face", label: "Friendly Face", colorChannels: ["facial_hair"] },
  { slug: "eyes_round", slot: "eyes", label: "Round Eyes", colorChannels: ["eyes"] },
  { slug: "hat_market", slot: "hat", label: "Market Hat", colorChannels: [] },
  { slug: "hat_none", slot: "hat", label: "No Hat", colorChannels: [], removable: true },
  { slug: "left_hand_basket", slot: "left_hand", label: "Produce Basket", colorChannels: [] },
  { slug: "left_hand_none", slot: "left_hand", label: "Empty Left Hand", colorChannels: [], removable: true },
  { slug: "right_hand_none", slot: "right_hand", label: "Empty Right Hand", colorChannels: [], removable: true },
] as const;

export const AVATAR_SLOT_LABELS: Record<AvatarEquipmentSlot, string> = {
  background: "Background",
  bottom: "Bottom",
  top: "Top",
  hair: "Hair",
  face: "Face",
  eyes: "Eyes",
  hat: "Hat",
  left_hand: "Left hand",
  right_hand: "Right hand",
};

export const AVATAR_COLOR_LABELS: Record<AvatarColorSlot, string> = {
  body: "Body",
  eyes: "Eyes",
  hair: "Hair",
  facial_hair: "Facial hair",
  pants_primary: "Pants primary",
  shirt_primary: "Shirt primary",
  shirt_secondary: "Shirt secondary",
  shoes: "Shoes",
};

export function isAvatarEquipmentSlot(value: string): value is AvatarEquipmentSlot {
  return (AVATAR_EQUIPMENT_SLOTS as readonly string[]).includes(value);
}

export function isAvatarColorSlot(value: string): value is AvatarColorSlot {
  return (AVATAR_COLOR_SLOTS as readonly string[]).includes(value);
}

export function isHexColor(value: string): boolean {
  return /^#[0-9A-F]{6}$/i.test(value);
}

export function resolveAvatarCustomization(
  customization?: AvatarCustomizationInput | null,
): AvatarCustomization {
  const suppliedParts = customization?.parts as Partial<AvatarParts> | undefined;
  const suppliedColors = customization?.colors as Partial<AvatarColors> | undefined;

  return {
    schemaVersion: AVATAR_SCHEMA_VERSION,
    parts: {
      ...DEFAULT_AVATAR_PARTS,
      ...suppliedParts,
    },
    colors: Object.fromEntries(
      AVATAR_COLOR_SLOTS.map((slot) => {
        const candidate = suppliedColors?.[slot];
        return [slot, candidate && isHexColor(candidate) ? candidate.toUpperCase() : DEFAULT_AVATAR_COLORS[slot]];
      }),
    ) as AvatarColors,
  };
}
