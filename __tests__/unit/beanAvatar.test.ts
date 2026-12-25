import {
  BARE_LOOK,
  BEAN_CLASSICS,
  BEAN_OUTFITS,
  DEFAULT_BEAN_AVATAR,
  fromLegacyAvatar,
  isValidLook,
  makeLook,
  sameLook,
  type LegacyAvatar,
} from "@/lib/beanAvatar";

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
    for (const [, look] of BEAN_OUTFITS) expect(isValidLook(look)).toBe(true);
    for (const look of BEAN_CLASSICS) expect(isValidLook(look)).toBe(true);
  });

  test.each([
    ["past the end", makeLook({ hat: 12 })],
    ["negative", makeLook({ hat: -1 })],
    ["fractional", makeLook({ hat: 1.5 })],
    ["not a number", makeLook({ hat: NaN })],
    ["an unknown dye", makeLook({}, { top: 12 })],
  ])("rejects a choice that is %s", (_, look) => {
    expect(isValidLook(look)).toBe(false);
  });

  test("ignores dyes that don't show", () => {
    expect(sameLook(BARE_LOOK, makeLook({}, { top: 3 }))).toBe(true);
    expect(sameLook(makeLook({ hat: 1 }), makeLook({ hat: 1 }, { hat: 5 }))).toBe(true);
    expect(sameLook(makeLook({ hat: 2 }), makeLook({ hat: 2 }, { hat: 5 }))).toBe(false);
  });
});

describe("avatars saved in the old format", () => {
  test("an untouched one becomes the new starting look", () => {
    const { look, frame } = fromLegacyAvatar(LEGACY_DEFAULT);
    expect(sameLook(look, DEFAULT_BEAN_AVATAR.look)).toBe(true);
    expect(frame).toBe(true);
  });

  test("keeps removed items off and moves colors to the nearest swatch", () => {
    const { look } = fromLegacyAvatar({
      parts: { ...LEGACY_DEFAULT.parts, top: "top_none", hat: "hat_none", left_hand: "left_hand_none" },
      colors: { ...LEGACY_DEFAULT.colors, body: "#AA6644", pants_primary: "#406A99", shoes: "#DF74A0" },
    });
    expect(isValidLook(look)).toBe(true);
    expect(look).toMatchObject({ body: 4, top: 0, bottom: 5, hat: 0, left: 0, shoes: 8 });
    expect(look.dyes).toMatchObject({ bottom: 1, shoes: 8 });
  });
});
