/** Names from a store's list, matched to receipts before anyone has the barcode. */
import { certainNames, isSameItem, knownAt, knownUpc, standInFor } from "@/lib/knownNames";
import { nameKey } from "@/lib/productNames";
import { scoreProduct } from "@/lib/receipt/matchScore";
import { matchReceiptItem } from "@/lib/receipt/productMatcher";
import type { ReceiptItem } from "@/lib/receipt/types";

const beans = { name: "Organic Red Kidney Beans", brand: "365 by Whole Foods Market", sizeText: "15.5oz" };
const carrots = { name: "Organic Carrots", sizeText: "1lb" };

const line = (rawText: string, productName: string, brand?: string) =>
  ({ id: "1", rawText, productName, brand, quantity: 1, totalPrice: 1, flags: {}, matchedProduct: null }) as unknown as ReceiptItem;

describe("matching a receipt to names without a barcode", () => {
  const asked: string[] = [];
  beforeEach(() => {
    asked.length = 0;
    global.fetch = jest.fn(async (url: string) => {
      asked.push(url);
      const products = String(url).startsWith("/api/products?") ? [beans, carrots].map((p) => ({ ...p, upc: nameKey(p), fromList: true })) : [];
      return { ok: true, status: 200, json: async () => ({ products, hits: [] }) } as Response;
    }) as unknown as typeof fetch;
  });

  it("links the store's own brand", async () => {
    const match = await matchReceiptItem(line("365 OG RD KDNY BNS", "Organic Red Kidney Beans", "365"), undefined, "Whole Foods Market");
    expect(match).toMatchObject({ matchedProduct: { name: beans.name, upc: nameKey(beans) }, matchConfidence: "high" });
  });

  it("links loose produce, but asks the shopper to check it", async () => {
    const match = await matchReceiptItem(line("OG CARROT", "Organic Carrot"), undefined, "Whole Foods Market");
    expect(match).toMatchObject({ matchedProduct: { name: "Organic Carrots" }, matchConfidence: "medium" });
  });

  it("says which store the receipt is from", async () => {
    await matchReceiptItem(line("OG CARROT", "Organic Carrot"), undefined, "Whole Foods Market");
    expect(asked[0]).toContain("chain=wholefoods");
  });

  it("never links 365 at another store", async () => {
    const match = await matchReceiptItem(line("OG RD KDNY BNS", "Organic Red Kidney Beans"), undefined, "Publix");
    expect(match.matchedProduct?.name).not.toBe(beans.name);
  });
});

describe("how sure a name has to be", () => {
  const wfm = "365 by Whole Foods Market";
  const list = [
    { name: "Organic Beef Broth", brand: wfm, sizeText: "32 fl oz" },
    { name: "Organic Celery Hearts", sizeText: "16 oz" },
    { name: "Organic Celery Bunch" },
    { name: "Organic Peanut Butter", brand: wfm, sizeText: "16 oz" },
    { name: "Organic Peanut Butter", brand: wfm, sizeText: "28 oz" },
    { name: "2% Greek Yogurt", brand: "Fage", sizeText: "32 oz" },
    { name: "5% Greek Yogurt", brand: "Fage", sizeText: "32 oz" },
    { name: "Organic Carrots", sizeText: "1 lb" },
  ];
  const link = (productName: string, brand?: string, sizeText?: string) =>
    [...certainNames({ productName, brand, sizeText }, list)].map((p) => [p.name, p.sizeText].filter(Boolean).join(" "));

  // A real receipt's chicken broth was once taken for the beef broth.
  it.each([
    ["Organic Chicken Broth", wfm],
    ["Organic Broth", wfm],
    ["Greek Yogurt", "Fage"],
    ["Organic Peanut Butter", wfm],
    ["Organic Beef Broth", "Pacific Foods"],
    ["Celery", undefined],
  ])("%s isn't settled by the list", (name, brand) => {
    expect(link(name, brand)).toEqual([]);
  });

  it("settles what agrees in every word", () => {
    expect(link("Organic Celery Bunch")).toEqual(["Organic Celery Bunch"]);
    expect(link("Organic Beef Broth", "365")).toEqual(["Organic Beef Broth 32 fl oz"]);
    expect(link("Greek Yogurt 2%", "Fage")).toEqual(["2% Greek Yogurt 32 oz"]);
  });

  it("uses the size when the receipt prints it", () => {
    expect(link("Organic Peanut Butter", wfm, "28 OZ")).toEqual(["Organic Peanut Butter 28 oz"]);
    expect(link("Organic Carrot", undefined, "2 lb")).toEqual([]);
    expect(link("Organic Carrot", undefined, "16 oz")).toEqual(["Organic Carrots 1 lb"]);
  });
});

it("never takes beef for chicken, on the list or off it", () => {
  const line = { productName: "Organic Chicken Broth", brand: "365" };
  expect(scoreProduct(line, { name: "Organic Beef Broth", brand: "365 by Whole Foods Market" })).toBeLessThan(0.65);
  expect(scoreProduct(line, { name: "Organic Chicken Broth", brand: "365 by Whole Foods Market" })).toBeGreaterThan(0.8);
});

describe("where a name counts", () => {
  it("keeps unbranded names to their own store", () => {
    expect(knownAt({ chainKey: "wholefoods" }, "wholefoods")).toBe(true);
    expect(knownAt({ chainKey: "wholefoods" }, "publix")).toBe(false);
    expect(knownAt({ chainKey: "wholefoods" })).toBe(false);
    expect(knownAt({ chainKey: "wholefoods", brand: "Fage" }, "publix")).toBe(true);
  });
});

describe("getting a barcode later", () => {
  const key = nameKey(beans);
  it("uses it once there is one", () => {
    expect(knownUpc({ key })).toBe(key);
    expect(knownUpc({ key, upc: "0099482400000" })).toBe("0099482400000");
  });

  it("takes over from the name, and only from a name", () => {
    expect(standInFor({ upc: "0099482400000", replacedUpc: key })).toBe(key);
    expect(standInFor({ upc: "0099482400000", replacedUpc: "0099482411111" })).toBeNull();
    expect(standInFor({ upc: nameKey(carrots), replacedUpc: key })).toBeNull();
    expect(standInFor({ upc: "0099482400000" })).toBeNull();
  });

  it("isn't given the barcode of something else", () => {
    expect(isSameItem(beans, { name: "Organic Kidney Beans, Red", brand: "365 Everyday Value" })).toBe(true);
    expect(isSameItem(beans, { name: "Organic Black Beans", brand: "365 by Whole Foods Market" })).toBe(false);
    expect(isSameItem(beans, { name: "Organic Red Kidney Beans", brand: "Eden" })).toBe(false);
    expect(isSameItem(beans, {})).toBe(false);
  });
});
