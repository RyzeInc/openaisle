/**
 * Adds a store's list of product names, so its receipts are easier to read,
 * and the prices that were on the store's page.
 *
 *   node scripts/add-names.mjs private/catalog/whole-foods-names.json
 *   node scripts/add-names.mjs private/catalog/whole-foods-prices.json --store <id of the store>
 *
 * That's the test data. Add --live for the live data. Names go before prices.
 * Safe to run again. The lists stay in private/, because this repository is
 * public.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const [file, ...flags] = process.argv.slice(2);
const live = flags.includes("--live");
const storeId = flags.includes("--store") ? flags[flags.indexOf("--store") + 1] : undefined;
const list = file ? JSON.parse(readFileSync(file, "utf8")) : null;
if (!list || !!list.observedAt !== !!storeId) {
  console.error("Which list? Names: add-names.mjs <names>.json [--live]. Prices also need --store <id>.");
  process.exit(2);
}

const run = (name, args) =>
  JSON.parse(execFileSync("npx", ["convex", "run", ...(live ? ["--prod"] : []), name, JSON.stringify(args)], { encoding: "utf8" }));
const total = {};
let store;
for (let i = 0; i < list.items.length; i += 100) {
  const items = list.items.slice(i, i + 100).map(({ name, brand, sizeText, upc, price, regularPrice, unit }) =>
    // Blanks are left out, not sent as null.
    Object.fromEntries(Object.entries({ name, brand, sizeText, upc, price, regularPrice, unit }).filter(([, value]) => value != null)),
  );
  const { store: at, ...answer } = storeId
    ? run("knownNames:addPrices", { storeId, observedAt: Date.parse(list.observedAt), items })
    : run("knownNames:add", { chainKey: list.chainKey, names: items });
  store = at;
  for (const [what, n] of Object.entries(answer)) total[what] = (total[what] ?? 0) + n;
}
console.log(
  storeId
    ? `${store}: ${total.added} prices added, ${total.replaced} were there already. ${total.newer} have a newer price, which stays.`
    : `${total.added} names added, ${total.barcodes} got a barcode, ${total.kept} were there already`,
);
