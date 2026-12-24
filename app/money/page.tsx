import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/landing/SiteShell";

export const metadata: Metadata = {
  title: "Money",
  description: "What OpenAisle costs to run, who pays, and what happens if that changes.",
};

const COSTS: [string, string][] = [
  ["Website hosting", "Vercel"],
  ["Database", "Convex"],
  ["Sign-in", "Clerk"],
  ["Reading price tags and receipts", "AI services from Anthropic or Groq, charged by use"],
  ["The web address", "Domain registration"],
];

function Today() {
  return (
    <section className="pt-28 pb-20 lg:pt-36">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <h1 className="display text-5xl sm:text-6xl">Follow the money.</h1>
        <p className="mt-6 text-xl leading-relaxed text-zinc-800">
          OpenAisle doesn&rsquo;t earn money today. Looking things up costs you nothing, and no store
          or brand is paying to be here. The people building it carry the running costs.
        </p>

        <div className="receipt-paper mt-12 px-6 py-8 sm:px-10">
          <h2 className="tag-label text-zinc-600">What it takes to run</h2>
          <dl className="mt-5">
            {COSTS.map(([item, who]) => (
              <div
                key={item}
                className="flex flex-col gap-1 border-b border-dashed border-black/20 py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
              >
                <dt className="font-semibold">{item}</dt>
                <dd className="text-zinc-700 sm:text-right">{who}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-sm text-zinc-600">
            We haven&rsquo;t published monthly figures yet. When we do, they&rsquo;ll go here.
          </p>
        </div>
      </div>
    </section>
  );
}

const NEVER = [
  "Paid placement or paid ranking",
  "Ads, sponsored categories or boosted posts",
  "Selling your shopping data",
];

function IfItChanges() {
  return (
    <section className="bg-[#12141a] text-white">
      <div aria-hidden className="shelf-rail border-b border-white/15" />
      <div className="mx-auto max-w-3xl px-5 py-20 sm:px-8 lg:py-28">
        <h2 className="display text-4xl sm:text-5xl">If that changes.</h2>
        <p className="mt-6 text-lg leading-relaxed text-zinc-300">
          Running costs grow as more people use it, and at some point OpenAisle may need income. If
          it does, this page will say so before it starts, looking up prices will stay free, and the{" "}
          <Link href="/charter" className="font-semibold text-white underline underline-offset-4">
            charter
          </Link>{" "}
          will still apply.
        </p>
        <h3 className="tag-label mt-10 text-[var(--oa-amber)]">Where it won&rsquo;t come from</h3>
        <ul className="mt-4 space-y-3">
          {NEVER.map((item) => (
            <li key={item} className="display border-t border-white/15 pt-3 text-2xl">
              {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Help() {
  return (
    <section className="px-5 py-20 text-center sm:px-8 lg:py-28">
      <h2 className="display mx-auto max-w-2xl text-4xl sm:text-5xl">
        The most useful thing you can give is a price.
      </h2>
      <p className="mx-auto mt-5 max-w-xl text-lg text-zinc-700">
        One shelf tag from your store helps the next person who looks.
      </p>
      <div className="mt-9">
        <Link href="/find" className="btn btn-primary">
          Find a price near you
        </Link>
      </div>
    </section>
  );
}

export default function MoneyPage() {
  return (
    <SiteShell>
      <Today />
      <IfItChanges />
      <Help />
    </SiteShell>
  );
}
