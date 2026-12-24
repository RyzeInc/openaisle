/**
 * Page frame for the public site: header, main, footer.
 */

import Link from "next/link";
import { SiteNav, Wordmark } from "./SiteChrome";
import { BarcodeRule } from "./illustrations";
import { DataCredit } from "@/components/find/DataCredit";
import { APP_URL, NAV_LINKS } from "@/lib/site";

export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="landing flex min-h-screen flex-col">
      <SiteNav />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: readonly (readonly [string, string])[];
}) {
  return (
    <div>
      <p className="tag-label text-zinc-500">{title}</p>
      <ul className="mt-4 space-y-3 text-sm">
        {links.map(([label, href]) => (
          <li key={label}>
            <Link href={href} className="text-zinc-700 hover:text-[var(--oa-blue-strong)]">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SiteFooter() {
  return (
    <footer className="bg-[var(--oa-paper-deep)]">
      <div aria-hidden className="shelf-rail" />
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <div className="grid gap-10 sm:grid-cols-[1.6fr_1fr_1fr]">
          <div className="max-w-xs">
            <Wordmark size={30} />
            <p className="mt-4 text-sm leading-relaxed text-zinc-600">
              Every price tag should be public. An open record of grocery prices, added by the people
              who shop there.
            </p>
          </div>
          <FooterColumn title="Explore" links={NAV_LINKS} />
          <FooterColumn
            title="More"
            links={[
              ["Open the app", APP_URL],
              ["Data and photo credits", "/credits"],
            ]}
          />
        </div>

        <div className="mt-12 flex flex-col gap-5 border-t border-black/10 pt-7 sm:flex-row sm:items-center sm:justify-between">
          <DataCredit className="max-w-md" />
          <div className="flex items-center gap-4">
            <BarcodeRule className="h-3.5 w-24 text-zinc-400" />
            <p className="tag-label text-zinc-500">© {new Date().getFullYear()} OpenAisle</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
