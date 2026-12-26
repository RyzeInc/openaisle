import type { Metadata } from "next";
import Image, { type StaticImageData } from "next/image";
import { Art, Milk } from "@/components/site/art";
import { ReceiptExample } from "@/components/site/ReceiptExample";
import { SiteShell } from "@/components/site/SiteShell";
import { Verdict, type VerdictKey } from "@/components/site/ui";

import bags from "@/public/photos/grocery-bags.webp";
import produce from "@/public/photos/picking-produce.webp";
import list from "@/public/photos/shopping-list.webp";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "Look up your list at home, check the tag in the store, then tell your neighbors. No account needed to look.",
};

const STEPS: { photo: StaticImageData; alt: string; crop: string; title: string; body: string }[] = [
  {
    photo: list,
    alt: "A handwritten shopping list and a green pen on a wooden table",
    crop: "aspect-[1/1.19] object-[88%_50%]",
    title: "Look up your list at home",
    body: "Search for anything on it and see what nearby stores charge. You don’t need an account, and you don’t have to scan anything first.",
  },
  {
    photo: produce,
    alt: "A shopper picking up a pineapple in the produce section",
    crop: "aspect-video object-[50%_40%]",
    title: "Check the tag in the store",
    body: "Already there? Scan the shelf tag to see if it’s good, typical or high.",
  },
  {
    photo: bags,
    alt: "Two paper bags full of groceries on a wood floor",
    crop: "aspect-video object-[50%_42%]",
    title: "Tell your neighbors",
    body: "Post a price you saw. They see your made-up OpenAisle name, never your real one.",
  },
];

function Steps() {
  return (
    <>
      <h1 className="site-wrap site-head site-h1 pt-[38px] pb-12">
        <span className="block max-w-[12em]">Check the price before you make the trip</span>
      </h1>
      <ol className="site-wrap grid grid-cols-1 gap-10 pb-[clamp(60px,8vw,100px)] min-[761px]:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] min-[761px]:gap-x-12 min-[761px]:gap-y-14">
        {STEPS.map(({ photo, alt, crop, title, body }, i) => (
          <li key={title} className="min-[761px]:first:row-span-2">
            <Image
              src={photo}
              alt={alt}
              placeholder="blur"
              preload={i === 0}
              sizes="(min-width: 1240px) 600px, (min-width: 761px) 50vw, 100vw"
              className={`w-full rounded-3xl object-cover ${crop}`}
            />
            <h2 className="site-head mt-[22px] mb-2 text-[32px]">
              {i + 1}. {title}
            </h2>
            <p className="max-w-[29em] text-[19px]">{body}</p>
          </li>
        ))}
      </ol>
    </>
  );
}

function Jug({
  color,
  price,
  store,
  verdict,
}: {
  color: string;
  price: string;
  store: string;
  verdict: VerdictKey;
}) {
  return (
    <div className="text-center">
      <Art box="14 8 142 216" className="mx-auto h-auto w-[min(190px,34vw)]">
        <Milk color={color} />
      </Art>
      <p className="mt-5 mb-1.5 font-head text-[clamp(40px,4.4vw,56px)] leading-none font-semibold tracking-[-0.04em]">
        {price}
      </p>
      <p className="mb-2.5 text-[19px] font-medium">{store}</p>
      <Verdict kind={verdict} />
    </div>
  );
}

function SameMilk() {
  return (
    <section className="relative overflow-hidden bg-[linear-gradient(#fff_0_19%,#fff0_19%)] bg-oa-sky text-oa-sea">
      <svg
        aria-hidden
        viewBox="0 0 1280 300"
        preserveAspectRatio="none"
        className="absolute top-[18%] left-0 h-[300px] w-full"
      >
        <path d="M0 0 H1280 V90 C1040 260 820 240 600 160 S180 60 0 190 Z" fill="#fff" />
      </svg>
      <div className="site-wrap relative py-[clamp(64px,8vw,100px)]">
        <h2 className="site-head site-h2 text-center">Same milk. A dollar less.</h2>
        <p className="mt-3.5 mb-11 text-center text-xl">
          When a store is high, we show you one that isn’t.
        </p>
        <div className="mx-auto grid max-w-[960px] grid-cols-[minmax(0,1fr)_minmax(0,.62fr)_minmax(0,1fr)] items-center">
          <Jug color="#8b98a5" price="$4.29" store="Big Lane" verdict="high" />
          <div className="text-center">
            <svg aria-hidden viewBox="0 0 220 60" className="w-full">
              <path
                d="M4 34 C70 8 140 8 206 30 M184 10 L208 31 L180 48"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <p className="leading-[1.3] font-semibold">0.3 miles away</p>
          </div>
          <Jug color="#2f8f5b" price="$3.29" store="Maple Market" verdict="good" />
        </div>
        <p className="mt-[30px] text-center text-[15px]">Example prices and stores</p>
      </div>
    </section>
  );
}

export default function HowItWorksPage() {
  return (
    <SiteShell note="The receipt, prices and stores on this page are examples.">
      <Steps />
      <section className="bg-oa-lilac">
        <ReceiptExample />
      </section>
      <SameMilk />
    </SiteShell>
  );
}
