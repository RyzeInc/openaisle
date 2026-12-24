import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SiteShell } from "@/components/landing/SiteShell";
import {
  DrawingNoAds,
  DrawingNoDataSales,
  DrawingNoPlacement,
  Swoosh,
} from "@/components/landing/drawings";
import { SearchForm } from "@/components/find/SearchForm";
import { Ledger, LiveComparison } from "@/components/find/LandingLive";
import { VerdictChip } from "@/components/find/PriceVerdict";
import { APP_URL } from "@/lib/site";

import shoppersComparing from "@/public/photos/shoppers-comparing.jpg";
import cookingAtHome from "@/public/photos/cooking-at-home.jpg";
import mobilityCart from "@/public/photos/mobility-cart.jpg";
import farmersMarket from "@/public/photos/farmers-market.jpg";
import grapesStand from "@/public/photos/grapes-stand.jpg";

function Hero() {
  return (
    <section className="overflow-hidden pt-28 pb-20 lg:pt-36 lg:pb-28">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
        <div>
          <p className="accent-script text-3xl text-[var(--oa-blue-strong)]">
            Every price tag should be public.
          </p>
          <h1 className="display mt-4 text-[3.25rem] sm:text-7xl lg:text-[5.25rem]">
            Find it{" "}
            <span className="relative inline-block">
              cheaper
              <Swoosh className="absolute -bottom-1 left-0 h-3 w-full" />
            </span>{" "}
            nearby.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-zinc-700">
            Search the grocery prices shoppers have logged at stores around you, before you leave the
            house. Free, and you don&rsquo;t need an account to look.
          </p>

          <div className="mt-8 max-w-xl">
            <SearchForm />
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-zinc-700">
            {["No ads", "No paid placement", "No data sales"].map((promise) => (
              <li key={promise} className="flex items-center gap-2">
                <span aria-hidden className="size-2 rounded-full bg-[var(--oa-green)]" />
                {promise}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <div
            aria-hidden
            className="absolute inset-0 translate-x-3 translate-y-3 rounded-[2rem] bg-[var(--oa-amber)]"
          />
          <div className="relative aspect-square overflow-hidden rounded-[2rem]">
            <Image
              src={shoppersComparing}
              alt="Two shoppers pointing at products as they compare a supermarket shelf"
              fill
              preload
              placeholder="blur"
              sizes="(min-width: 1024px) 480px, 90vw"
              className="object-cover"
            />
          </div>

          {/* .shelf-tag sets its own position, so the placement lives on a wrapper. */}
          <div className="absolute -bottom-14 left-3 w-[17rem] sm:-bottom-8 sm:-left-6">
            <figure className="shelf-tag p-4 pt-6 !shadow-xl">
              <figcaption className="tag-label text-zinc-600">Example · grapes, per lb</figcaption>
              <ul className="mt-3 space-y-3">
                {(
                  [
                    ["$1.99", "Corner Market", "cheapest"],
                    ["$2.99", "Main Street Grocery", "high"],
                  ] as const
                ).map(([price, store, verdict]) => (
                  <li key={store} className="flex items-center justify-between gap-3">
                    <div>
                      <p className="price-figure text-xl">{price}</p>
                      <p className="text-xs text-zinc-600">{store}</p>
                    </div>
                    <VerdictChip price={{ verdict, isStale: false }} />
                  </li>
                ))}
              </ul>
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
}

const REFUSALS = [
  {
    art: DrawingNoAds,
    title: "No ads",
    body: "No ad slots and no sponsored results.",
  },
  {
    art: DrawingNoPlacement,
    title: "No paid placement",
    body: "No store or brand can pay to rank higher or change a price.",
  },
  {
    art: DrawingNoDataSales,
    title: "No data sales",
    body: "We don’t sell your shopping data or hand it to brokers.",
  },
];

function Independence() {
  return (
    <section className="py-20 lg:py-28">
      <div className="mx-auto max-w-5xl px-5 text-center sm:px-8">
        <h2 className="display text-4xl sm:text-5xl">Nobody pays to be on OpenAisle.</h2>
        <p className="mx-auto mt-5 max-w-xl text-lg text-zinc-700">
          No grocer or brand pays us, so there is nobody to bend the numbers for.
        </p>

        <ul className="mt-14 grid gap-12 sm:grid-cols-3 sm:gap-8">
          {REFUSALS.map(({ art: Art, title, body }) => (
            <li key={title}>
              <Art className="mx-auto size-28" />
              <h3 className="display mt-5 text-2xl">{title}</h3>
              <p className="mx-auto mt-2 max-w-[16rem] text-zinc-700">{body}</p>
            </li>
          ))}
        </ul>

        <div className="mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
          <Link href="/charter" className="btn btn-quiet">
            Read our charter
          </Link>
          <Link href="/money" className="text-link">
            Where the money comes from
          </Link>
        </div>
      </div>
    </section>
  );
}

const LEGEND = [
  ["cheapest", "The lowest recent price."],
  ["typical", "Close to the middle."],
  ["high", "More than 5% above the middle."],
] as const;

function Comparison() {
  return (
    <section className="bg-[var(--oa-paper-deep)] py-20 lg:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-2 lg:gap-20">
        <div>
          <h2 className="display text-4xl sm:text-5xl">One glance tells you if it&rsquo;s a fair price.</h2>
          <p className="mt-5 text-lg leading-relaxed text-zinc-700">
            Same item, store by store. Each price says where it was seen, how long ago, and how often
            it has been logged.
          </p>

          <dl className="mt-8 space-y-4">
            {LEGEND.map(([verdict, meaning]) => (
              <div key={verdict} className="flex items-center gap-4">
                <dt className="w-28 shrink-0">
                  <VerdictChip price={{ verdict, isStale: false }} />
                </dt>
                <dd className="text-zinc-700">{meaning}</dd>
              </div>
            ))}
            <div className="flex items-center gap-4">
              <dt className="w-28 shrink-0">
                <VerdictChip price={{ verdict: null, isStale: true }} />
              </dt>
              <dd className="text-zinc-700">Over 30 days old, so it gets no verdict.</dd>
            </div>
          </dl>

          <Link href="/find" className="btn btn-primary mt-9">
            Find a price near you
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>

        <div className="mx-auto w-full max-w-md">
          <LiveComparison />
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  {
    title: "Look it up at home",
    body: "Type grapes, detergent or milk and see what nearby stores were charging. You never have to scan something first.",
    photo: cookingAtHome,
    alt: "A child pouring sauce into a pan in a home kitchen while an adult helps and laughs",
    position: "object-[30%_50%]",
    link: ["Search now", "/find"],
  },
  {
    title: "In the store, scan the tag",
    body: "Point your phone at the barcode and the shelf tag, check the price, save it. Adding takes a free account, and it’s how shoppers give back.",
    fine: "Barcodes are read on your phone. Tag photos are sent to our server and read by an AI service, and we keep saved ones to improve the reader.",
    photo: mobilityCart,
    alt: "A shopper on a mobility cart putting a loaf of bread into its basket",
    link: ["What happens to your photos", "/charter#photos"],
  },
  {
    title: "Neighbors fill in the rest",
    body: "Other shoppers see a handle, never your real name or email. Every sighting is counted, so you can tell a price many people have logged from a single glance by one.",
    photo: farmersMarket,
    alt: "Shoppers buying green beans at a busy outdoor farmers market",
    link: ["How trust works", "/about#trust"],
  },
];

function HowItWorks() {
  return (
    <section className="py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <h2 className="display mx-auto max-w-2xl text-center text-4xl sm:text-5xl">
          Look first. Add what you see.
        </h2>

        <ol className="mt-16 space-y-20 lg:space-y-28">
          {STEPS.map((step, i) => (
            <li key={step.title} className="grid items-center gap-8 lg:grid-cols-2 lg:gap-20">
              <div className={`relative aspect-[4/3] overflow-hidden rounded-[2rem] ${i % 2 ? "lg:order-2" : ""}`}>
                <Image
                  src={step.photo}
                  alt={step.alt}
                  fill
                  placeholder="blur"
                  sizes="(min-width: 1024px) 540px, 90vw"
                  className={`object-cover ${step.position ?? ""}`}
                />
              </div>
              <div>
                <span className="price-figure inline-flex size-12 items-center justify-center rounded-full bg-[var(--oa-amber)] text-lg">
                  {i + 1}
                </span>
                <h3 className="display mt-5 text-3xl sm:text-4xl">{step.title}</h3>
                <p className="mt-4 max-w-md text-lg leading-relaxed text-zinc-700">{step.body}</p>
                {step.fine && <p className="mt-4 max-w-md text-sm text-zinc-600">{step.fine}</p>}
                <Link href={step.link[1]} className="text-link mt-5 inline-block">
                  {step.link[0]}
                </Link>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function LedgerSection() {
  return (
    <section className="bg-[#12141a] text-white">
      <div aria-hidden className="shelf-rail border-b border-white/15" />
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:gap-20 lg:py-28">
        <div>
          <h2 className="display text-4xl sm:text-5xl">What&rsquo;s on the record so far.</h2>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-zinc-300">
            We&rsquo;re early, and plenty of shelves are still blank. These are the real numbers, and
            the store you already shop at is where one new price helps most.
          </p>
          <Link href={APP_URL} className="btn btn-amber mt-8">
            Add a price
          </Link>
        </div>
        <Ledger />
      </div>
    </section>
  );
}

function FounderNote() {
  return (
    <section className="py-20 lg:py-28">
      <div className="mx-auto grid max-w-5xl items-center gap-12 px-5 sm:px-8 md:grid-cols-[0.7fr_1.3fr] md:gap-16">
        <div className="relative mx-auto aspect-[3/4] w-full max-w-[18rem] -rotate-2 overflow-hidden rounded-2xl shadow-xl">
          <Image
            src={grapesStand}
            alt="Baskets of red, green and black grapes lined up on a market stand"
            fill
            placeholder="blur"
            // A landscape photo in a portrait frame: ask by height, not width.
            sizes="576px"
            className="object-cover"
          />
        </div>
        <div>
          <h2 className="display text-4xl sm:text-5xl">It started with grapes.</h2>
          <blockquote className="mt-6 space-y-4 text-xl leading-relaxed text-zinc-800">
            <p>
              I was in Aldi, looking at grapes, and I didn&rsquo;t know if it made more sense to buy
              them there or go to Publix, Trader Joe&rsquo;s, Fresh Market or Walmart instead. From
              where I stood, I had no way to find out.
            </p>
            <p>So I&rsquo;m building what I wanted in that aisle.</p>
          </blockquote>
          <p className="accent-script mt-5 text-3xl text-[var(--oa-blue-strong)]">Dylan, founder</p>
          <Link href="/about" className="text-link mt-6 inline-block">
            Read the whole story
          </Link>
        </div>
      </div>
    </section>
  );
}

function ClosingCall() {
  return (
    <section className="px-5 pb-20 sm:px-8 lg:pb-28">
      <div className="mx-auto max-w-6xl rounded-[2rem] bg-[var(--oa-amber)] px-6 py-16 text-center sm:px-12">
        <h2 className="display mx-auto max-w-2xl text-4xl sm:text-5xl">
          Seen a price today? Put it on the shelf for everyone.
        </h2>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href={APP_URL} className="btn btn-ink">
            Add a price
          </Link>
          <Link href="/find" className="btn border-[1.5px] border-[#12141a] hover:bg-white">
            Find a price first
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <SiteShell>
      <Hero />
      <Independence />
      <Comparison />
      <HowItWorks />
      <LedgerSection />
      <FounderNote />
      <ClosingCall />
    </SiteShell>
  );
}
