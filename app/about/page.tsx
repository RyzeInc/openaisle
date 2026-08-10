"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SiteNav, SiteFooter, APP_URL } from "@/components/landing/SiteChrome";
import {
  HeroSearchCompare,
  IllustrationTrust,
  IllustrationNoBrandMoney,
  IllustrationNoAds,
  IllustrationPrivate,
} from "@/components/landing/illustrations";

// Real page destinations only — no same-page anchor scrolling.
const NAV_LINKS: [string, string][] = [["Home", "/"]];

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="tag-label inline-flex items-center gap-2 text-[#4f6cff]">
      <span className="h-px w-6 bg-[#4f6cff]/40" />
      {children}
    </span>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   Intro — what OpenAisle is, in one sentence
   ───────────────────────────────────────────────────────────────────────── */

function Intro() {
  return (
    <section className="relative overflow-hidden pt-28 pb-14 lg:pt-36 lg:pb-20">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[480px] bg-[radial-gradient(120%_80%_at_15%_0%,#eef2ff_0%,transparent_55%),radial-gradient(90%_70%_at_95%_10%,#fef6e7_0%,transparent_60%)] dark:opacity-[0.16]"
      />
      <div className="relative mx-auto max-w-3xl px-5 sm:px-8">
        <Eyebrow>About OpenAisle</Eyebrow>
        <h1 className="mt-6 text-[2.4rem] leading-[1.08] font-bold tracking-[-0.03em] sm:text-5xl lg:text-[3.4rem]">
          A place to find out what
          <br className="hidden sm:block" /> groceries{" "}
          <span className="accent-script text-[1.2em] text-[#4f6cff]">actually cost</span>
        </h1>
        <p className="mt-8 text-lg leading-relaxed text-zinc-600 dark:text-zinc-300">
          OpenAisle is a community-powered platform where shoppers can search,
          share and verify nearby grocery prices before deciding where to shop.
        </p>
        <p className="mt-5 text-lg leading-relaxed text-zinc-600 dark:text-zinc-300">
          It borrows three ideas: the local network of a neighbourhood app, the
          live listings of a marketplace, and the scan-a-product experience of a
          label-checking app. Put together, they answer a question that is
          weirdly hard to answer today &mdash;{" "}
          <em className="text-zinc-900 not-italic dark:text-white">
            &ldquo;should I buy grapes at Aldi, or are they cheaper at Publix?&rdquo;
          </em>
        </p>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   Search first
   ───────────────────────────────────────────────────────────────────────── */

function SearchFirst() {
  return (
    <section id="search-first" className="bg-[var(--oa-paper-deep)] py-20 lg:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16">
        <div>
          <Eyebrow>Search first</Eyebrow>
          <h2 className="mt-5 text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
            You should get value before you contribute anything
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-zinc-600 dark:text-zinc-300">
            The most important thing you can do on OpenAisle is search. Look up
            grapes, detergent or milk from your kitchen and compare what they
            cost at the stores around you &mdash; without visiting a shop,
            scanning a product, or uploading a receipt first.
          </p>
          <p className="mt-5 leading-relaxed text-zinc-600 dark:text-zinc-400">
            Scanning is how the record stays current, not a toll you pay to get
            in. Instead of checking five retailer apps or sorting through coupon
            promotions, you compare once and then decide where the trip is
            actually worth it.
          </p>
          <p className="tag-label mt-6 text-zinc-400 dark:text-zinc-500">
            A free account is required to use the app today.
          </p>
        </div>
        <div>
          <HeroSearchCompare className="mx-auto w-full max-w-[430px]" />
          <p className="tag-label mt-3 text-center text-zinc-400">Illustrative example</p>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   The loop
   ───────────────────────────────────────────────────────────────────────── */

function TheLoop() {
  const loop: [string, string][] = [
    ["Search", "Look up the item you want, from anywhere."],
    ["Compare", "See what it costs at each store near you."],
    ["Contribute", "Spotted a price on the shelf? Add it in seconds."],
    ["Verify", "Others confirm it, so reliable prices rise."],
    ["Trust", "Consistently accurate contributors carry more weight."],
  ];

  return (
    <section id="loop" className="py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="flex justify-center">
            <Eyebrow>The loop</Eyebrow>
          </div>
          <h2 className="mt-5 text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
            How the whole thing hangs together
          </h2>
          <p className="mt-4 text-zinc-600 dark:text-zinc-400">
            One person&rsquo;s verified update improves the information available
            to everyone nearby.
          </p>
        </div>

        <ol className="mt-14 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {loop.map(([name, note], i) => (
            <li
              key={name}
              className="rounded-2xl border border-black/5 bg-white p-5 dark:border-white/10 dark:bg-zinc-800/60"
            >
              <span className="price-figure text-sm text-[#4f6cff]">
                {String(i + 1).padStart(2, "0")}
              </span>
              <p className="mt-2 font-bold">{name}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {note}
              </p>
            </li>
          ))}
        </ol>

        <div className="mx-auto mt-14 max-w-3xl">
          <p className="text-lg leading-relaxed text-zinc-600 dark:text-zinc-300">
            At the store, a contributor can scan a barcode to identify the exact
            product, use the camera to capture the shelf price tag, and confirm
            the store, price and size. Optionally, scanning the receipt afterwards
            confirms the shelf price matched what was actually charged at
            checkout.
          </p>
          <p className="mt-5 leading-relaxed text-zinc-600 dark:text-zinc-400">
            Over time those contributions build up into something no single
            shopper could assemble alone: current prices by product and store,
            local price differences, how prices move, and which listings have
            enough community verification to lean on.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   Trust & privacy
   ───────────────────────────────────────────────────────────────────────── */

function TrustAndPrivacy() {
  const points: [string, string][] = [
    [
      "You stay pseudonymous",
      "Contribute under a generated handle. Other shoppers never see your real name or email — only the quality of what you've added.",
    ],
    [
      "Accuracy is measured, not claimed",
      "Prices that later get corroborated raise your score; ones that get contradicted lower it. It's arithmetic on your track record.",
    ],
    [
      "Better contributors count for more",
      "A price from someone with a long, accurate history carries more weight than a first-ever scan — so the record self-corrects.",
    ],
  ];

  return (
    <section id="trust" className="bg-[var(--oa-paper-deep)] py-20 lg:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16">
        <div>
          <Eyebrow>Trust and privacy</Eyebrow>
          <h2 className="mt-5 text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
            Trust should come from your contributions, not your identity
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-zinc-600 dark:text-zinc-300">
            Receipt and rebate apps ask you to trade detailed records of your
            shopping for a few cents back, then package that behaviour for
            advertisers. OpenAisle is built the other way round: you contribute
            useful information without putting your name or your habits on
            display.
          </p>

          <ul className="mt-8 space-y-4">
            {points.map(([t, d]) => (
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

        <div>
          <IllustrationTrust className="mx-auto w-full max-w-[420px]" />
          <p className="tag-label mt-3 text-center text-zinc-400">Illustrative example</p>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   Independence — what OpenAisle is not
   ───────────────────────────────────────────────────────────────────────── */

function Independence() {
  const pillars = [
    {
      art: IllustrationNoBrandMoney,
      title: "Not a rebate app",
      body: "Rebate apps pay you cents for your receipts, then sell that shopping behaviour to brands. OpenAisle pays you back in information and has nothing to resell.",
    },
    {
      art: IllustrationNoAds,
      title: "Not a coupon feed",
      body: "No brand can buy a placement, a better rank, or a promoted price. There are no ad slots to sell, so nobody has a reason to bend the numbers.",
    },
    {
      art: IllustrationPrivate,
      title: "Not a loyalty app",
      body: "Store apps are built to keep you inside one chain. OpenAisle exists to compare across them — including the one you usually shop at.",
    },
  ];

  return (
    <section id="independence" className="py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="flex justify-center">
            <Eyebrow>What it isn&rsquo;t</Eyebrow>
          </div>
          <h2 className="mt-5 text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
            Nobody pays to be on OpenAisle
          </h2>
          <p className="mt-4 text-lg text-zinc-600 dark:text-zinc-300">
            Most apps in this space make money from the people selling you
            groceries, or from your shopping history. That&rsquo;s the conflict we
            refuse to have.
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

        <p className="mx-auto mt-12 max-w-2xl text-center leading-relaxed text-zinc-600 dark:text-zinc-400">
          It isn&rsquo;t a grocery-delivery service or an inflation campaign
          either. The reward for taking part is better information and a
          reputation worth something &mdash; not points tied to brand promotions.
        </p>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   Where it's going
   ───────────────────────────────────────────────────────────────────────── */

function Vision() {
  const planned: [string, string][] = [
    ["Local price alerts", "Tell you when something you buy moves at a store near you."],
    ["Public dashboards", "Open views of local price movement, free to read."],
    ["Research access", "Secure data for journalists, academics and food-equity groups."],
  ];

  return (
    <section id="vision" className="bg-[var(--oa-paper-deep)] py-20 lg:py-28">
      <div className="mx-auto max-w-4xl px-5 text-center sm:px-8">
        <div className="flex justify-center">
          <Eyebrow>Where this is heading</Eyebrow>
        </div>
        <h2 className="mt-5 text-3xl font-bold tracking-[-0.02em] sm:text-4xl lg:text-[2.8rem]">
          Individual price checks,{" "}
          <span className="accent-script text-[1.2em] text-[#4f6cff]">collective transparency</span>
        </h2>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-zinc-600 dark:text-zinc-300">
          One person checking the price of grapes is a small thing. A whole
          neighbourhood doing it becomes a record of what food actually costs
          where they live &mdash; how it moves, where it&rsquo;s fair, and who is
          being charged the most for the same items.
        </p>

        <div className="mt-12 grid gap-4 text-left sm:grid-cols-3">
          {planned.map(([t, d]) => (
            <div
              key={t}
              className="rounded-2xl border border-dashed border-black/10 p-5 dark:border-white/15"
            >
              <p className="tag-label text-[#f5a524]">Planned</p>
              <p className="mt-3 font-bold">{t}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{d}</p>
            </div>
          ))}
        </div>

        <p className="mt-8 text-sm text-zinc-500 dark:text-zinc-400">
          These aren&rsquo;t in the app yet. They&rsquo;re where the price record
          is meant to lead once enough of it exists.
        </p>

        <p className="mx-auto mt-10 max-w-2xl text-lg leading-relaxed text-zinc-600 dark:text-zinc-300">
          The goal is a world where communities can see what is fair, share what
          they know, and spend smarter together.
        </p>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   CTA
   ───────────────────────────────────────────────────────────────────────── */

function Cta() {
  return (
    <section className="px-5 py-20 sm:px-8 lg:py-24">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-[#12141a] px-6 py-16 text-center sm:px-12 dark:bg-[#171a21]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_0%,rgba(79,108,255,0.35)_0%,transparent_70%)]"
        />
        <div className="relative mx-auto max-w-2xl">
          <h2 className="text-3xl font-bold tracking-[-0.02em] text-white sm:text-4xl">
            It works best where{" "}
            <span className="accent-script text-[1.2em] text-[#f5a524]">you</span> shop
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-zinc-300">
            OpenAisle is new, and the price record starts close to empty. Your
            area fills in when someone who shops there starts checking prices.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href={APP_URL}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-7 py-3.5 text-base font-semibold text-[#12141a] transition-all hover:bg-[#f5a524]"
            >
              Join OpenAisle
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-white/20 px-7 py-3.5 text-base font-semibold text-white transition-colors hover:border-white/50"
            >
              Back to home
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────────────────────────────────────────────────────── */

export default function AboutPage() {
  return (
    <div className="landing min-h-screen">
      <SiteNav links={NAV_LINKS} />
      <main>
        <Intro />
        <SearchFirst />
        <TheLoop />
        <TrustAndPrivacy />
        <Independence />
        <Vision />
        <Cta />
      </main>
      <SiteFooter />
    </div>
  );
}
