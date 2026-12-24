"use client";

/**
 * Header shared by every public page, so they never drift apart.
 */

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
import { Menu, X } from "lucide-react";
import { APP_URL, NAV_LINKS } from "@/lib/site";

export function Wordmark({ size = 34 }: { size?: number }) {
  return (
    <Link href="/" className="group flex items-center gap-2.5">
      <Image
        src="/icons/icon-192.png"
        alt=""
        width={size}
        height={size}
        className="rounded-[10px] transition-transform group-hover:-rotate-6"
      />
      <span className="display text-xl">
        <span className="text-[var(--oa-blue-strong)]">Open</span>Aisle
      </span>
    </Link>
  );
}

export function SiteNav() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      className={`fixed inset-x-0 top-0 z-50 border-b transition-colors ${
        open
          ? "border-black/10 bg-[var(--oa-paper)]"
          : scrolled
            ? "glass-nav border-black/10"
            : "border-transparent"
      }`}
    >
      <a
        href="#main"
        className="btn btn-ink sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to content
      </a>

      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Wordmark />

        <ul className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map(([label, href]) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={isCurrent(href) ? "page" : undefined}
                className="text-sm font-medium text-zinc-700 transition-colors hover:text-[var(--oa-blue-strong)] aria-[current=page]:text-[var(--oa-blue-strong)]"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-3">
          {/* Auth chrome appears after hydration; the plain link beside it is
              always in the server HTML. */}
          <SignedOut>
            <SignInButton mode="modal">
              <button className="hidden text-sm font-medium text-zinc-700 hover:text-[var(--oa-blue-strong)] sm:inline-flex">
                Sign in
              </button>
            </SignInButton>
          </SignedOut>
          <SignedIn>
            <UserButton />
          </SignedIn>
          <Link href={APP_URL} className="btn btn-ink !min-h-10 !px-4 !py-2 text-sm">
            Open app
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="site-menu"
            className="flex size-10 items-center justify-center rounded-full border border-black/15 md:hidden"
          >
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
            <span className="sr-only">Menu</span>
          </button>
        </div>
      </nav>

      {open && (
        <ul id="site-menu" className="border-t border-black/5 px-5 py-3 md:hidden">
          {NAV_LINKS.map(([label, href]) => (
            <li key={href}>
              <Link
                href={href}
                onClick={() => setOpen(false)}
                aria-current={isCurrent(href) ? "page" : undefined}
                className="display block py-3 text-2xl aria-[current=page]:text-[var(--oa-blue-strong)]"
              >
                {label}
              </Link>
            </li>
          ))}
          <SignedOut>
            <li className="py-3 sm:hidden">
              <SignInButton mode="modal">
                <button className="font-medium text-zinc-700">Sign in</button>
              </SignInButton>
            </li>
          </SignedOut>
        </ul>
      )}
    </header>
  );
}
