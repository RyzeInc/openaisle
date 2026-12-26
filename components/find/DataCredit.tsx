/**
 * Attribution for the open data we reuse. The Open Database License asks for
 * this wherever the data is shown, so keep it on any screen with product
 * names, product photos or store locations.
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
