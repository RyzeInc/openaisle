/**
 * The made-up shoppers on the public pages. Their names follow the pattern real
 * members get from convex/usernames.ts. Their pictures are drawn from the app's
 * avatars by scripts/render-scouts.tsx.
 */

export const EXAMPLE_SHOPPERS = [
  "Sunny Finch Scoop",
  "Mellow Maple Sprout",
  "Brave Fox Stride",
  "Curious Owl Spark",
] as const;

export type ShopperName = (typeof EXAMPLE_SHOPPERS)[number];

export function shopperImage(name: ShopperName) {
  return `/scouts/${name.toLowerCase().replaceAll(" ", "-")}-v2.webp`;
}
