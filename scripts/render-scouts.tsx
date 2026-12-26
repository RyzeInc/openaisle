/**
 * Exports the example shoppers on the public site from the app's avatar art.
 * Browsers and the image CDN cache by file name, so rename a shopper (or its
 * file) when the art changes.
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
import { BEAN_BACKGROUNDS, makeLook, type BeanBackground, type BeanLook } from "../lib/beanAvatar";
import { EXAMPLE_SHOPPERS, shopperImage, type ShopperName } from "../lib/exampleShoppers";

const SCOUTS: Record<ShopperName, [BeanBackground, BeanLook]> = {
  "Sunny Finch Scoop": ["Market stall", makeLook({ top: 1, hat: 1, shoes: 1, left: 1 })],
  "Mellow Maple Sprout": ["Butter", makeLook({ body: 4, hair: 2, top: 1, shoes: 2, left: 2, mouth: 1 }, { top: 3, hair: 4, shoes: 3 })],
  "Brave Fox Stride": ["Beach day", makeLook({ hat: 1, top: 3, bottom: 1, shoes: 2, right: 1, face: 1 }, { top: 2 })],
  "Curious Owl Spark": ["Lavender", makeLook({ hair: 9, glasses: 1, top: 8, bottom: 5, shoes: 3, left: 10 }, { top: 6, bottom: 1, shoes: 6 })],
};

async function main() {
  for (const name of EXAMPLE_SHOPPERS) {
    const [background, look] = SCOUTS[name];
    const art = <BeanAvatar look={look} background={BEAN_BACKGROUNDS.indexOf(background)} size={960} />;
    await sharp(Buffer.from(renderToStaticMarkup(art)))
      .resize(320, 320)
      .webp({ quality: 88 })
      .toFile(`public${shopperImage(name)}`);
  }
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
