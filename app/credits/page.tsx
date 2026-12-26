import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";

export const metadata: Metadata = {
  title: "Credits",
  description: "The open data and photographs OpenAisle borrows, and their licences.",
};

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-4">
      {children}
    </a>
  );
}

const PHOTOS: [string, string, string][] = [
  ["A shopper with a full basket", "Tara Clark", "https://unsplash.com/photos/Gk8LG7dsHWA"],
  ["Two shoppers comparing shelves", "Ninthgrid", "https://unsplash.com/photos/Hy4l4WV2vPc"],
  ["A handwritten shopping list", "Torbjørn Helgesen", "https://unsplash.com/photos/C4FbCe4L_pw"],
  ["A shopper picking produce", "ANYA RICHTER", "https://unsplash.com/photos/dT3KPJ2bg7M"],
  ["Paper bags of groceries", "Maria Lin Kim", "https://unsplash.com/photos/8RaUEd8zD-U"],
  ["A busy farmers market", "Jason Ng", "https://unsplash.com/photos/yGTdnZ_QWog"],
  ["Purple grapes in baskets", "Jeffrey Betts", "https://unsplash.com/photos/bWrLr3PSQxY"],
  ["A handwritten squash sign", "Bovia & Co. Photography", "https://unsplash.com/photos/pQ0_zUzlHs8"],
];

export default function CreditsPage() {
  return (
    <SiteShell>
      <section className="site-wrap pt-[38px] pb-[clamp(56px,7vw,92px)]">
        <div className="max-w-3xl">
          <h1 className="site-head site-h1">Credit where it’s due</h1>

          <h2 className="site-head mt-14 text-[32px]">Open data</h2>
          <div className="mt-5 space-y-5">
            <p>
              Product names, brands, sizes and many product photos come from{" "}
              <Out href="https://world.openfoodfacts.org">Open Food Facts</Out> and its sister
              projects for beauty, pet food and other products. The data is available under the{" "}
              <Out href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License</Out>{" "}
              and the photos under{" "}
              <Out href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA</Out>. It is
              built by volunteers, and you can add to it too. When they don’t list a barcode, we ask{" "}
              <Out href="https://www.upcitemdb.com">UPCitemdb</Out> for its name.
            </p>
            <p>
              Store locations and map data come from{" "}
              <Out href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</Out>.
              The map comes from{" "}
              <Out href="https://openfreemap.org">OpenFreeMap</Out>, built on{" "}
              <Out href="https://www.openmaptiles.org/">OpenMapTiles</Out>, in colors adapted from{" "}
              <Out href="https://github.com/maputnik/osm-liberty">OSM Liberty</Out>.
            </p>
          </div>

          <h2 className="site-head mt-14 text-[32px]">Photographs</h2>
          <ul className="mt-5 divide-y divide-oa-rule border-y border-oa-rule">
            {PHOTOS.map(([what, who, href]) => (
              <li key={href} className="flex flex-col gap-1 py-4 sm:flex-row sm:justify-between sm:gap-6">
                <span className="font-medium">{what}</span>
                <Out href={href}>{who} on Unsplash</Out>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-base text-oa-soft">
            These are stock photos. No person or brand shown in them uses or endorses OpenAisle.
          </p>
        </div>
      </section>
    </SiteShell>
  );
}
