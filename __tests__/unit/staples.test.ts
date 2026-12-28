/** The everyday items, checked against the kind of names real products have. */
import { readFileSync } from "node:fs";
import { costOf } from "@/lib/basket/compareStores";
import { STAPLES } from "@/lib/basket/staples";
import { SUGGESTIONS, readAmount, readWanted, stapleFor } from "@/lib/basket/wanted";

describe("the list itself", () => {
  it("has about 200 items, each of them once", () => {
    const names = STAPLES.map((s) => s.name.toLowerCase());
    expect(names.length).toBeGreaterThanOrEqual(200);
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(STAPLES.map((s) => s.name))("%s is known by its own name", (name) => {
    expect(stapleFor(name)).toBe(name);
    expect(readWanted(name).fits({ name, productType: STAPLES.find((s) => s.name === name)!.section })).toBe(true);
  });

  it("knows everything it suggests", () => {
    for (const name of SUGGESTIONS) expect(stapleFor(name)).toBe(name);
  });

  // iPhones before iOS 16.4 can't read one, and the page it's in never opens.
  it.each(["staples", "wanted", "compareStores"])("%s.ts has no lookbehind", (file) => {
    expect(readFileSync(`lib/basket/${file}.ts`, "utf8")).not.toMatch(/\(\?<[=!]/);
  });
});

describe("what a product is", () => {
  it.each([
    ["Organic Baby Spinach, 5 oz", "Spinach"],
    ["Garlic, 1 Each", "Garlic"],
    ["Large Mango", "Mangoes"],
    ["Hass Avocados 4 ct", "Avocados"],
    ["Low Sodium Chicken Broth 32 fl oz", "Chicken broth"],
    ["Light Brown Sugar 2 lb", "Brown sugar"],
    ["Granulated Sugar 4 lb", "Sugar"],
    ["All Purpose Flour 5 lb", "Flour"],
    ["Unsweetened Almond Milk Half Gallon", "Almond milk"],
    ["Whole Milk Gallon", "Milk"],
    ["Semi-Sweet Chocolate Chips 12 oz", "Chocolate chips"],
    ["Classic Potato Chips 8 oz", "Potato chips"],
    ["Uncured Turkey Bacon 12 oz", "Turkey bacon"],
    ["Raspberry Preserves 18 oz", "Jelly"],
    ["Greek Yogurt Nonfat Plain 32 oz", "Greek yogurt"],
    ["Dawn Ultra Liquid Dish Soap", "Dish soap"],
  ])("%s is %s", (product, item) => {
    expect(stapleFor(product)).toBe(item);
  });

  // Each of these was once counted as the item beside it.
  it.each([
    ["Pickled Garlic Sriracha", "garlic"],
    ["Honey Cinnamon Crackers", "honey"],
    ["Super Orange Vitamin C Packets", "oranges"],
    ["Frozen Vegetable Samosas", "frozen vegetables"],
    ["Dried Kiwi", "kiwi"],
    ["Lime Tostadas", "limes"],
    ["Moong Flour (Green Bean Flour)", "green beans"],
    ["Popcorn Salt", "popcorn"],
    ["Peanut Butter Cups", "peanut butter"],
    ["Rice Krispies Cereal", "rice"],
    ["Banana Bread", "bananas"],
  ])("%s isn't %s", (product, item) => {
    expect(readWanted(item).fits({ name: product })).toBe(false);
  });

  it("counts brown rice as rice, but not the other way round", () => {
    expect(readWanted("rice").fits({ name: "Long Grain Brown Rice 2 lb" })).toBe(true);
    expect(readWanted("brown rice").fits({ name: "Long Grain White Rice 2 lb" })).toBe(false);
  });
});

describe("pet food and beauty", () => {
  it("finds dog food and shampoo where they're kept", () => {
    expect(readWanted("dog food").fits({ name: "Chicken and Rice Dog Food", productType: "petfood" })).toBe(true);
    expect(readWanted("shampoo").fits({ name: "Daily Moisture Shampoo", productType: "beauty" })).toBe(true);
  });

  it("never puts pet food or lotion in with groceries", () => {
    expect(readWanted("salmon").fits({ name: "Salmon", productType: "petfood" })).toBe(false);
    expect(readWanted("chicken breast").fits({ name: "Chicken Breast", productType: "petfood" })).toBe(false);
    expect(readWanted("honey").fits({ name: "Honey", productType: "beauty" })).toBe(false);
  });
});

describe("how much of it there is", () => {
  it("reads a case of cans as every can", () => {
    expect(readAmount("Cola 12ct 12oz", "fl_oz")?.size).toBe(144);
    expect(costOf({ priceCents: 699, observedAt: 0 }, { name: "Cola 12ct 12oz" }, readWanted("soda").amount)).toEqual({ costCents: 699, sameAmount: true });
  });

  it("reads gallons in words", () => {
    expect(readAmount("Whole Milk Half Gal")).toEqual({ size: 0.5, unit: "gal" });
    expect(readAmount("Whole Milk Gallon")).toEqual({ size: 1, unit: "gal" });
  });

  // A 4-pack was once priced as a single avocado.
  it("splits a multi-pack when it's compared one at a time", () => {
    const one = readWanted("avocados").amount;
    const tag = { priceCents: 400, observedAt: 0 };
    expect(costOf(tag, { name: "Hass Avocados 4 ct" }, one)).toEqual({ costCents: 100, sameAmount: false });
    expect(costOf(tag, { name: "Hass Avocado" }, one)).toEqual({ costCents: 400, sameAmount: true });
    expect(costOf(tag, { name: "Bag of Avocados" }, one)).toMatchObject({ sameAmount: false });
  });
});
