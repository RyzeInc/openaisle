/**
 * Exports the example shoppers on the public site from the app's avatar art.
 * Bundle it first, since it uses the "@/" import alias:
 *
 *   npx esbuild scripts/render-scouts.tsx --bundle --platform=node --packages=external \
 *     --jsx=automatic --alias:@=. --outfile=node_modules/.cache/render-scouts.cjs
 *   node node_modules/.cache/render-scouts.cjs
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";

import { BeanAvatar } from "../components/gamification/BeanAvatar";
import { makeLook } from "../lib/beanAvatar";

const SCOUTS = {
  corner_lot: makeLook({ top: 1, hat: 1, shoes: 1, left: 1 }),
  quietmaple: makeLook({ body: 4, hair: 2, top: 1, shoes: 2, left: 2, mouth: 1 }, { top: 3, hair: 4, shoes: 3 }),
  tworowsback: makeLook({ hat: 1, top: 3, bottom: 1, shoes: 2, right: 1, face: 1 }, { top: 2 }),
  aisle_nine: makeLook({ hair: 9, glasses: 1, top: 8, bottom: 5, shoes: 3, left: 10 }, { top: 6, bottom: 1, shoes: 6 }),
};

async function main() {
  for (const [name, look] of Object.entries(SCOUTS)) {
    const svg = renderToStaticMarkup(<BeanAvatar look={look} badge size={960} />);
    await sharp(Buffer.from(svg)).resize(320, 320).webp({ quality: 88 }).toFile(`public/scouts/${name}.webp`);
  }
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
