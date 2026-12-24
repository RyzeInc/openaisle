import type { Metadata } from "next";
import { SiteShell } from "@/components/landing/SiteShell";

export const metadata: Metadata = {
  title: "Credits",
  description: "The open data and photographs OpenAisle borrows, and their licences.",
};

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="text-link">
      {children}
    </a>
  );
}

const PHOTOS: [string, string, string][] = [
  ["Two shoppers comparing shelves", "Ninthgrid on Unsplash", "https://unsplash.com/photos/Hy4l4WV2vPc"],
  ["Cooking at home", "Brooke Lark on Unsplash", "https://unsplash.com/photos/UX87Pz74ukY"],
  ["Shopper with a mobility cart", "Amigo Mobility on Unsplash", "https://unsplash.com/photos/xnWM1LwY75s"],
  ["Farmers market", "Jason Ng on Unsplash", "https://unsplash.com/photos/yGTdnZ_QWog"],
  ["Grapes on a market stand", "Lisa Summerour on Unsplash", "https://unsplash.com/photos/Q7SXvaHyBAs"],
  ["Grapes sorted by color", "Shalev Cohen on Unsplash", "https://unsplash.com/photos/ohteTS9PS1w"],
  ["Produce with shelf tags", "Dillon Kydd on Unsplash", "https://unsplash.com/photos/sdGHxl9DZqw"],
  ["Two people at a gourd market", "Land O Lakes on Unsplash", "https://unsplash.com/photos/BlXa_riHlp4"],
];

export default function CreditsPage() {
  return (
    <SiteShell>
      <section className="pt-28 pb-20 lg:pt-36 lg:pb-28">
        <div className="mx-auto max-w-3xl px-5 sm:px-8">
          <h1 className="display text-5xl sm:text-6xl">Credit where it&rsquo;s due.</h1>

          <h2 className="display mt-14 text-3xl">Open data</h2>
          <div className="mt-5 space-y-5 leading-relaxed text-zinc-800">
            <p>
              Product names, brands, sizes and many product photos come from{" "}
              <Out href="https://world.openfoodfacts.org">Open Food Facts</Out> and its sister
              projects for beauty, pet food and other products. The data is available under the{" "}
              <Out href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License</Out>{" "}
              and the photos under{" "}
              <Out href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA</Out>. It is
              built by volunteers, and you can add to it too.
            </p>
            <p>
              Store locations come from{" "}
              <Out href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</Out>.
              Map tiles are by <Out href="https://carto.com/attributions">CARTO</Out>.
            </p>
          </div>

          <h2 className="display mt-14 text-3xl">Photographs</h2>
          <ul className="mt-5 divide-y divide-black/10 border-y border-black/10">
            {PHOTOS.map(([what, who, href]) => (
              <li key={href} className="flex flex-col gap-1 py-4 sm:flex-row sm:justify-between sm:gap-6">
                <span className="font-medium">{what}</span>
                <Out href={href}>{who}</Out>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm text-zinc-600">
            These are stock photos. No person or brand shown in them uses or endorses OpenAisle.
          </p>
        </div>
      </section>
    </SiteShell>
  );
}
