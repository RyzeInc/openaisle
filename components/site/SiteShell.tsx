/**
 * Page frame for the public site.
 */

import Link from "next/link";
import { DataCredit } from "@/components/find/DataCredit";
import { APP_URL, NAV_LINKS } from "@/lib/site";
import { AccountLink } from "./AccountLink";
import { siteFonts } from "./fonts";
import "./site.css";

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`font-head text-[25px] font-semibold tracking-[-0.02em] ${className}`}>
      OpenAisle
    </Link>
  );
}

export function NavLinks({ wide = true }: { wide?: boolean }) {
  return NAV_LINKS.map(({ label, href, phoneLabel, wideOnly }) => (
    <li
      key={href}
      className={
        wideOnly ? (wide ? "hidden min-[1001px]:block" : "hidden") : phoneLabel ? "" : "hidden min-[761px]:block"
      }
    >
      <Link href={href} className="py-2 hover:underline">
        {phoneLabel && phoneLabel !== label ? (
          <>
            <span className="min-[761px]:hidden">{phoneLabel}</span>
            <span className="hidden min-[761px]:inline">{label}</span>
          </>
        ) : (
          label
        )}
      </Link>
    </li>
  ));
}

function SiteHeader({ light }: { light: boolean }) {
  return (
    <header className="site-wrap flex items-center justify-between gap-5 py-3.5 text-base font-medium min-[761px]:py-[22px] min-[761px]:text-[17px]">
      <Wordmark />
      <nav aria-label="Main">
        <ul className="flex items-center gap-[18px] min-[761px]:gap-[26px]">
          <NavLinks />
          <li className="hidden min-[761px]:block">
            <Link
              href={APP_URL}
              className={`site-btn !min-h-11 !px-[18px] !text-[17px] ${
                light ? "bg-white text-oa-plum" : "bg-oa-plum text-white"
              }`}
            >
              Add a price
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}

function SiteFooter({ note }: { note?: string }) {
  const links = [
    ...NAV_LINKS.map(({ label, href }) => [label, href]),
    ["Our promises", "/charter"],
    ["Credits", "/credits"],
  ];

  return (
    <footer className="bg-oa-night text-white">
      <div className="site-wrap flex flex-wrap justify-between gap-x-14 gap-y-6 pt-[34px] pb-[38px]">
        <nav aria-label="Footer">
          <ul className="flex flex-wrap items-center gap-x-[26px] gap-y-3 font-medium">
            {links.map(([label, href]) => (
              <li key={href}>
                <Link href={href} className="inline-block py-1.5 hover:underline">
                  {label}
                </Link>
              </li>
            ))}
            <li>
              <AccountLink />
            </li>
          </ul>
        </nav>
        <div className="max-w-[42rem] space-y-2 text-[15px]">
          {note && <p>{note}</p>}
          <DataCredit className="!text-[15px] !text-white" />
        </div>
      </div>
    </footer>
  );
}

export function SiteShell({
  ground = "bg-white",
  light = false,
  ownHeader = false,
  note,
  children,
}: {
  /** Background behind the header, matched to the section below it. */
  ground?: string;
  /** White header text, for dark grounds. */
  light?: boolean;
  /** For pages that draw the header into their own layout. */
  ownHeader?: boolean;
  /** Says which parts of the page are made up. */
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`site ${siteFonts} flex min-h-screen flex-col`}>
      <a
        href="#main"
        className="site-btn sr-only bg-oa-plum text-white focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:flex"
      >
        Skip to content
      </a>
      {!ownHeader && (
        <div className={`${ground} ${light ? "text-white" : ""}`}>
          <SiteHeader light={light} />
        </div>
      )}
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter note={note} />
    </div>
  );
}
