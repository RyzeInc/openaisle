import { openFactsCredit, type CreditedProduct } from "@/lib/openPhotos";

/**
 * Attribution for the open data we reuse. In full in the public site's footer
 * and on /credits, which Profile links to. A product's own page has the short
 * line below. The licences ask for credit but not on every screen.
 */

function Source({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="underline underline-offset-2 hover:no-underline"
    >
      {children}
    </a>
  );
}

export function DataCredit({ className = "" }: { className?: string }) {
  return (
    <p className={`text-xs leading-relaxed text-zinc-600 ${className}`}>
      Product data from <Source href="https://world.openfoodfacts.org">Open Food Facts</Source>{" "}
      and its pet food, beauty and household databases, under the{" "}
      <Source href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License</Source>,
      product photos under{" "}
      <Source href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA</Source>. Store
      locations ©{" "}
      <Source href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</Source>.
    </p>
  );
}

/** One line on a product's page, only when Open Food Facts supplied something. */
export function ProductCredit({ product, className = "" }: { product: CreditedProduct; className?: string }) {
  const credit = openFactsCredit(product);
  if (!credit) return null;
  return (
    <p className={`text-xs text-zinc-500 ${className}`}>
      {credit.what}: <Source href={credit.href}>{credit.site}</Source>
    </p>
  );
}
