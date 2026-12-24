import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteShell } from "@/components/landing/SiteShell";
import { APP_URL } from "@/lib/site";

import shelfTags from "@/public/photos/shelf-tags.jpg";
import grapes from "@/public/photos/grapes-by-color.jpg";
import marketCouple from "@/public/photos/market-couple.jpg";

export const metadata: Metadata = {
  title: "About",
  description:
    "Why OpenAisle exists: a grocery price is printed on the shelf, but only for the store you're standing in.",
};

const STUDY_URL =
  "https://www.consumerreports.org/media-room/press-releases/2025/12/instacart-ends-ai-driven-pricing-practice-following-a-joint-consumer-reports-investigation-with-groundwork-collaborative-and-more-perfect-union/";

function Intro() {
  return (
    <section className="pt-28 lg:pt-36">
      <div className="mx-auto max-w-4xl px-5 text-center sm:px-8">
        <h1 className="display text-5xl sm:text-6xl lg:text-7xl">Every price tag should be public.</h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-zinc-700">
          OpenAisle is where shoppers look up, add and check nearby grocery prices before deciding
          where to shop.
        </p>
      </div>
      <div className="mx-auto mt-12 max-w-6xl px-5 sm:px-8">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] sm:aspect-[21/9]">
          <Image
            src={shelfTags}
            alt="Onions and sweet potatoes in a grocery store, with a price tag on every ledge"
            fill
            preload
            placeholder="blur"
            sizes="(min-width: 1200px) 1088px, 100vw"
            className="object-cover"
          />
        </div>
      </div>
    </section>
  );
}

function FounderLetter() {
  return (
    <section className="py-20 lg:py-28">
      <article className="mx-auto max-w-2xl px-5 sm:px-8">
        <h2 className="display text-4xl sm:text-5xl">It started with grapes.</h2>
        <div className="relative mt-8 aspect-[3/2] overflow-hidden rounded-[2rem]">
          <Image
            src={grapes}
            alt="Black, green and red grapes piled by color on a market stall"
            fill
            placeholder="blur"
            sizes="(min-width: 720px) 608px, 90vw"
            className="object-cover"
          />
        </div>
        <div className="mt-8 space-y-5 text-xl leading-relaxed text-zinc-800">
          <p>
            I was in Aldi, looking at grapes, and I didn&rsquo;t know if it made more sense to buy
            them there or go to Publix, Trader Joe&rsquo;s, Fresh Market or Walmart instead. From
            where I stood, I had no way to find out.
          </p>
          <p>
            A grocery price is about as public as information gets. It is printed on the shelf. But
            each tag only tells you about the store you are already standing in.
          </p>
          <p>
            So I&rsquo;m building what I wanted in that aisle: a place to look things up before you
            even go to the store, filled in by the people who shop there. Nobody should have to scan
            a barcode first to see what&rsquo;s fair.
          </p>
          <p>If you spot a price and add it, the next person gets a better answer.</p>
        </div>
        <p className="accent-script mt-8 text-4xl text-[var(--oa-blue-strong)]">Dylan, founder</p>
      </article>
    </section>
  );
}

const BORROWED = [
  {
    title: "Neighbors",
    body: "The local feel of a neighborhood app, where you can share what you saw without giving your name.",
  },
  {
    title: "A live market",
    body: "The listings of a marketplace: what one item is going for, seller by seller, as it changes.",
  },
  {
    title: "A scanner",
    body: "The ease of a label-checking app: point your phone at the thing on the shelf.",
  },
];

function ThreeIdeas() {
  return (
    <section className="bg-[var(--oa-paper-deep)] py-20 lg:py-28">
      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        <h2 className="display text-center text-4xl sm:text-5xl">Three familiar things, joined up.</h2>
        <ul className="mt-14 grid gap-5 md:grid-cols-3">
          {BORROWED.map(({ title, body }) => (
            <li key={title} className="shelf-tag border border-black/10 p-6 pt-8">
              <h3 className="display text-2xl">{title}</h3>
              <p className="mt-3 text-zinc-700">{body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function WhyItMatters() {
  return (
    <section className="py-20 lg:py-28">
      <div className="mx-auto max-w-2xl px-5 sm:px-8">
        <h2 className="display text-4xl sm:text-5xl">The same item isn&rsquo;t always the same price.</h2>
        <p className="mt-7 text-lg leading-relaxed text-zinc-700">
          In December 2025, Consumer Reports, Groundwork Collaborative and More Perfect Union reported
          that some Instacart shoppers saw prices up to 23% apart for the same item from the same
          store at the same time. Instacart has since stopped offering that pricing tool.
        </p>
        <p className="mt-5 text-lg leading-relaxed text-zinc-700">
          That was online ordering, not shelf tags. The lesson still carries: a price you can&rsquo;t
          compare is a price you can&rsquo;t question.
        </p>
        <p className="mt-5 text-sm text-zinc-600">
          Source:{" "}
          <a href={STUDY_URL} target="_blank" rel="noreferrer" className="text-link">
            Consumer Reports, December 2025
          </a>
        </p>
      </div>
    </section>
  );
}

const LOOP = [
  { name: "Search", note: "Look up an item from anywhere. No account." },
  { name: "Compare", note: "See what it costs at each store, and how old each price is." },
  { name: "Add", note: "Spotted a price? Scan the barcode and the shelf tag." },
  { name: "Count", note: "Every sighting is counted and shown next to the price." },
  { name: "Trust", note: "Shoppers with an accurate history will carry more weight.", planned: true },
];

function Loop() {
  return (
    <section className="bg-[#12141a] text-white">
      <div aria-hidden className="shelf-rail border-b border-white/15" />
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
        <h2 className="display text-center text-4xl sm:text-5xl">
          One person&rsquo;s update helps everyone nearby.
        </h2>
        <ol className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {LOOP.map(({ name, note, planned }, i) => (
            <li
              key={name}
              className={`rounded-2xl p-5 ${planned ? "border border-dashed border-white/30" : "bg-white/10"}`}
            >
              <span className="price-figure text-[var(--oa-amber)]">{i + 1}</span>
              <h3 className="display mt-3 text-2xl">{name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300">{note}</p>
              {planned && <p className="tag-label mt-3 text-[var(--oa-amber)]">Planned</p>}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const TRUST = [
  [
    "You stay pseudonymous",
    "You contribute under a handle. Other shoppers see the handle, not your real name or email.",
  ],
  [
    "Prices show their work",
    "The public search puts the store, the age and the number of sightings next to each price.",
  ],
  [
    "Old prices don't pass as new",
    "Past 30 days a price is marked old and gets no verdict.",
  ],
  [
    "Not built yet",
    "Weighting prices by a contributor's track record, and a button to dispute a price you think is wrong.",
  ],
];

function Trust() {
  return (
    <section id="trust" className="scroll-mt-20 py-20 lg:py-28">
      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        <h2 className="display max-w-2xl text-4xl sm:text-5xl">
          Trust comes from what you add, not who you are.
        </h2>
        <dl className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2">
          {TRUST.map(([title, body]) => (
            <div key={title} className="border-t-2 border-[#12141a] pt-5">
              <dt className="display text-2xl">{title}</dt>
              <dd className="mt-3 leading-relaxed text-zinc-700">{body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

const PLANNED = [
  ["Local price alerts", "Hear when something you buy changes price at a store near you."],
  ["Public dashboards", "Open views of how local prices move, free to read."],
  ["Research access", "Ways for journalists, academics and food-equity groups to study local prices."],
];

function Vision() {
  return (
    <section className="bg-[var(--oa-paper-deep)] py-20 lg:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-2 lg:gap-20">
        <figure>
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem]">
            <Image
              src={marketCouple}
              alt="Two people choosing gourds at an outdoor market"
              fill
              placeholder="blur"
              sizes="(min-width: 1024px) 540px, 90vw"
              className="object-cover"
            />
          </div>
          <figcaption className="mt-3 text-xs text-zinc-600">
            Stock photo. The people shown are not OpenAisle users.
          </figcaption>
        </figure>
        <div>
          <h2 className="display text-4xl sm:text-5xl">Where this is heading.</h2>
          <p className="mt-5 text-lg leading-relaxed text-zinc-700">
            One person checking the price of grapes is a small thing. A whole neighborhood doing it
            becomes a record of what food costs where they live.
          </p>
          <ul className="mt-8 space-y-5">
            {PLANNED.map(([title, body]) => (
              <li key={title} className="rounded-2xl border border-dashed border-black/25 p-5">
                <p className="tag-label text-[var(--oa-amber-ink)]">Planned</p>
                <p className="mt-2 font-semibold">{title}</p>
                <p className="mt-1 text-sm text-zinc-700">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function ClosingCall() {
  return (
    <section className="px-5 py-20 text-center sm:px-8 lg:py-28">
      <h2 className="display mx-auto max-w-2xl text-4xl sm:text-5xl">
        It works best where you shop.
      </h2>
      <p className="mx-auto mt-5 max-w-xl text-lg text-zinc-700">
        Your area fills in when someone who shops there starts adding prices.
      </p>
      <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link href="/find" className="btn btn-primary">
          Find a price near you
        </Link>
        <Link href={APP_URL} className="btn btn-quiet">
          Add a price
        </Link>
      </div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <SiteShell>
      <Intro />
      <FounderLetter />
      <ThreeIdeas />
      <WhyItMatters />
      <Loop />
      <Trust />
      <Vision />
      <ClosingCall />
    </SiteShell>
  );
}
