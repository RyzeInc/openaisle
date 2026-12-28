import { canonicalBrand } from "@/lib/brands";
import { searchTextFor, tidyBrand } from "@/convex/lib/catalog";

describe("one name per brand", () => {
  it.each([
    "365",
    "365 Everyday Value",
    "365 Whole Foods Market",
    "365 by Whole Foods Market",
    "365 By Whole Foods",
    "365 Organic",
    "365,Whole Foods Market",
    "Whole Foods 365",
    "Whole Foods Market 365 Everyday Value",
    "365 everyday value, whole foods market",
  ])("calls %s 365 by Whole Foods Market", (written) => {
    expect(canonicalBrand(written)).toBe("365 by Whole Foods Market");
  });

  it.each([
    ["Whole Foods", "Whole Foods Market"],
    ["Good and Gather", "Good & Gather"],
    ["TRADER JOES", "Trader Joe's"],
    ["Trader Joe's", "Trader Joe's"],
    ["Kirkland", "Kirkland Signature"],
    ["Publix Super Markets, Inc.", "Publix"],
    ["Alani", "Alani Nu"],
  ])("calls %s %s", (written, name) => expect(canonicalBrand(written)).toBe(name));

  it.each(["Simple Truth Organic", "Hill's Science Diet", "365 Skincare", "Trader Joe's Joe-Joe's", "Publix GreenWise", "Oreo"])("leaves %s alone", (brand) =>
    expect(canonicalBrand(brand)).toBe(brand),
  );

  it("has nothing to say about no brand", () => {
    expect(canonicalBrand("  ")).toBeUndefined();
    expect(canonicalBrand(null)).toBeUndefined();
  });

  it("remembers how it was written, and still finds it that way", () => {
    const first = tidyBrand({ brand: "365 Everyday Value" });
    expect(first).toEqual({ brand: "365 by Whole Foods Market", brandAsListed: "365 Everyday Value" });
    expect(tidyBrand(first)).toEqual(first);
    expect(tidyBrand({ brand: "Oreo" })).toEqual({ brand: "Oreo", brandAsListed: undefined });
    expect(searchTextFor({ name: "Pasta", upc: "0099482400000", ...first })).toContain("365 Everyday Value");
  });
});
