import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BadgeArt } from "@/components/gamification/BadgeArt";
import { SiteShell } from "@/components/site/SiteShell";
import { TownMap } from "@/components/site/TownMap";
import { Scout, SearchBox, Verdict, type VerdictKey } from "@/components/site/ui";
import { EXAMPLE_SHOPPERS, type ShopperName } from "@/lib/exampleShoppers";
import { APP_POSTS_URL, APP_URL } from "@/lib/site";

import friends from "@/public/photos/friends-comparing.webp";

export const metadata: Metadata = {
  title: "Neighborhood",
  description:
    "Ask the people who shop there. How neighbors share prices, check each other’s and get thanked for it.",
};

type Post = {
  by: ShopperName;
  when: string;
  text: string;
  price?: { item: string; amount: string; verdict: VerdictKey };
  likes: number;
  replies: { by: ShopperName; text: string }[];
};

const POSTS: Post[] = [
  {
    by: "Sunny Finch Scoop",
    when: "an hour ago",
    text: "Grapes are back down at Maple Market. Get there before the weekend.",
    price: { item: "Red grapes, lb", amount: "$1.98", verdict: "good" },
    likes: 12,
    replies: [
      { by: "Mellow Maple Sprout", text: "Can confirm, just got some. The green ones are $2.29." },
      { by: "Brave Fox Stride", text: "You saved me a trip to Big Lane. Thank you!" },
    ],
  },
  {
    by: "Mellow Maple Sprout",
    when: "this morning",
    text: "Does anybody know who has the cheapest eggs right now?",
    likes: 5,
    replies: [{ by: "Curious Owl Spark", text: "Dot’s, $2.49 a dozen. I scanned them yesterday." }],
  },
  {
    by: "Brave Fox Stride",
    when: "yesterday",
    text: "Heads up, milk went up at Big Lane.",
    price: { item: "Whole milk, gallon", amount: "$4.29", verdict: "high" },
    likes: 8,
    replies: [],
  },
];

function Tally({ count, one, many, path }: { count: number; one: string; many: string; path: string }) {
  if (!count) return null;
  return (
    <span className="flex items-center gap-[7px]">
      <svg aria-hidden viewBox="0 0 24 24" className="size-[22px]">
        <path d={path} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
      {count} {count === 1 ? one : many}
    </span>
  );
}

function PostCard({ by, when, text, price, likes, replies }: Post) {
  return (
    <li className="grid grid-cols-[60px_minmax(0,1fr)] gap-4 border-t border-oa-rule py-5">
      <Scout name={by} size={60} />
      <div>
        <p className="text-base text-[#55506a]">
          <strong className="font-semibold text-oa-night">{by}</strong>, {when}
        </p>
        <p className="mt-[3px] font-head text-[21px] leading-[1.3] font-medium">{text}</p>
        {price && (
          <p className="mt-3 inline-flex flex-wrap items-center gap-x-3.5 gap-y-1.5 rounded-xl border-[1.5px] border-oa-rule px-3 py-2">
            <span>{price.item}</span>
            <span className="font-head text-[23px] leading-none font-semibold">{price.amount}</span>
            <Verdict kind={price.verdict} small />
          </p>
        )}
        <p className="mt-3 flex gap-6 text-base font-medium text-oa-night">
          <Tally
            count={likes}
            one="like"
            many="likes"
            path="M12 20.5 C2 13.5 2.5 5 8 4.5 C10.3 4.3 11.6 6 12 7 C12.4 6 13.7 4.3 16 4.5 C21.5 5 22 13.5 12 20.5 Z"
          />
          <Tally count={replies.length} one="comment" many="comments" path="M4 5 H20 V16 H11 L6.5 20 V16 H4 Z" />
        </p>
        {replies.length > 0 && (
          <ul className="mt-3 space-y-2.5">
            {replies.map((reply) => (
              <li key={reply.by} className="flex items-start gap-2.5">
                <Scout name={reply.by} size={36} />
                <p className="rounded-[4px_16px_16px_16px] bg-[#eef0f8] px-3.5 py-[9px] text-[17px] leading-[1.4]">
                  <strong className="font-semibold">{reply.by}</strong> {reply.text}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

function Conversation() {
  return (
    <div className="site-wrap grid grid-cols-1 items-start gap-[52px] pt-14 pb-[70px] min-[761px]:grid-cols-2">
      <section>
        <h2 className="site-head mb-4 text-4xl !leading-[46px]">What it sounds like</h2>
        <ul>
          {POSTS.map((post) => (
            <PostCard key={post.by} {...post} />
          ))}
        </ul>
        <Link href={APP_POSTS_URL} className="site-btn mt-2 bg-oa-night text-white">
          Join the conversation
        </Link>
      </section>
      <section>
        <h2 className="site-head mb-[22px] text-4xl !leading-[46px]">Around your block</h2>
        <TownMap />
        <p className="mt-3.5 text-base text-[#55506a]">
          The blue dot is you. Example map, posts and prices.
        </p>
      </section>
    </div>
  );
}

const TRUST: { who: ShopperName[]; bars: number; title: string; body: string }[] = [
  {
    who: ["Curious Owl Spark"],
    bars: 1,
    title: "One neighbor saw it",
    body: "Useful, but new. You see which store it’s from and when it was seen.",
  },
  {
    who: ["Curious Owl Spark", "Sunny Finch Scoop"],
    bars: 3,
    title: "Another one agrees",
    body: "When a second person reports the same price, it gets easier to believe.",
  },
  {
    who: ["Curious Owl Spark", "Sunny Finch Scoop", "Mellow Maple Sprout"],
    bars: 5,
    title: "Several agree, with a photo",
    body: "A fresh photo of the tag makes it about as solid as it gets.",
  },
];

function HowTrustWorks() {
  return (
    <section className="bg-oa-sky text-oa-sea">
      <div className="site-wrap py-[clamp(56px,7vw,88px)]">
        <div className="mb-[34px] grid grid-cols-1 items-end gap-x-[52px] gap-y-3.5 min-[761px]:grid-cols-2">
          <h2 className="site-head site-h2">How a price earns trust</h2>
          <p className="text-xl">
            Nobody has to be believed on their word. A price gets stronger each time another neighbor
            sees the same thing.
          </p>
        </div>
        <ol className="grid grid-cols-1 gap-5 min-[761px]:grid-cols-3">
          {TRUST.map(({ who, bars, title, body }) => (
            <li key={title} className="rounded-[20px] bg-white p-[22px]">
              <div className="flex [&>img+img]:-ml-3.5">
                {who.map((name) => (
                  <Scout key={name} name={name} size={66} />
                ))}
              </div>
              <div aria-hidden className="mt-[18px] mb-4 grid grid-cols-5 gap-[5px]">
                {[1, 2, 3, 4, 5].map((n) => (
                  <span key={n} className={`h-3 rounded-md ${n <= bars ? "bg-[#2f9a50]" : "bg-[#e6e9f1]"}`} />
                ))}
              </div>
              <h3 className="site-head text-[26px]">{title}</h3>
              <p className="mt-2">{body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-[26px] max-w-[46em] text-[19px]">
          <strong className="font-semibold">If a price is wrong, scan the tag you see.</strong> Newer
          reports count for more, and after 30 days every price is marked old until somebody looks
          again. A button to dispute a price is planned.
        </p>
      </div>
    </section>
  );
}

const BADGES = [
  { art: "first_scan", name: "First Scan", how: "Your first price", points: 10 },
  { art: "streak_starter", name: "Streak Starter", how: "Three days in a row", points: 15 },
  { art: "multi_store", name: "Multi-Store Shopper", how: "Prices from three stores", points: 50 },
  { art: "price_pioneer", name: "Price Pioneer", how: "Ten prices added", points: 50 },
];

const HELPERS: { who: ShopperName; prices: number; streak: number }[] = [
  { who: "Sunny Finch Scoop", prices: 31, streak: 9 },
  { who: "Mellow Maple Sprout", prices: 24, streak: 4 },
  { who: "Brave Fox Stride", prices: 18, streak: 7 },
];

function ThankYou() {
  return (
    <section className="site-wrap py-[clamp(56px,7vw,92px)]">
      <div className="mb-10 text-center">
        <h2 className="site-head site-h2">A thank-you for looking out</h2>
        <p className="mx-auto mt-3.5 max-w-[33em] text-xl">
          Every price earns points. Keep at it and you collect badges too. Your Aisle Scout, the little
          shopper you dress up yourself, stands in for you here.
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-[26px] min-[761px]:grid-cols-4">
        {BADGES.map(({ art, name, how, points }) => (
          <li key={art} className="text-center">
            <BadgeArt slug={art} size={118} title="" className="mx-auto mb-3" />
            <h3 className="font-head text-[21px] leading-tight font-medium">{name}</h3>
            <p className="mt-1 text-[17px] leading-[1.4] text-oa-soft">{how}</p>
            <p className="mt-1.5 font-head font-semibold">+{points} points</p>
          </li>
        ))}
      </ul>
      <div className="mt-14 grid grid-cols-1 items-center gap-9 rounded-[26px] bg-oa-mist p-[clamp(24px,4vw,48px)] min-[761px]:grid-cols-2 min-[761px]:gap-16">
        <div>
          <h3 className="site-head text-4xl">This week’s most helpful</h3>
          <p className="mt-3 text-[19px]">
            Five points for a price, two more with a photo of the tag, ten for an item nobody had added.
            The list goes by prices added, so the people at the top are saving everybody else a drive.
          </p>
          <p className="mt-3 text-base text-oa-soft">Example neighbors</p>
        </div>
        <ol>
          {HELPERS.map(({ who, prices, streak }, i) => (
            <li
              key={who}
              className="grid grid-cols-[24px_52px_minmax(0,1fr)_auto] items-center gap-3.5 border-t border-oa-rule py-[11px]"
            >
              <span className="font-head text-[21px] font-semibold">{i + 1}</span>
              <Scout name={who} size={52} />
              <span className="font-semibold">
                {who}
                <span className="block text-base font-normal text-oa-soft">{streak}-day streak</span>
              </span>
              <span className="text-right font-head text-[23px] leading-[1.1] font-semibold">
                {prices}
                <span className="block font-site text-[15px] font-normal text-oa-soft">prices</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function PassItOn() {
  return (
    <section className="site-wrap pb-[clamp(56px,7vw,88px)]">
      <div className="grid grid-cols-1 overflow-hidden rounded-3xl bg-oa-lamp text-oa-night min-[761px]:grid-cols-[minmax(0,1.72fr)_minmax(0,1fr)]">
        <Image
          src={friends}
          alt="Two shoppers comparing what’s on a store shelf"
          placeholder="blur"
          sizes="(min-width: 1240px) 750px, (min-width: 761px) 63vw, 100vw"
          className="h-full max-h-[440px] min-h-[300px] w-full object-cover object-[50%_25%]"
        />
        <div className="self-center p-[clamp(28px,4vw,48px)]">
          <h2 className="site-head text-[40px]">Saw a good price? Pass it on.</h2>
          <p className="mt-3.5 mb-[22px] text-[19px]">One tag from you can save somebody a drive.</p>
          <Link href={APP_URL} className="site-btn bg-oa-night text-white">
            Add a price
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function NeighborhoodPage() {
  return (
    <SiteShell
      ground="bg-oa-dusk"
      light
      note="The people, posts, prices and stores on this page are examples. The badges and points are the real ones."
    >
      <section className="bg-oa-dusk text-white">
        <div className="site-wrap grid grid-cols-1 items-end gap-x-[52px] gap-y-6 pt-[34px] pb-[52px] min-[761px]:grid-cols-2">
          <h1 className="site-head site-h1">Ask the people who shop there</h1>
          <div>
            <p className="mb-4 text-[19px]">
              Ask a question, share a find, or thank somebody. You get a made-up
              name, like {EXAMPLE_SHOPPERS[0]}, so nobody sees your real one.
            </p>
            <SearchBox id="hood-search" buttonClass="bg-oa-lamp text-oa-night" />
          </div>
        </div>
      </section>
      <Conversation />
      <HowTrustWorks />
      <ThankYou />
      <PassItOn />
    </SiteShell>
  );
}
