import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";

import { BeanAvatar } from "@/components/gamification/BeanAvatar";
import { HAND_POSES } from "@/components/gamification/bean/handPoses";
import { beanCrop, BEAN_RIG, FULL_VIEW } from "@/components/gamification/bean/rig";
import { BEAN_DYE_SLOTS, BEAN_SLOTS, BEAN_SWATCHES, hasFixedColor, type BeanSlot } from "@/lib/beanAvatar";
import { BEAN_ASSETS, type BeanAsset } from "@/lib/beanReferences";
import { thumbnail } from "./thumbnail";

const destination = "out/bean-references";
const references = BEAN_ASSETS.filter((item) => item.reference);

type Anchor = keyof typeof BEAN_RIG;
const anchors: Record<BeanSlot, readonly Anchor[]> = {
  top: ["body", "nearArmRoot", "farArmRoot", "farStrap", "nearStrap", "neckline", "nearArm", "farArm", "waist"],
  bottom: ["waist", "body"],
  hair: ["crownContour", "nearEye", "farEye"],
  face: ["faceOrigin", "nearEye", "farEye", "mouth"],
  eyes: ["nearEye", "farEye"],
  body: ["body", "origin", "nearArm", "farArm", "bareNearFoot", "bareFarFoot"],
  beard: ["mouth"],
  mouth: ["mouth"],
  hat: ["crownContour", "nearEye", "farEye"],
  right: ["farArmRoot", "heldFarArm", "heldFarForearm"],
  left: ["nearArmRoot", "heldNearArm"],
  shoes: ["farFoot", "nearFoot", "ground"],
  glasses: ["nearEye", "farEye"],
};

function attachmentPoints(slot: BeanSlot, choice: number): readonly Anchor[] {
  if (slot === "left" && choice === 1) return ["toteTransform"];
  return anchors[slot];
}

function requiredAnchors({ slot, choice, solo: { look } }: BeanAsset) {
  if (slot === "background") return [];
  if (slot !== "outfit") return attachmentPoints(slot, choice);
  const slots = BEAN_SLOTS.filter((key) => look[key] || ["body", "eyes", "mouth"].includes(key));
  return [...new Set(slots.flatMap((key) => attachmentPoints(key, look[key])))];
}

function source({ slot, choice }: BeanAsset) {
  if (slot === "outfit") return "lib/beanAvatar.ts";
  if (slot === "background" && choice !== 1) return "components/gamification/BeanBackdrop.tsx";
  const original =
    slot === "background" ||
    (choice === 0 && ["body", "eyes", "mouth"].includes(slot)) ||
    (choice === 1 && ["hat", "left", "shoes", "glasses"].includes(slot));
  const moduleName = original
    ? "original"
    : ["top", "bottom"].includes(slot)
      ? "garments"
      : ["left", "right", "shoes"].includes(slot)
        ? "accessories"
        : "features";
  return `components/gamification/bean/${moduleName}.tsx`;
}

async function exportReference(item: BeanAsset) {
  const { slot, choice, id, name } = item;
  const paths = {
    artwork: `${id}/artwork.svg`,
    solo: `${id}/solo.svg`,
    equipped: `${id}/equipped.svg`,
    stress: `${id}/stress.svg`,
  };
  await mkdir(path.join(destination, id), { recursive: true });
  for (const key of Object.keys(paths) as (keyof typeof paths)[]) {
    const data = key === "artwork" ? item.solo : item[key];
    const isolated = key === "artwork" && slot !== "outfit" ? slot : undefined;
    const svg = renderToStaticMarkup(<BeanAvatar {...data} size={708} isolated={isolated} label={name} />, {
      identifierPrefix: `${id}-${key}-`,
    });
    await writeFile(path.join(destination, paths[key]), svg + "\n");
  }
  return {
    ...item,
    source: source(item),
    paths,
    anchors: requiredAnchors(item),
    handPose: slot === "right" || slot === "left" ? (HAND_POSES[slot][choice] ?? undefined) : undefined,
    crop: slot === "outfit" || slot === "background" ? FULL_VIEW : (beanCrop(slot, choice) ?? FULL_VIEW),
    dyes:
      slot === "outfit"
        ? BEAN_DYE_SLOTS.filter((key) => item.solo.look[key] && !hasFixedColor(key, item.solo.look[key]))
        : BEAN_DYE_SLOTS.filter((key) => key === slot && !hasFixedColor(key, choice)),
  };
}

// Use gallery thumbnails for details and the exported vectors for full outfits.
async function sheet(
  items: BeanAsset[],
  variant: "equipped" | "artwork" | "stress",
  columns: number,
  width: number,
  file: string,
) {
  const rowHeight = width + 32;
  const overlays: sharp.OverlayOptions[] = [];
  for (const [i, item] of items.entries()) {
    const left = (i % columns) * width;
    const top = Math.floor(i / columns) * rowHeight;
    const label = renderToStaticMarkup(
      <svg xmlns="http://www.w3.org/2000/svg" width={width} height={32}>
        <text
          x={width / 2}
          y={15}
          fontFamily="sans-serif"
          fontSize={width > 200 ? 16 : 13}
          fontWeight={600}
          textAnchor="middle"
          fill="#243f31"
        >
          {item.name}
        </text>
      </svg>,
    );
    const inset = variant === "artwork" ? 20 : 4;
    const size = width - 2 * inset;
    const image =
      variant === "artwork"
        ? thumbnail(item, size)
        : sharp(path.join(destination, item.id, variant + ".svg")).resize(size, size);
    overlays.push({
      left: left + inset,
      top: top + inset,
      input: await image.png().toBuffer(),
    });
    overlays.push({ left, top: top + width, input: Buffer.from(label) });
  }
  await sharp({
    create: {
      width: columns * width,
      height: Math.ceil(items.length / columns) * rowHeight,
      channels: 3,
      background: "#faf6eb",
    },
  })
    .composite(overlays)
    .png()
    .toFile(path.join(destination, file));
}

async function main() {
  const items = [];
  for (const asset of references) items.push(await exportReference(asset));
  const manifest = { version: 3, viewBox: FULL_VIEW, rig: BEAN_RIG, palette: BEAN_SWATCHES, items };
  await writeFile(path.join(destination, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  await sheet(references, "artwork", 9, 154, "artwork.png");
  await sheet(references, "equipped", 9, 154, "equipped.png");
  await sheet(references, "stress", 9, 154, "stress.png");
  await sheet(
    references.filter((item) => item.pilot),
    "equipped",
    5,
    284,
    "pilots.png",
  );
  console.log(`Exported ${items.length} references to ${destination}/manifest.json`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
