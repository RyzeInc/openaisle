import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import localFont from "next/font/local";
import { Art, Grapes, Juice, Milk } from "@/components/site/art";
import { RecordTotals } from "@/components/site/LiveRecord";
import { NavLinks, SiteShell, Wordmark } from "@/components/site/SiteShell";
import { Scout, SearchBox } from "@/components/site/ui";

import grapes from "@/public/photos/grapes-in-baskets.webp";

const newsreader = localFont({
  variable: "--font-newsreader",
  src: "../fonts/newsreader.woff2",
  weight: "200 800",
  adjustFontFallback: "Times New Roman",
});
const signature = localFont({ src: "../fonts/homemade-apple.woff2", weight: "400" });

export const metadata: Metadata = {
  title: "Why it matters",
  description:
    "Why OpenAisle exists: a grocery price is printed on the shelf, but only for the store you’re standing in.",
};

const STUDY_URL =
  "https://www.consumerreports.org/money/questionable-business-practices/instacart-ai-pricing-experiment-inflating-grocery-bills-a1142182490/";

function Letter() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] min-[1001px]:grid-cols-[minmax(0,1.72fr)_minmax(0,1fr)]">
      <div className={`${newsreader.variable} bg-[#fdfdfb] px-[clamp(20px,6vw,84px)] pt-[26px] pb-16 text-[#1d2a22]`}>
        <div className="flex items-center justify-between">
          <Wordmark />
          <nav aria-label="Main" className="min-[1001px]:hidden">
            <ul className="flex gap-3.5 text-base font-medium min-[761px]:gap-[22px]">
              <NavLinks wide={false} />
            </ul>
          </nav>
        </div>
        <article className="mt-[clamp(40px,5vw,66px)] max-w-[680px] font-letter">
          <h1 className="mb-7 text-[clamp(40px,4.7vw,60px)] leading-[1.05] tracking-[-0.03em] text-balance">
            I couldn’t tell if the grapes were a good price.
          </h1>
          <div className="space-y-4 text-[23px]">
            <p>
              I was in Aldi, and I didn’t know if it made more sense to buy them there or go to Publix,
              Trader Joe’s, Fresh Market or Walmart instead. From where I stood, I had no way to find
              out.
            </p>
            <p>
              A grocery price is about as public as information gets. It’s printed on the shelf. But
              each tag only tells you about the store you’re already standing in.
            </p>
            <p>
              So I’m building what I wanted in that aisle. You can look things up before you even go to
              the store, and you never have to scan anything first.
            </p>
          </div>
          <p className={`${signature.className} mt-6 text-4xl leading-[1.3] text-[#2f4a3c]`}>Dylan</p>
        </article>
      </div>

      <div className="relative flex min-h-[460px] flex-col justify-between px-[clamp(20px,3vw,36px)] pt-[22px] pb-9">
        <Image
          src={grapes}
          alt="Purple grapes in green market baskets"
          fill
          preload
          placeholder="blur"
          sizes="(min-width: 1001px) 37vw, 100vw"
          className="object-cover object-[50%_60%]"
        />
        <nav
          aria-label="Main"
          className="relative hidden self-end rounded-xl bg-white px-[18px] py-[11px] text-base font-medium min-[1001px]:block"
        >
          <ul className="flex gap-4 whitespace-nowrap">
            <NavLinks wide={false} />
          </ul>
        </nav>
        <div className="relative mt-auto rounded-[22px] bg-white p-[26px]">
          <h2 id="unsure" className="site-head mb-4 text-[32px]">
            What are you not sure about?
          </h2>
          <SearchBox id="about-search" labelledBy="unsure" outlined />
        </div>
      </div>
    </div>
  );
}

function Bag({ total, whose, highlight = false }: { total: string; whose: string; highlight?: boolean }) {
  return (
    <div className="text-center">
      <svg aria-hidden viewBox="0 0 200 250" className="mx-auto block w-full max-w-[210px] overflow-visible font-head">
        <g transform="translate(20 6) scale(.42)">
          <Grapes color="green" />
        </g>
        <g transform="translate(98 -4) scale(.5)">
          <Milk />
        </g>
        <g transform="translate(58 26) scale(.5)">
          <Juice />
        </g>
        <path d="M14 92 H186 L176 250 H24 Z" fill="#c99b67" />
        <path d="M156 92 H186 L176 250 H150 Z" fill="#b28452" />
        <rect x="42" y="132" width="116" height="66" fill={highlight ? "#ffe27a" : "#fff"} />
        <text x="100" y="175" textAnchor="middle" fontWeight="600" fontSize="28" fill="#2c2140">
          {total}
        </text>
      </svg>
      <p className="mt-3.5 font-medium">
        {whose}
        <span className="sr-only">: {total}</span>
      </p>
    </div>
  );
}

function Evidence() {
  return (
    <section className="bg-oa-blush">
      <div className="site-wrap grid grid-cols-1 items-center gap-9 py-[clamp(60px,8vw,104px)] min-[761px]:grid-cols-2 min-[761px]:gap-16">
        <div>
          <h2 className="site-head site-h2">Same store. Same time. Up to 23% more.</h2>
          <div className="mt-5 space-y-3.5 text-xl">
            <p>
              In 2025, Consumer Reports and Groundwork Collaborative had more than 400 volunteers shop on
              Instacart together. Some items cost one person as much as 23% more than another.
            </p>
            <p>
              You couldn’t have told from your own screen, because it only showed your price. Instacart
              stopped offering the pricing technology after the investigation.
            </p>
            <p>
              <strong className="font-semibold">That was online, not on a shelf.</strong> But the lesson
              holds anywhere: a price is only fair if you can compare it.
            </p>
          </div>
          <a href={STUDY_URL} target="_blank" rel="noreferrer" className="site-link mt-3.5">
            Read the Consumer Reports investigation
          </a>
        </div>
        <figure>
          <div className="grid grid-cols-2 gap-5">
            <Bag total="$114.34" whose="One shopper’s total" />
            <Bag total="$123.93" whose="Another’s total" highlight />
          </div>
          <figcaption className="mt-[18px] text-center text-base">
            The same basket at a Seattle-area Safeway on Instacart, from the investigation
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

/** Real records from the first weeks. They are history, so they don't update. */
const FIRST_TAGS = [
  ["Organic chopped kale", "3.99", "Whole Foods"],
  ["Drinking water", "1.43", "Publix"],
  ["Hazelnut spread and breadsticks", "2.99", "CVS"],
  ["Body Armor sports drink", "2.00", "Publix"],
  ["Sour cream and onion chips", "5.69", "CVS"],
  ["Chocolate sandwich cookies", "6.79", "CVS"],
];

function FirstTags() {
  return (
    <section className="bg-oa-shelf text-oa-pine">
      <div className="site-wrap py-[clamp(60px,8vw,100px)]">
        <div className="mb-10 grid grid-cols-1 items-end gap-x-[52px] gap-y-4 min-[761px]:grid-cols-2">
          <h2 className="site-head site-h2">The first real tags</h2>
          <p className="text-xl">
            These aren’t examples. They were logged in Tallahassee, Florida in February 2026. By our own
            30-day rule they’re out of date, and they need somebody to look again.
          </p>
        </div>
        <ul className="grid grid-cols-3 justify-items-center gap-y-[26px] min-[761px]:grid-cols-6">
          {FIRST_TAGS.map(([item, price, store]) => (
            <li key={item} className="site-tag !mt-0 w-[158px] max-w-[94%] px-[13px] py-3">
              <span className="block min-h-[41px] text-[17px] leading-tight">{item}</span>
              <span className="block text-[38px] leading-[1.15] font-semibold tracking-[-0.03em]">
                {price}
              </span>
              <span className="mt-1 block font-site text-sm">{store}</span>
            </li>
          ))}
        </ul>
        <RecordTotals />
      </div>
    </section>
  );
}

function People() {
  return (
    <section className="site-wrap py-[clamp(56px,7vw,92px)]">
      <h2 className="site-head site-h2 mb-[34px]">Who’s behind it</h2>
      <ul className="grid grid-cols-1 gap-7 min-[761px]:grid-cols-2 [&>li]:grid [&>li]:grid-cols-[110px_minmax(0,1fr)] [&>li]:items-center [&>li]:gap-[22px] min-[501px]:[&>li]:grid-cols-[150px_minmax(0,1fr)]">
        <li>
          {/* Holds the place of a photo of Dylan. */}
          <div className="flex aspect-square items-center justify-center rounded-[52%_48%_46%_54%/55%_46%_54%_45%] bg-oa-lilac">
            <Art box="0 0 200 232" className="h-3/4">
              <Grapes />
            </Art>
          </div>
          <div>
            <h3 className="site-head text-3xl">Dylan</h3>
            <p className="mt-1.5">
              Started OpenAisle after standing in Aldi with no idea if the grapes were a good price.
            </p>
          </div>
        </li>
        <li>
          <Scout name="Curious Owl Spark" size={150} className="!h-auto !w-full" />
          <div>
            <h3 className="site-head text-3xl">You, if you like</h3>
            <p className="mt-1.5">
              Everyone who adds a price builds this. Stores and brands don’t get a say in the prices.
            </p>
          </div>
        </li>
      </ul>
    </section>
  );
}

export default function AboutPage() {
  return (
    <SiteShell ownHeader>
      <Letter />
      <Evidence />
      <FirstTags />
      <People />
      <section className="bg-oa-lilac">
        <div className="site-wrap flex flex-wrap items-center justify-between gap-6 py-[clamp(44px,5vw,64px)]">
          <p className="site-head text-[clamp(32px,3.6vw,46px)]">Every price tag should be public.</p>
          <Link href="/charter" className="site-btn bg-oa-plum text-white">
            Read our promises
          </Link>
        </div>
      </section>
    </SiteShell>
  );
}
