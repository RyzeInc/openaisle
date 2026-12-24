import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/landing/SiteShell";

export const metadata: Metadata = {
  title: "Charter",
  description:
    "What OpenAisle promises shoppers, and what happens to the barcodes and photos you scan.",
};

const PROMISES: { title: string; body: string }[] = [
  {
    title: "Looking is free.",
    body: "You can search prices on this website without an account. You never have to scan something first to see what others have paid.",
  },
  {
    title: "Nobody can buy a better spot.",
    body: "No store or brand can pay to rank higher, to be placed in a result or to change a price. No ads, sponsored categories or boosted posts.",
  },
  {
    title: "Your shopping is not our product.",
    body: "We don’t sell your shopping data or hand it to brokers. You contribute under a handle, so other shoppers don’t see your real name or email.",
  },
  {
    title: "Every price shows its work.",
    body: "The public search shows which store a price is from and when it was seen. Past 30 days it is marked old and gets no verdict.",
  },
  {
    title: "We say what we haven’t built.",
    body: "Plans are labelled as plans. We don’t claim a legal status or a certification we don’t hold.",
  },
  {
    title: "We credit what we borrow.",
    body: "Product details, maps and photos that come from other people are named, with their licences.",
  },
  {
    title: "Changes happen in the open.",
    body: "If one of these promises changes, this page will say what changed and when.",
  },
];

function Promises() {
  return (
    <section className="pt-28 pb-20 lg:pt-36 lg:pb-28">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <h1 className="display text-5xl sm:text-6xl">Our charter.</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-zinc-700">
          Seven promises to the people who use OpenAisle. Short on purpose, so you can hold us to
          them.
        </p>
        <ol className="mt-12 space-y-4">
          {PROMISES.map(({ title, body }, i) => (
            <li key={title} className="flex gap-5 rounded-2xl border border-black/10 bg-white p-6">
              <span className="display text-4xl text-[var(--oa-blue-strong)]" aria-hidden>
                {i + 1}
              </span>
              <div>
                <h2 className="display text-2xl">{title}</h2>
                <p className="mt-2 leading-relaxed text-zinc-700">{body}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-sm text-zinc-600">
          First published December 24, 2026. How it all gets paid for is on the{" "}
          <Link href="/money" className="text-link">
            money page
          </Link>
          .
        </p>
      </div>
    </section>
  );
}

const SCANS: [string, string][] = [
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
    <section id="photos" className="scroll-mt-20 bg-[var(--oa-paper-deep)] py-20 lg:py-28">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <h2 className="display text-4xl sm:text-5xl">What happens to what you scan.</h2>
        <dl className="mt-10 space-y-8">
          {SCANS.map(([term, detail]) => (
            <div key={term} className="border-t-2 border-[#12141a] pt-4">
              <dt className="display text-xl">{term}</dt>
              <dd className="mt-2 leading-relaxed text-zinc-700">{detail}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-8 text-sm text-zinc-600">
          This is a plain description of how the app works today. It is not yet a full privacy
          policy.
        </p>
      </div>
    </section>
  );
}

export default function CharterPage() {
  return (
    <SiteShell>
      <Promises />
      <Photos />
    </SiteShell>
  );
}
