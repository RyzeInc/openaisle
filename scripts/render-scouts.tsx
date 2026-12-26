/**
 * Exports the example shoppers and badges on the public site from the app's art.
 * Bundle it first, since it uses the "@/" import alias:
 *
 *   npx esbuild scripts/render-scouts.tsx --bundle --platform=node --packages=external \
 *     --jsx=automatic --alias:@=. --outfile=node_modules/.cache/render-scouts.cjs
 *   node node_modules/.cache/render-scouts.cjs
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";

import { BadgeArt } from "../components/gamification/BadgeArt";
import { BeanAvatar } from "../components/gamification/BeanAvatar";
import { BEAN_BACKGROUNDS, makeLook, type BeanBackground, type BeanLook } from "../lib/beanAvatar";

const SCOUTS: Record<string, [BeanBackground, BeanLook]> = {
  corner_lot: ["Market stall", makeLook({ top: 1, hat: 1, shoes: 1, left: 1 })],
  quietmaple: ["Butter", makeLook({ body: 4, hair: 2, top: 1, shoes: 2, left: 2, mouth: 1 }, { top: 3, hair: 4, shoes: 3 })],
  tworowsback: ["Beach day", makeLook({ hat: 1, top: 3, bottom: 1, shoes: 2, right: 1, face: 1 }, { top: 2 })],
  aisle_nine: ["Lavender", makeLook({ hair: 9, glasses: 1, top: 8, bottom: 5, shoes: 3, left: 10 }, { top: 6, bottom: 1, shoes: 6 })],
};

const BADGES = ["first_scan", "streak_starter", "multi_store", "price_pioneer"];

async function save(name: string, art: React.ReactElement) {
  await sharp(Buffer.from(renderToStaticMarkup(art))).resize(320, 320).webp({ quality: 88 }).toFile(`public/scouts/${name}.webp`);
}

async function main() {
  for (const [name, [background, look]] of Object.entries(SCOUTS)) {
    await save(name, <BeanAvatar look={look} background={BEAN_BACKGROUNDS.indexOf(background)} size={960} />);
  }
  for (const slug of BADGES) await save(slug, <BadgeArt slug={slug} size={960} title="" />);
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
