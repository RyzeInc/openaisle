"use client";

/**
 * Shared marketing-site chrome (nav + footer) used by the landing page and
 * /about, so the two never drift apart.
 */

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
import { BarcodeRule } from "./illustrations";

/**
 * Where "Open app" / "Start scanning" links point.
 *
 * In production the PWA is served from its own host, so set
 * NEXT_PUBLIC_APP_URL=https://scan.openaisle.app there.
 *
 * When the variable is unset — local dev, preview builds, anyone who clones the
 * repo — this falls back to the in-app /scan route, which is served on every
 * host. That keeps the button working against localhost instead of bouncing you
 * out to production. The fallback is also safe if the var is ever missing in
 * production: /scan exists on the main domain too.
 */
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "/scan";

export function SiteNav({ links }: { links: [string, string][] }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled ? "glass-nav border-b border-black/5 dark:border-white/10" : "bg-transparent"
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="group flex items-center gap-2.5">
          <Image
            src="/icons/icon-192.png"
            alt=""
            width={34}
            height={34}
            className="rounded-[10px] transition-transform group-hover:-rotate-6"
          />
          <span className="text-lg font-bold tracking-tight">
            <span className="text-[#4f6cff]">Open</span>
            <span>Aisle</span>
          </span>
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          {links.map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className="text-sm font-medium text-zinc-600 transition-colors hover:text-[#4f6cff] dark:text-zinc-300"
            >
              {label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {/* Auth-dependent chrome pops in after hydration; the CTA beside it is
              a plain link so it is always server-rendered. */}
          <SignedOut>
            <SignInButton mode="modal">
              <button className="hidden text-sm font-medium text-zinc-600 transition-colors hover:text-[#4f6cff] sm:inline-flex dark:text-zinc-300">
                Sign in
              </button>
            </SignInButton>
          </SignedOut>
          <SignedIn>
            <UserButton />
          </SignedIn>
          <Link
            href={APP_URL}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#12141a] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#4f6cff] dark:bg-white dark:text-[#12141a] dark:hover:bg-[#4f6cff] dark:hover:text-white"
          >
            Open app
          </Link>
        </div>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-black/5 py-14 dark:border-white/10">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col gap-10 sm:flex-row sm:justify-between">
          <div className="max-w-xs">
            <div className="flex items-center gap-2.5">
              <Image src="/icons/icon-192.png" alt="" width={30} height={30} className="rounded-lg" />
              <span className="font-bold">
                <span className="text-[#4f6cff]">Open</span>Aisle
              </span>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
              An open record of what groceries actually cost, built by the people
              who shop for them.
            </p>
          </div>

          {/* Real destinations only — no same-page anchor links. */}
          <div>
            <p className="tag-label text-zinc-400">Links</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/" className="text-zinc-600 transition-colors hover:text-[#4f6cff] dark:text-zinc-300">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/about" className="text-zinc-600 transition-colors hover:text-[#4f6cff] dark:text-zinc-300">
                  About OpenAisle
                </Link>
              </li>
              <li>
                <Link href={APP_URL} className="text-zinc-600 transition-colors hover:text-[#4f6cff] dark:text-zinc-300">
                  Open the app
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center gap-4 border-t border-black/5 pt-7 sm:flex-row sm:justify-between dark:border-white/10">
          <BarcodeRule className="h-3.5 w-32 text-zinc-300 dark:text-zinc-700" />
          <p className="tag-label text-zinc-400">© {new Date().getFullYear()} OpenAisle</p>
        </div>
      </div>
    </footer>
  );
}
