import { renderToStaticMarkup } from "react-dom/server";

import {
  BADGE_ART_REGISTRY,
  BadgeArt,
  type BadgeState,
} from "@/components/gamification/BadgeArt";
import { Avatar } from "@/components/gamification/Avatar";
import { BeanAvatar } from "@/components/gamification/BeanAvatar";
import { BEAN_BACKGROUNDS, BEAN_OUTFITS, BEAN_SLOTS, beanChoices, makeLook } from "@/lib/beanAvatar";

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

  test.each([44, 120])("the default avatar renders as SVG at %d px", (size) => {
    const markup = renderToStaticMarkup(<Avatar screenName="Sunny Huckle Sprout" size={size} />);

    expect(markup).toContain(`width="${size}"`);
    expect(markup).toContain("Sunny Huckle Sprout&#x27;s avatar");
    expect(markup).not.toMatch(/<image|data:image|\.png|\.webp/);
  });

  test("every catalog item draws something of its own", () => {
    for (const slot of BEAN_SLOTS) {
      const choices = beanChoices(slot);
      const drawings = choices.map(({ choice }) =>
        renderToStaticMarkup(<BeanAvatar look={makeLook({ [slot]: choice })} />),
      );
      expect(new Set(drawings).size).toBe(choices.length);
    }
  });

  test("every background draws something of its own", () => {
    const drawings = BEAN_BACKGROUNDS.map((_, background) =>
      renderToStaticMarkup(<BeanAvatar background={background} />),
    );
    expect(new Set(drawings).size).toBe(BEAN_BACKGROUNDS.length);
  });

  test.each([
    ...BEAN_OUTFITS.map(([name, look]) => ({ name, look, background: 1 })),
    ...BEAN_BACKGROUNDS.map((name, background) => ({ name, look: makeLook({}), background })),
  ])(
    "$name only points at gradients and clips it defines",
    ({ look, background }) => {
      const markup = renderToStaticMarkup(<BeanAvatar look={look} background={background} />);
      const defined = new Set(Array.from(markup.matchAll(/ id="([^"]+)"/g), (match) => match[1]));
      const used = Array.from(markup.matchAll(/url\(#([^)]+)\)/g), (match) => match[1]);

      expect(used.filter((id) => !defined.has(id))).toEqual([]);
      expect(markup).not.toMatch(/NaN|undefined/);
    },
  );
});
