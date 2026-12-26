import {
  BARE_LOOK,
  BEAN_BACKGROUNDS,
  BEAN_OUTFITS,
  DEFAULT_BEAN_AVATAR,
  OVERALLS,
  beanChoices,
  fromLegacyAvatar,
  isValidAvatar,
  makeLook,
  normalizeBeanLook,
  sameLook,
  savedBackground,
  type LegacyAvatar,
} from "@/lib/beanAvatar";
import type { Id } from "@/convex/_generated/dataModel";
import { readLoadout } from "@/convex/lib/avatars";

const LEGACY_DEFAULT: LegacyAvatar = {
  parts: {
    top: "top_market_overalls",
    bottom: "bottom_market_overalls",
    hat: "hat_market",
    left_hand: "left_hand_basket",
  },
  colors: {
    body: "#E7D4AC",
    hair: "#5B4633",
    pants_primary: "#2F684A",
    shirt_primary: "#477E56",
    shoes: "#65472F",
  },
};

describe("bean looks", () => {
  test("every built-in look is in the catalog", () => {
    for (const [, look] of BEAN_OUTFITS) expect(isValidAvatar({ look, background: 0 })).toBe(true);
  });

  test("the retired overalls choice resolves to the only catalog option and keeps its dye", () => {
    const look = { ...makeLook({ hat: 3, shoes: 2 }, { top: 3 }), top: 12 };
    expect(beanChoices("top").filter(({ name }) => /overalls/i.test(name))).toEqual([
      { name: "Overalls", choice: OVERALLS },
    ]);
    expect(beanChoices("top").some(({ choice }) => choice === 12)).toBe(false);
    expect(isValidAvatar({ look, background: 4 })).toBe(true);
    expect(normalizeBeanLook(look)).toEqual({ ...look, top: OVERALLS });
    expect(sameLook(look, { ...look, top: OVERALLS })).toBe(true);
    const saved = readLoadout({
      _id: "saved-avatar" as Id<"avatarLoadouts">,
      _creationTime: 0,
      userId: "user" as Id<"users">,
      updatedAt: 0,
      schemaVersion: 2,
      look,
      background: 4,
    });
    expect(saved).toEqual({ look: { ...look, top: OVERALLS }, background: 4 });
    expect(look.top).toBe(12);
  });

  test.each([
    ["past the end", makeLook({ hat: 12 })],
    ["negative", makeLook({ hat: -1 })],
    ["fractional", makeLook({ hat: 1.5 })],
    ["not a number", makeLook({ hat: NaN })],
    ["an unknown dye", makeLook({}, { top: 12 })],
  ])("rejects a choice that is %s", (_, look) => {
    expect(isValidAvatar({ look, background: 0 })).toBe(false);
  });

  test.each([-1, 0.5, BEAN_BACKGROUNDS.length])("rejects background %d", (background) => {
    expect(isValidAvatar({ look: BARE_LOOK, background })).toBe(false);
  });

  test("avatars saved with the old frame switch keep what they had", () => {
    expect(BEAN_BACKGROUNDS[savedBackground({ frame: true })]).toBe("Emerald gem");
    expect(BEAN_BACKGROUNDS[savedBackground({ frame: false })]).toBe("None");
    expect(savedBackground({ background: 5, frame: true })).toBe(5);
  });

  test("ignores dyes that don't show", () => {
    expect(sameLook(BARE_LOOK, makeLook({}, { top: 3 }))).toBe(true);
    expect(sameLook(makeLook({ hat: 1 }), makeLook({ hat: 1 }, { hat: 5 }))).toBe(true);
    expect(sameLook(makeLook({ hat: 2 }), makeLook({ hat: 2 }, { hat: 5 }))).toBe(false);
  });
});

describe("avatars saved in the old format", () => {
  test("an untouched one becomes the new starting look", () => {
    const { look, background } = fromLegacyAvatar(LEGACY_DEFAULT);
    expect(sameLook(look, DEFAULT_BEAN_AVATAR.look)).toBe(true);
    expect(background).toBe(DEFAULT_BEAN_AVATAR.background);
  });

  test("keeps removed items off and moves colors to the nearest swatch", () => {
    const { look } = fromLegacyAvatar({
      parts: { ...LEGACY_DEFAULT.parts, top: "top_none", hat: "hat_none", left_hand: "left_hand_none" },
      colors: { ...LEGACY_DEFAULT.colors, body: "#AA6644", pants_primary: "#406A99", shoes: "#DF74A0" },
    });
    expect(isValidAvatar({ look, background: 0 })).toBe(true);
    expect(look).toMatchObject({ body: 4, top: 0, bottom: 5, hat: 0, left: 0, shoes: 8 });
    expect(look.dyes).toMatchObject({ bottom: 1, shoes: 8 });
  });
});
