import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";

import { Avatar } from "@/components/gamification/Avatar";
import { BeanAvatar, type BeanAvatarProps } from "@/components/gamification/BeanAvatar";
import { beanWalk } from "@/components/gamification/bean/motion";
import { beanCrop, BEAN_RIG, fitBean, FULL_VIEW } from "@/components/gamification/bean/rig";
import {
  BARE_LOOK,
  BEAN_BACKGROUNDS,
  BEAN_OUTFITS,
  BEAN_PARTS,
  BEAN_SLOTS,
  BEAN_SWATCHES,
  OVERALLS,
  beanChoices,
  isValidAvatar,
  makeLook,
} from "@/lib/beanAvatar";
import { BEAN_ASSETS } from "@/lib/beanReferences";

const pilots = BEAN_ASSETS.filter((asset) => asset.pilot);
const references = BEAN_ASSETS.filter((asset) => asset.reference);

function render(props: BeanAvatarProps) {
  return renderToStaticMarkup(<BeanAvatar size={236} grain={false} {...props} />);
}

function alpha(svg: string) {
  return sharp(Buffer.from(svg)).ensureAlpha().extractChannel(3).raw().toBuffer();
}

test("the starting portrait matches the Market day artwork", async () => {
  const baseline = readFileSync("docs/gamification/default-avatar.svg");
  const current = renderToStaticMarkup(<Avatar screenName="OpenAisle" size={720} />);
  const pixels = (svg: Buffer) => sharp(svg).raw().toBuffer();
  expect((await pixels(baseline)).equals(await pixels(Buffer.from(current)))).toBe(true);
});

test("the body and both arms share their original contours with the clipping masks", () => {
  const svg = render({});
  const [definitions, drawing] = svg.split("</defs>");
  for (const path of [BEAN_RIG.body, BEAN_RIG.nearArm, BEAN_RIG.farArm]) {
    expect(definitions).toContain(path);
    expect(drawing).toContain(path);
  }
});

test("the single pair of overalls uses the revised bib and straps for both saved choices", () => {
  const look = makeLook({ top: OVERALLS, hair: 2 }, { top: 7 });
  const svg = render({ look, isolated: "top" });
  expect(render({ look: { ...look, top: 12 }, isolated: "top" })).toBe(svg);
  expect(isValidAvatar({ look, background: 0 })).toBe(true);
  expect(svg).toContain('data-bean-layer="straps"');
  expect(svg).toContain('data-bean-layer="bib-and-hem"');
  for (const point of [BEAN_RIG.farStrap, BEAN_RIG.nearStrap]) expect(svg).toContain(`M${point.join(" ")}`);
});

test("the walk cycle alternates feet and always has ground contact", () => {
  expect(beanWalk(0)).toEqual(beanWalk(1));
  let nearLifted = false;
  let farLifted = false;
  for (let i = 0; i < 100; i++) {
    const { near, far } = beanWalk(i / 100);
    expect(Math.min(near.lift, far.lift)).toBe(0);
    expect([near, far].find(({ lift }) => lift === 0)?.angle).toBe(0);
    nearLifted ||= near.lift > 0;
    farLifted ||= far.lift > 0;
  }
  expect(nearLifted && farLifted).toBe(true);
});

test.each([0, 1, 2, 3, 11])("footwear %d stays on its own mount through the stride", async (shoes) => {
  const look = makeLook({ top: OVERALLS, shoes, left: 2, right: 1 });
  const still = render({ look, size: 56 });
  const first = render({ look, walkPhase: 0.27, size: 56 });
  const second = render({ look, walkPhase: 0.77, size: 56 });
  for (const svg of [first, second]) {
    const layers = Array.from(svg.matchAll(/data-bean-foot="(near|far)" transform="([^"]+)"/g));
    const far = layers.filter((m) => m[1] === "far").map((m) => m[2]);
    const near = layers.filter((m) => m[1] === "near").map((m) => m[2]);
    expect(far).toHaveLength(shoes > 1 ? 2 : 1);
    expect(near).toHaveLength(far.length);
    expect(new Set(far).size + new Set(near).size).toBe(2);
    expect(near[0]).not.toBe(far[0]);
  }
  const pixels = await Promise.all([still, first, second].map(alpha));
  expect(pixels[1].equals(pixels[2])).toBe(false);
  expect(pixels[0].equals(pixels[1])).toBe(false);
});

test("a long skirt covers boot uppers during the walk", () => {
  const look = makeLook({ bottom: 2, shoes: 3 });
  const svg = render({ look, walkPhase: 0.63 });
  expect(svg).not.toContain('data-bean-layer="shoe-uppers"');
  expect(svg).toContain('data-bean-layer="feet"');
  expect(svg).toContain('data-bean-layer="bottom"');
});

test("construction mode includes the garment geometry and skips shared finish details", () => {
  const look = makeLook({ top: OVERALLS });
  const color = render({ look, isolated: "top", grain: true });
  const construction = render({ look, isolated: "top", grain: true, construction: true });
  expect(color).toContain('stroke-dasharray="1.35 1.88"');
  expect(construction).not.toContain('stroke-dasharray="1.35 1.88"');
  expect(construction).not.toContain("<pattern");
  expect(construction).toContain('data-bean-layer="bib-and-hem"');
});

test("the review library covers the catalog, with ten pilots among 90 references", () => {
  const ids = new Set(BEAN_ASSETS.map(({ id }) => id));
  expect(ids.size).toBe(BEAN_ASSETS.length);
  expect(pilots).toHaveLength(10);
  expect(references).toHaveLength(90);
  expect(pilots.every((item) => item.reference)).toBe(true);
  expect(new Set(references.map(({ slot }) => slot))).toEqual(new Set([...BEAN_SLOTS, "background", "outfit"]));
  for (const slot of BEAN_SLOTS) {
    beanChoices(slot).forEach(({ name, choice }) => {
      if (name !== "None" && name !== "Bare") expect(ids).toContain(`${slot}-${choice}`);
    });
  }
  expect(ids.has("top-12")).toBe(false);
  expect(BEAN_ASSETS.filter((item) => item.slot === "background")).toHaveLength(BEAN_BACKGROUNDS.length - 1);
  expect(BEAN_ASSETS.filter((item) => item.slot === "outfit")).toHaveLength(BEAN_OUTFITS.length - 1);
});

test("solo, equipped and stress looks retain the selected item and can be saved", () => {
  for (const { slot, choice, solo, equipped, stress } of BEAN_ASSETS) {
    for (const data of [solo, equipped, stress]) {
      expect(isValidAvatar(data)).toBe(true);
      if (slot === "outfit") expect(data.look).toEqual(BEAN_OUTFITS[choice][1]);
      else if (slot === "background") expect(data.background).toBe(choice);
      else expect(data.look[slot]).toBe(choice);
    }
  }
});

test.each([true, false])("all standalone illustrations resolve their paints and clips with grain=%s", (grain) => {
  for (const { slot, solo, id } of BEAN_ASSETS) {
    const svg = render({ ...solo, grain, isolated: slot === "outfit" ? undefined : slot });
    const defined = Array.from(svg.matchAll(/ id="([^"]+)"/g), (match) => match[1]);
    const used = Array.from(svg.matchAll(/url\(#([^)]+)\)/g), (match) => match[1]);
    const ids = new Set(defined);
    expect({ id, unresolved: used.filter((key) => !ids.has(key)) }).toEqual({ id, unresolved: [] });
    expect({ id, duplicates: defined.filter((key, i) => defined.indexOf(key) !== i) }).toEqual({
      id,
      duplicates: [],
    });
    expect(svg).not.toMatch(/NaN|undefined|<image|<foreignObject/);
  }
});

test("every standalone illustration fits its detail view and the original board", async () => {
  const problems: string[] = [];
  for (const { id, solo, slot, choice } of BEAN_ASSETS) {
    const pixels = await alpha(render({ ...solo, isolated: slot === "outfit" ? undefined : slot }));
    const crop = slot === "outfit" || slot === "background" ? FULL_VIEW : (beanCrop(slot, choice) ?? FULL_VIEW);
    const [left, top, width, height] = crop.split(" ").map(Number);
    const clipped = pixels.some((a, i) => {
      if (a < 96 || slot === "background") return false;
      const x = i % 236;
      const y = Math.floor(i / 236);
      return x <= left || x >= left + width - 1 || y <= top || y >= top + height - 1 || x === 235 || y === 235;
    });
    if (!pixels.some((a) => a > 60) || clipped) problems.push(id);
  }
  expect(problems).toEqual([]);
});

// Everything a hand can carry in a bent arm. The market tote is drawn against the body.
const held = (["right", "left"] as const).flatMap((side) =>
  BEAN_PARTS[side]
    .map((name, choice) => ({ side, choice, name }))
    .filter(({ choice }) => choice > (side === "right" ? 0 : 1)),
);

/** The alpha of one layer, drawn where it sits on a whole Bean. */
function layer(svg: string, selector: string) {
  return alpha(svg.replace("</defs>", `</defs><style>svg{visibility:hidden}${selector}{visibility:visible}</style>`));
}

test("an empty hand rests, and a full one bends without leaving a second arm behind", () => {
  const empty = render({});
  const full = render({ look: makeLook({ right: 1, left: 4 }) });
  for (const path of [BEAN_RIG.heldFarArm, BEAN_RIG.heldFarForearm, BEAN_RIG.heldNearArm]) {
    expect(empty).not.toContain(path);
    expect(full).toContain(path);
  }
  const drawing = full.split("</defs>")[1];
  expect(drawing).not.toContain(BEAN_RIG.farArm);
  expect(drawing).not.toContain(BEAN_RIG.nearArm);
});

test("an arm crosses every held object and leaves most of it on show", async () => {
  const problems: string[] = [];
  for (const { side, choice, name } of held) {
    const svg = render({ look: makeLook({ [side]: choice }) });
    const [object, arm] = await Promise.all([
      layer(svg, "[data-bean-prop]"),
      layer(svg, `[data-bean-arm="${side === "right" ? "far-forearm" : "near"}"]`),
    ]);
    const solid = object.filter((a) => a > 127).length;
    const covered = object.filter((a, i) => a > 127 && arm[i] > 127).length;
    if (covered < 8 || covered > solid * 0.6) problems.push(`${name}: ${covered} of ${solid} covered`);
  }
  expect(problems).toEqual([]);
});

test("nothing held covers Bean's eyes or mouth", async () => {
  const face = [
    [...BEAN_RIG.farEye, 6, 9],
    [...BEAN_RIG.nearEye, 7, 9],
    [...BEAN_RIG.mouth, 12, 5],
  ];
  const problems: string[] = [];
  for (const { side, choice, name } of held) {
    const object = await layer(render({ look: makeLook({ [side]: choice }) }), "[data-bean-prop]");
    const hidden = object.some(
      (a, i) =>
        a > 127 &&
        face.some(([x, y, rx, ry]) => (((i % 236) - x) / rx) ** 2 + ((Math.floor(i / 236) - y) / ry) ** 2 < 1),
    );
    if (hidden) problems.push(name);
  }
  expect(problems).toEqual([]);
});

test.each(BEAN_PARTS.top.map((_, top) => top))("top %d dresses both bent arms without clashing ids", (top) => {
  const svg = render({ look: makeLook({ top, right: 1, left: 4 }), grain: true });
  const defined = Array.from(svg.matchAll(/ id="([^"]+)"/g), (match) => match[1]);
  const used = Array.from(svg.matchAll(/url\(#([^)]+)\)/g), (match) => match[1]);
  expect(defined.filter((key, i) => defined.indexOf(key) !== i)).toEqual([]);
  expect(used.filter((key) => !defined.includes(key))).toEqual([]);
});

test.each([56, 236])("all ten pilots have distinct silhouettes on Bean at %d px", async (size) => {
  const looks = [BARE_LOOK, ...pilots.map(({ solo }) => solo.look)];
  const silhouettes = await Promise.all(
    looks.map(async (look) => {
      const pixels = await alpha(render({ look, size }));
      return Buffer.from(pixels.map((a) => (a > 127 ? 1 : 0))).toString("base64");
    }),
  );
  expect(new Set(silhouettes).size).toBe(looks.length);
});

test("all twelve dyes reach the strawberry hat at profile size", async () => {
  const variants = await Promise.all(
    BEAN_SWATCHES.map(async (_, hat) => {
      const svg = render({ size: 56, look: makeLook({ hat: 8 }, { hat }) });
      return (await sharp(Buffer.from(svg)).raw().toBuffer()).toString("base64");
    }),
  );
  expect(new Set(variants).size).toBe(BEAN_SWATCHES.length);
});

test.each([6, 7])("twin puffs remain visible above open headwear %d", async (hat) => {
  const short = await alpha(render({ look: makeLook({ hat }) }));
  const puffs = await alpha(render({ look: makeLook({ hat, hair: 3 }) }));
  expect(puffs.subarray(0, 236 * 40).filter((a, i) => a > 127 && short[i] < 128).length).toBeGreaterThan(200);
});

test.each([
  { name: "belt over the apron", top: 2, bottom: 10, compare: 0 },
  { name: "jeans versus chinos under the raincoat", top: 8, bottom: 1, compare: 5 },
])("$name is visible at 56 px", async ({ top, bottom, compare }) => {
  const rgb = (choice: number) =>
    sharp(Buffer.from(render({ size: 56, look: makeLook({ top, bottom: choice }) })))
      .removeAlpha()
      .raw()
      .toBuffer();
  const [a, b] = await Promise.all([rgb(bottom), rgb(compare)]);
  // Ignore subtle anti-aliasing differences around the hem.
  let changed = 0;
  for (let i = 0; i < a.length; i += 3) {
    if ([0, 1, 2].some((channel) => Math.abs(a[i + channel] - b[i + channel]) > 10)) changed++;
  }
  expect(changed).toBeGreaterThan(40);
});

test("a belt leaves the hem long, and only long hems cover shoe uppers", () => {
  expect(fitBean(makeLook({ top: 2, bottom: 10 }))).toMatchObject({ belt: true, tuck: false, skirt: false });
  expect(fitBean(makeLook({ top: 7, bottom: 10 }))).toMatchObject({ belt: true, skirt: true });
  expect(fitBean(makeLook({ top: 7, bottom: 3 }))).toMatchObject({ tuck: true, skirt: false });
  expect(fitBean(makeLook({ top: 5, bottom: 2 }))).toMatchObject({ outerwear: true, skirt: true });
});
