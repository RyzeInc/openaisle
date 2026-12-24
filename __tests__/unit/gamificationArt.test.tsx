import { renderToStaticMarkup } from "react-dom/server";

import {
  BADGE_ART_REGISTRY,
  BadgeArt,
  type BadgeState,
} from "@/components/gamification/BadgeArt";
import {
  Avatar,
  COSMETIC_SLUGS,
  CosmeticPreview,
  resolveAvatarCosmetics,
} from "@/components/gamification/Avatar";
import {
  AVATAR_COLOR_SLOTS,
  AVATAR_EQUIPMENT_SLOTS,
  DEFAULT_AVATAR_CUSTOMIZATION,
  resolveAvatarCustomization,
} from "@/lib/avatarCustomization";

const EXPECTED_BADGES = [
  "first_scan",
  "price_pioneer",
  "price_hunter",
  "price_master",
  "streak_starter",
  "week_warrior",
  "streak_champion",
  "community_voice",
  "helpful_neighbor",
  "early_adopter",
  "multi_store",
];

describe("gamification vector art", () => {
  test("the badge registry covers every seeded achievement slug", () => {
    expect(Object.keys(BADGE_ART_REGISTRY)).toEqual(EXPECTED_BADGES);
  });

  test.each([40, 56])("badges render as scalable SVG at %d px", (size) => {
    const markup = renderToStaticMarkup(
      <BadgeArt slug="first_scan" state="unlocked" size={size} />,
    );

    expect(markup).toContain('viewBox="0 0 96 96"');
    expect(markup).toContain(`width="${size}"`);
    expect(markup).toContain(`height="${size}"`);
    expect(markup).toContain("First Scan badge");
  });

  test.each<BadgeState>([
    "locked",
    "unlocked",
    "featured",
    "miniature",
    "celebration",
  ])("badge state %s renders without raster assets", (state) => {
    const markup = renderToStaticMarkup(
      <BadgeArt slug="helpful_neighbor" state={state} size={56} />,
    );

    expect(markup.startsWith("<svg")).toBe(true);
    expect(markup).not.toMatch(/<image|data:image|\.png|\.webp/);
  });

  test("avatar defaults resolve to the signature teal background and basic frame", () => {
    expect(resolveAvatarCosmetics()).toEqual({
      background: "bg_mint",
      frame: "frame_basic",
    });
  });

  test.each([32, 40, 64])("the layered avatar remains SVG at %d px", (size) => {
    const markup = renderToStaticMarkup(
      <Avatar
        screenName="Sunny Huckle Sprout"
        avatarId="default"
        equippedCosmetics={["bg_gradient_ocean", "frame_gold", "accessory_crown"]}
        size={size}
      />,
    );

    expect(markup).toContain('viewBox="0 0 100 100"');
    expect(markup).toContain(`width="${size}"`);
    expect(markup).toContain('data-avatar-layer="background"');
    expect(markup).toContain('data-avatar-layer="base"');
    expect(markup).toContain('data-avatar-character="market-buddy"');
    expect(markup).toContain('data-avatar-layer="frame"');
    expect(markup).toContain('data-avatar-layer="accessory"');
    expect(markup).not.toMatch(/<image|data:image|\.png|\.webp/);
  });

  test("every seeded cosmetic has a renderable catalog preview", () => {
    for (const slug of COSMETIC_SLUGS) {
      const markup = renderToStaticMarkup(
        <CosmeticPreview slug={slug} size={40} />,
      );

      expect(markup.startsWith("<svg")).toBe(true);
      expect(markup).toContain('width="40"');
    }
  });

  test("the avatar exposes every professional-art equipment slot", () => {
    const markup = renderToStaticMarkup(
      <Avatar
        screenName="Studio Scout"
        avatarId="studio"
        size={180}
        customization={DEFAULT_AVATAR_CUSTOMIZATION}
      />,
    );

    for (const slot of AVATAR_EQUIPMENT_SLOTS) {
      expect(markup).toContain(`data-avatar-slot="${slot}"`);
    }
  });

  test("custom colors are normalized and rendered without raster assets", () => {
    const customization = resolveAvatarCustomization({
      colors: {
        ...DEFAULT_AVATAR_CUSTOMIZATION.colors,
        body: "#abcdef",
        eyes: "#123456",
        shoes: "#654321",
      },
    });
    const markup = renderToStaticMarkup(
      <Avatar
        screenName="Color Scout"
        avatarId="colors"
        customization={customization}
      />,
    );

    expect(customization.colors.body).toBe("#ABCDEF");
    expect(markup).toContain("#ABCDEF");
    expect(markup).toContain("#123456");
    expect(markup).toContain("#654321");
    expect(markup).not.toMatch(/<image|data:image|\.png|\.webp/);
    expect(AVATAR_COLOR_SLOTS).toHaveLength(8);
  });
});
