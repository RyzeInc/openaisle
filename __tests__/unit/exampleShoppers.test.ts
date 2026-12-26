import { existsSync } from "node:fs";
import { join } from "node:path";

import { ADJECTIVES, isReservedScreenName, NOUNS, SUFFIXES } from "@/convex/usernames";
import { EXAMPLE_SHOPPERS, shopperImage } from "@/lib/exampleShoppers";

test.each(EXAMPLE_SHOPPERS)("%s is a name the app could generate, with a picture", (name) => {
  const [adjective, noun, suffix, ...rest] = name.split(" ");
  expect(ADJECTIVES).toContain(adjective);
  expect(NOUNS).toContain(noun);
  expect(SUFFIXES).toContain(suffix);
  expect(rest).toEqual([]);
  expect(isReservedScreenName(name)).toBe(false);
  expect(existsSync(join(process.cwd(), "public", shopperImage(name)))).toBe(true);
});
