"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { ArrowRight, Camera, Scan } from "lucide-react";
import { SiteNav, SiteFooter, APP_URL } from "@/components/landing/SiteChrome";
import {
  HeroShelfTag,
  IllustrationNoBrandMoney,
  IllustrationNoAds,
  IllustrationPrivate,
  IllustrationScan,
  IllustrationRecord,
  IllustrationCompare,
  BarcodeRule,
} from "@/components/landing/illustrations";

// Real page destinations only — no same-page anchor scrolling.
const NAV_LINKS: [string, string][] = [["About", "/about"]];

/* ─────────────────────────────────────────────────────────────────────────
   Shared bits
   ───────────────────────────────────────────────────────────────────────── */

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="tag-label inline-flex items-center gap-2 text-[#4f6cff]">
      <span className="h-px w-6 bg-[#4f6cff]/40" />
      {children}
    </span>
  );
}

const CTA_BASE =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#12141a] px-6 py-3.5 text-base font-semibold text-white transition-all hover:bg-[#4f6cff] hover:shadow-lg hover:shadow-[#4f6cff]/25 dark:bg-white dark:text-[#12141a] dark:hover:bg-[#4f6cff] dark:hover:text-white";

/**
 * Primary CTA.
 *
 * Deliberately a plain link rather than Clerk's <SignedIn>/<SignedOut> pair:
 * those render nothing until auth resolves on the client, which left the main
 * call to action absent from the server HTML (invisible to crawlers and to
 * anyone before hydration). One link covers both states — the proxy protects
 * the app host and bounces signed-out visitors to sign-in.
 */
function PrimaryCta({
  children = "Start scanning",
  className = "",
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <Link href={APP_URL} className={`${CTA_BASE} ${className}`}>
      {children}
      <ArrowRight className="h-4 w-4" />
    </Link>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   Hero
   ───────────────────────────────────────────────────────────────────────── */

function Hero() {
  return (
    <section className="relative overflow-hidden pt-28 pb-16 lg:pt-36 lg:pb-24">
      {/* warm paper wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(120%_80%_at_15%_0%,#eef2ff_0%,transparent_55%),radial-gradient(90%_70%_at_95%_10%,#fef6e7_0%,transparent_60%)] dark:opacity-[0.16]"
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8">
        <div>
          <Eyebrow>Community price data</Eyebrow>

          <h1 className="mt-6 text-[2.6rem] leading-[1.04] font-bold tracking-[-0.03em] sm:text-6xl lg:text-[4.1rem]">
            Every price tag
            <br />
            should be{" "}
            <span className="relative inline-block">
              <span className="accent-script text-[1.22em] text-[#4f6cff]">public.</span>
              <svg
                aria-hidden
                viewBox="0 0 200 12"
                className="absolute -bottom-1 left-0 w-full text-[#f5a524]"
                preserveAspectRatio="none"
              >
                <path
                  d="M3 8 C 50 2, 108 2, 197 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>

          <p className="mt-7 max-w-xl text-lg leading-relaxed text-zinc-600 dark:text-zinc-300">
            The price of milk changes street to street and week to week — and
            nobody keeps the receipt. OpenAisle turns the shelf tags in your
            grocery store into an open record: scanned by shoppers, checked by
            the community, free for everyone.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <PrimaryCta>Start scanning</PrimaryCta>
            <Link
              href="/about"
              className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-black/10 px-6 py-3.5 text-base font-semibold transition-colors hover:border-[#4f6cff] hover:text-[#4f6cff] dark:border-white/15"
            >
              See how it works
            </Link>
          </div>

          {/* honest, verifiable capability claims */}
          <ul className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-sm text-zinc-500 dark:text-zinc-400">
            {[
              [<Camera key="c" className="h-4 w-4 text-[#10b981]" />, "Scanning runs on your device"],
              [<Scan key="s" className="h-4 w-4 text-[#10b981]" />, "Barcodes and shelf tags"],
            ].map(([icon, label], i) => (
              <li key={i} className="flex items-center gap-2">
                {icon}
                {label}
              </li>
            ))}
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
              No ads, no data sales
            </li>
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-[420px] lg:max-w-none">
          <HeroShelfTag className="w-full drop-shadow-[0_24px_48px_rgba(18,20,26,0.10)]" />
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   Public ledger rail — real Convex numbers, honestly framed
   ───────────────────────────────────────────────────────────────────────── */

function LedgerRail() {
  const stats = useQuery(api.market.getHeadlineStats, {});

  // Labels always render; values fall back to an em-dash until Convex responds.
  const rows: [string, number | null][] = [
    ["Prices recorded", stats?.totalObservations ?? null],
    ["Products tracked", stats?.totalProducts ?? null],
    ["Store locations", stats?.totalLocations ?? null],
    ["Recorded today", stats?.obs24h ?? null],
  ];

  return (
    <section className="border-y border-black/5 bg-[var(--oa-paper-deep)] py-7 dark:border-white/10">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="tag-label text-zinc-400 dark:text-zinc-500">The public ledger</p>

          <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:flex sm:gap-10">
            {rows.map(([label, value]) => (
              <div key={label} className="min-w-[104px]">
                <dd className="price-figure text-2xl">
                  {value === null ? (
                    <span className="text-zinc-300 dark:text-zinc-700">&mdash;</span>
                  ) : (
                    value.toLocaleString()
                  )}
                </dd>
                <dt className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   Independence
   ───────────────────────────────────────────────────────────────────────── */

function Independence() {
  const pillars = [
    {
      art: IllustrationNoBrandMoney,
      title: "No money from brands",
      body: "No grocery chain or manufacturer can pay to change a price, rank higher, or be featured. There is no advertiser to answer to.",
    },
    {
      art: IllustrationNoAds,
      title: "No ads, anywhere",
      body: "The app has no ad slots and no sponsored placements. What you see is the price data and nothing wrapped around it.",
    },
    {
      art: IllustrationPrivate,
      title: "Your basket stays yours",
      body: "We don't sell shopping data or hand it to brokers. Scans exist to build the shared price record — that's it.",
    },
  ];

  return (
    <section id="independence" className="py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="flex justify-center">
            <Eyebrow>An independent project</Eyebrow>
          </div>
          <h2 className="mt-5 text-3xl font-bold tracking-[-0.02em] sm:text-4xl lg:text-[2.9rem]">
            Nobody pays to be on OpenAisle
          </h2>
          <p className="mt-4 text-lg text-zinc-600 dark:text-zinc-300">
            Price apps usually make money from the people selling you groceries.
            That&rsquo;s the conflict we refuse to have.
          </p>
        </div>

        <div className="mt-16 grid gap-10 sm:grid-cols-3 sm:gap-8">
          {pillars.map(({ art: Art, title, body }) => (
            <div key={title} className="text-center">
              <Art className="mx-auto h-24 w-24" />
              <h3 className="mt-5 text-lg font-bold">{title}</h3>
              <p className="mx-auto mt-2.5 max-w-xs text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {body}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
          <Link href="/about" className="font-medium text-[#4f6cff] hover:underline">
            Read more about what OpenAisle is &rarr;
          </Link>
        </p>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   How it works — alternating asymmetric steps
   ───────────────────────────────────────────────────────────────────────── */

function HowItWorks() {
  const steps = [
    {
      n: "01",
      art: IllustrationScan,
      title: "Point your camera at the tag",
      body: "OpenAisle reads the barcode and the printed price straight off the shelf label. The recognition runs on your phone — the image doesn't need to leave your device to get a reading.",
      note: "Works on shelf tags and receipts.",
    },
    {
      n: "02",
      art: IllustrationRecord,
      title: "It becomes a record anyone can check",
      body: "Each scan is filed against a specific product at a specific store, with a timestamp. As other shoppers scan the same shelf, agreeing observations raise the confidence on that price.",
      note: "Disagree with a price? You can dispute it.",
    },
    {
      n: "03",
      art: IllustrationCompare,
      title: "Compare your whole basket",
      body: "Add the things you actually buy, and OpenAisle totals that basket at each nearby store using prices real shoppers recorded — so you can see where the trip is genuinely cheaper.",
      note: "Not an estimate — the prices people logged.",
    },
  ];

  return (
    <section id="how" className="bg-[var(--oa-paper-deep)] py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="flex justify-center">
            <Eyebrow>How it works</Eyebrow>
          </div>
          <h2 className="mt-5 text-3xl font-bold tracking-[-0.02em] sm:text-4xl lg:text-[2.9rem]">
            From shelf tag to{" "}
            <span className="accent-script text-[1.2em] text-[#10b981]">shared knowledge</span>
          </h2>
        </div>

        <div className="mt-16 space-y-16 lg:mt-20 lg:space-y-24">
          {steps.map(({ n, art: Art, title, body, note }, i) => {
            const flipped = i % 2 === 1;
            return (
              <div key={n} className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
                <div className={flipped ? "lg:order-2" : ""}>
                  <span className="price-figure text-5xl text-[#4f6cff]/25 dark:text-[#4f6cff]/35">
                    {n}
                  </span>
                  <h3 className="mt-3 text-2xl font-bold tracking-[-0.02em] sm:text-3xl">
                    {title}
                  </h3>
                  <p className="mt-4 max-w-lg text-base leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {body}
                  </p>
                  <p className="tag-label mt-5 text-zinc-400 dark:text-zinc-500">{note}</p>
                </div>
                <div className={flipped ? "lg:order-1" : ""}>
                  <Art className="w-full" />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   Provenance — the real differentiator
   ───────────────────────────────────────────────────────────────────────── */

function Provenance() {
  const rows: [string, string][] = [
    ["Recorded", "2 minutes ago"],
    ["Method", "Shelf tag scan"],
    ["Corroborations", "3 shoppers"],
    ["Store", "Corner Market"],
  ];

  return (
    <section id="provenance" className="py-20 lg:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16">
        <div>
          <Eyebrow>Show your work</Eyebrow>
          <h2 className="mt-5 text-3xl font-bold tracking-[-0.02em] sm:text-4xl lg:text-[2.9rem]">
            Every price carries its receipt
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-zinc-600 dark:text-zinc-300">
            A number with no story behind it is just a rumour. Every price in
            OpenAisle shows where it came from, when it was seen, and how much
            corroboration it has — so you can decide whether to trust it.
          </p>

          <ul className="mt-8 space-y-4">
            {[
              ["When it was seen", "Prices age. A tag scanned an hour ago and one from last month are not the same claim."],
              ["How many agree", "Independent scans of the same shelf raise confidence. One lonely observation stays marked as thin."],
              ["Who can push back", "Anything that looks wrong can be disputed, so bad data gets challenged instead of quietly repeated."],
            ].map(([t, d]) => (
              <li key={t} className="flex gap-4">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#10b981]" />
                <div>
                  <p className="font-semibold">{t}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {d}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* receipt-styled card */}
        <div className="shelf-tag mx-auto w-full max-w-md p-7 pt-9">
          <div className="flex items-baseline justify-between">
            <p className="tag-label text-zinc-400">Price record</p>
            <span className="tag-label text-[#10b981]">Verified</span>
          </div>

          <p className="mt-5 text-lg font-semibold">Organic Whole Milk</p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">1 gallon</p>

          <p className="price-figure mt-4 text-5xl">$4.99</p>

          <div className="mt-7 space-y-3 text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="receipt-row text-zinc-500 dark:text-zinc-400">
                <span>{k}</span>
                <span className="price-figure order-last text-[0.9rem] font-semibold text-zinc-800 dark:text-zinc-100">
                  {v}
                </span>
              </div>
            ))}
          </div>

          <BarcodeRule className="mt-7 h-4 w-full text-zinc-800 dark:text-zinc-300" />
          <p className="tag-label mt-3 text-center text-zinc-400">Illustrative example</p>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   Join / early community
   ───────────────────────────────────────────────────────────────────────── */

function JoinEarly() {
  return (
    <section className="px-5 pb-20 sm:px-8 lg:pb-28">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-[#12141a] px-6 py-16 text-center sm:px-12 lg:py-20 dark:bg-[#171a21]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_0%,rgba(79,108,255,0.35)_0%,transparent_70%)]"
        />
        <div className="relative mx-auto max-w-2xl">
          <p className="tag-label text-[#f5a524]">Early days, on purpose</p>
          <h2 className="mt-5 text-3xl font-bold tracking-[-0.02em] text-white sm:text-4xl lg:text-[2.9rem]">
            The map gets better every time
            <br className="hidden sm:block" /> someone{" "}
            <span className="accent-script text-[1.2em] text-[#f5a524]">scans</span>
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-zinc-300">
            OpenAisle is new, and the price record starts close to empty. That
            isn&rsquo;t a caveat — it&rsquo;s the invitation. Prices at the store
            you already shop at are worth the most right now, because nobody has
            logged them yet.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href={APP_URL}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-7 py-3.5 text-base font-semibold text-[#12141a] transition-all hover:bg-[#f5a524]"
            >
              Join and start scanning
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <p className="mt-6 text-sm text-zinc-500">
            Free to use. Works in your browser — no download required.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────────────────────────────────────────────────────── */

export default function Home() {
  return (
    <div className="landing min-h-screen">
      <SiteNav links={NAV_LINKS} />
      <main>
        <Hero />
        <LedgerRail />
        <Independence />
        <HowItWorks />
        <Provenance />
        <JoinEarly />
      </main>
      <SiteFooter />
    </div>
  );
}
