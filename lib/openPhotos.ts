/**
 * Photos from Open Food Facts and its sister sites. They're CC BY-SA, so a copy
 * may be kept as long as its source is credited. Shops' photos may not.
 */
const HOSTS = /^images\.open(?:food|petfood|beauty|products)facts\.org$/;

export function isOpenPhoto(url?: string | null): boolean {
  if (!url) return false;
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" && HOSTS.test(hostname);
  } catch {
    return false;
  }
}

export interface CreditedProduct {
  upc?: string;
  source?: string;
  imageUrl?: string | null;
  imageUrlOriginal?: string;
  isShopperPhoto?: boolean;
}

const SITES: Record<string, string> = {
  openfoodfacts: "Open Food Facts",
  openpetfoodfacts: "Open Pet Food Facts",
  openbeautyfacts: "Open Beauty Facts",
  openproductsfacts: "Open Products Facts",
};

/** What to credit on a product's page, or null when none of it came from them. */
export function openFactsCredit(product: CreditedProduct): { what: string; site: string; href: string } | null {
  const theirPhoto = [product.imageUrl, product.imageUrlOriginal].find(isOpenPhoto);
  const showsTheirPhoto = !!theirPhoto && !!product.imageUrl && !product.isShopperPhoto;
  const theirDetails = product.source === "openfoodfacts";
  if (!showsTheirPhoto && !theirDetails) return null;
  // The photo's address says which of the sites lists it. Without one, their
  // front page: a guess could open a missing page.
  const section = theirPhoto ? new URL(theirPhoto).hostname.split(".")[1] : "openfoodfacts";
  return {
    what: showsTheirPhoto ? (theirDetails ? "Photo and details" : "Photo") : "Details",
    site: SITES[section],
    href: `https://world.${section}.org${theirPhoto && product.upc ? `/product/${encodeURIComponent(product.upc)}` : ""}`,
  };
}
