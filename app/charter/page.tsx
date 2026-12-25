import type { Metadata } from "next";
import Image from "next/image";
import { SiteShell } from "@/components/site/SiteShell";

import squash from "@/public/photos/squash-sign.webp";

export const metadata: Metadata = {
  title: "Our promises",
  description:
    "What OpenAisle promises shoppers, who pays for it, and what happens to the barcodes and photos you scan.",
};

function Intro() {
  return (
    <section className="bg-oa-lilac">
      <div className="site-wrap grid grid-cols-1 items-center gap-[34px] pt-[34px] pb-[clamp(56px,7vw,88px)] min-[761px]:grid-cols-[minmax(0,1fr)_minmax(0,.86fr)] min-[761px]:gap-14">
        <div>
          <h1 className="site-head text-[clamp(50px,6.9vw,90px)] !leading-[.96]">
            Every price tag should be public.
          </h1>
          <p className="mt-[26px] max-w-[24em] text-[21px]">
            So we’re putting them all in one place, where anyone can look one up for free.
          </p>
        </div>
        <Image
          src={squash}
          alt="A handwritten sign on a crate of squash, 3.50 a pound"
          preload
          placeholder="blur"
          sizes="(min-width: 1240px) 520px, (min-width: 761px) 43vw, 100vw"
          className="aspect-square w-full rounded-3xl object-cover object-[47%_50%]"
        />
      </div>
    </section>
  );
}

/** Changing one of these means saying so on this page. That's the last promise. */
const PROMISES: [title: string, body: string][] = [
  [
    "Looking is free",
    "You can search prices on this website without an account. You never have to scan something first to see what others have paid.",
  ],
  [
    "Nobody can buy a better spot",
    "No store or brand can pay to rank higher, to be placed in a result or to change a price. No ads, sponsored categories or boosted posts.",
  ],
  [
    "Your shopping is not our product",
    "We don’t sell your shopping data or hand it to brokers. You contribute under a handle, so other shoppers don’t see your real name or email.",
  ],
  [
    "Every price shows its work",
    "The public search shows which store a price is from and when it was seen. Past 30 days it is marked old and gets no verdict.",
  ],
  [
    "We say what we haven’t built",
    "Plans are labelled as plans. We don’t claim a legal status or a certification we don’t hold.",
  ],
  [
    "We credit what we borrow",
    "Product details, maps and photos that come from other people are named, with their licences.",
  ],
  [
    "Changes happen in the open",
    "If one of these promises changes, this page will say what changed and when.",
  ],
];

function Promises() {
  return (
    <section className="site-wrap grid grid-cols-1 items-start gap-x-[70px] gap-y-[30px] py-[clamp(56px,7vw,92px)] min-[761px]:grid-cols-2">
      <div>
        <h2 className="site-head site-h2 max-w-[9em]">What we promise, so you can hold us to it</h2>
        <p className="mt-5 text-base text-oa-soft">First published December 24, 2026.</p>
      </div>
      <ol className="border-b-[1.5px] border-oa-plum">
        {PROMISES.map(([title, body], i) => (
          <li key={title} className="grid grid-cols-[46px_1fr] border-t-[1.5px] border-oa-plum py-5">
            <span aria-hidden className="font-head text-3xl leading-none font-medium">
              {i + 1}
            </span>
            <div>
              <h3 className="font-head text-2xl leading-[1.15] font-medium">{title}</h3>
              <p className="mt-1.5">{body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const COSTS: [what: string, who: string][] = [
  ["Website hosting", "Vercel"],
  ["The database", "Convex"],
  ["Sign-in", "Clerk"],
  ["Reading tags and receipts", "Anthropic or Groq, charged by use"],
  ["The web address", "Domain registration"],
];

function Money() {
  return (
    <section id="money" className="bg-oa-lime text-oa-leaf">
      <div className="site-wrap grid grid-cols-1 items-start gap-9 py-[clamp(56px,7vw,92px)] min-[761px]:grid-cols-2 min-[761px]:gap-16">
        <div className="space-y-3.5 text-xl">
          <h2 className="site-head site-h2 mb-[18px]">Who pays for this?</h2>
          <p>
            Right now, the people building it do. OpenAisle doesn’t earn any money today, and no store or
            brand is paying to be here.
          </p>
          <p>
            Running costs grow as more people use it, so at some point it may need income. If it does,
            this page will say so before it starts, and looking up prices will stay free.
          </p>
        </div>
        <div>
          <h3 className="site-head mb-2.5 text-[28px]">What it costs to run</h3>
          <dl className="border-b-[1.5px] border-oa-leaf">
            {COSTS.map(([what, who]) => (
              <div
                key={what}
                className="flex flex-wrap justify-between gap-x-6 border-t-[1.5px] border-oa-leaf py-3"
              >
                <dt className="font-medium">{what}</dt>
                <dd>{who}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3.5 text-[17px]">
            We haven’t published monthly figures yet. When we do, they’ll go here.
          </p>
        </div>
      </div>
    </section>
  );
}

const NEVER: [what: string, why: string][] = [
  ["Paid spots", "A store can’t buy its way to the top of your search."],
  ["Ads and boosted posts", "No banners, no sponsored aisles, nothing dressed up as a neighbor."],
  ["Selling your data", "What you buy and look up isn’t for sale."],
];

function TurnedDown() {
  return (
    <section className="bg-oa-plum text-white">
      <div className="site-wrap py-[clamp(56px,7vw,88px)]">
        <h2 className="site-head site-h2 mb-[34px]">What we’ll turn down</h2>
        <ul className="grid grid-cols-1 gap-[30px] min-[761px]:grid-cols-3 min-[761px]:gap-9">
          {NEVER.map(([what, why]) => (
            <li key={what} className="border-t-2 border-white pt-[18px]">
              <h3 className="site-head flex items-center gap-3 text-3xl">
                <svg aria-hidden viewBox="0 0 30 30" className="size-7 shrink-0">
                  <path d="M5 5 L25 25 M25 5 L5 25" stroke="#f3a3b1" strokeWidth="5" strokeLinecap="round" />
                </svg>
                {what}
              </h3>
              <p className="mt-2.5 text-[19px]">{why}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const SCANS: [term: string, detail: string][] = [
  [
    "Barcodes",
    "Read on your phone. The number is sent to our server to find the product, and may be looked up in Open Food Facts and similar open databases.",
  ],
  [
    "Price tag and receipt photos",
    "Sent to our server, and read by an AI service run by another company (Anthropic or Groq).",
  ],
  [
    "Saved tag photos",
    "When you save a scanned price tag, we keep the photo and use it to improve the reader. It may be stored in Google Drive or in our database.",
  ],
  [
    "What to leave out",
    "Frame the tag, not people. Don’t photograph anything with your name, card number or loyalty number on it unless you’re happy for us to hold that image.",
  ],
];

function Photos() {
  return (
    <section id="photos" className="site-wrap py-[clamp(56px,7vw,92px)]">
      <h2 className="site-head site-h2 max-w-[12em]">What happens to what you scan</h2>
      <dl className="mt-9 grid grid-cols-1 gap-x-[52px] gap-y-8 min-[761px]:grid-cols-2">
        {SCANS.map(([term, detail]) => (
          <div key={term} className="border-t-[1.5px] border-oa-plum pt-4">
            <dt className="font-head text-2xl font-medium">{term}</dt>
            <dd className="mt-1.5">{detail}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-8 text-base text-oa-soft">
        This is a plain description of how the app works today. It is not yet a full privacy policy.
      </p>
    </section>
  );
}

export default function CharterPage() {
  return (
    <SiteShell ground="bg-oa-lilac">
      <Intro />
      <Promises />
      <Money />
      <TurnedDown />
      <Photos />
    </SiteShell>
  );
}
