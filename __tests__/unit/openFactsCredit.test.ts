import { openFactsCredit } from "@/lib/openPhotos";

const photo = "https://images.openfoodfacts.org/images/products/301/762/042/2003/front_en.jpg";
const ours = "https://example.convex.cloud/api/storage/1";

describe("openFactsCredit", () => {
  it("credits the photo and details, and links to that product", () => {
    expect(openFactsCredit({ upc: "3017620422003", source: "openfoodfacts", imageUrl: ours, imageUrlOriginal: photo })).toEqual({
      what: "Photo and details",
      site: "Open Food Facts",
      href: "https://world.openfoodfacts.org/product/3017620422003",
    });
  });

  it("links to the sister site that lists it", () => {
    const pet = photo.replace("openfoodfacts", "openpetfoodfacts");
    expect(openFactsCredit({ upc: "1", source: "openfoodfacts", imageUrl: pet })).toMatchObject({
      site: "Open Pet Food Facts",
      href: "https://world.openpetfoodfacts.org/product/1",
    });
  });

  it("doesn't credit them for a shopper's photo", () => {
    const product = { upc: "1", imageUrl: ours, imageUrlOriginal: photo, isShopperPhoto: true };
    expect(openFactsCredit(product)).toBeNull();
    expect(openFactsCredit({ ...product, source: "openfoodfacts" })?.what).toBe("Details");
  });

  it("says nothing about products that didn't come from them", () => {
    expect(openFactsCredit({ upc: "1", source: "manual", imageUrl: ours })).toBeNull();
    expect(openFactsCredit({ upc: "1", source: "upcitemdb" })).toBeNull();
  });

  it("links to the front page when there's no photo to tell which site", () => {
    expect(openFactsCredit({ upc: "1", source: "openfoodfacts" })?.href).toBe("https://world.openfoodfacts.org");
  });
});
