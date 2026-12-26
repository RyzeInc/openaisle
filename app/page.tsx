import Image from "next/image";
import Link from "next/link";
import { Gaegu } from "next/font/google";
import { Art, Grapes, type GRAPE_COLORS, type Mood } from "@/components/site/art";
import { HeroTags } from "@/components/site/HeroTags";
import { PriceCount } from "@/components/site/LiveRecord";
import { SiteShell } from "@/components/site/SiteShell";
import { Street } from "@/components/site/Street";
import { Scout, SearchBox, Verdict, type VerdictKey } from "@/components/site/ui";
import type { ShopperName } from "@/lib/exampleShoppers";
import { APP_URL } from "@/lib/site";

import friends from "@/public/photos/friends-comparing.webp";

const gaegu = Gaegu({ subsets: ["latin"], weight: "700" });

function Hero() {
  return (
    <section className="bg-oa-lilac">
      <HeroTags />
      <div className="bg-oa-plum text-white">
        <div className="site-wrap grid grid-cols-1 items-center gap-x-[52px] gap-y-[22px] pt-[38px] pb-[42px] min-[761px]:grid-cols-2">
          <h1 className="site-head site-h1">Buy the grapes here, or keep driving?</h1>
          <div>
            <p className="mb-4 text-[19px]">
              You shouldn’t have to visit five stores to find out. Look it up before you go.
            </p>
            <SearchBox id="home-search" />
          </div>
        </div>
      </div>
    </section>
  );
}

const FACES: {
  mood: Mood;
  color: keyof typeof GRAPE_COLORS;
  blob: string;
  says: string;
  price: string;
  verdict: VerdictKey;
  meaning: string;
}[] = [
  {
    mood: "happy",
    color: "green",
    blob: "bg-oa-lime rounded-[52%_48%_46%_54%/55%_46%_54%_45%]",
    says: "Yes, go!",
    price: "$1.98 at Maple Market",
    verdict: "good",
    meaning: "Less than most stores near you",
  },
  {
    mood: "plain",
    color: "purple",
    blob: "bg-oa-lilac rounded-[46%_54%_52%_48%/48%_56%_44%_52%]",
    says: "Just okay",
    price: "$2.79 at Corner Fresh",
    verdict: "typical",
    meaning: "About what most stores charge",
  },
  {
    mood: "shocked",
    color: "red",
    blob: "bg-oa-blush rounded-[55%_45%_49%_51%/46%_52%_48%_54%]",
    says: "Oh no",
    price: "$3.99 at Big Lane",
    verdict: "high",
    meaning: "More than most stores near you",
  },
];

function GoodPrice() {
  return (
    <section className="site-wrap py-[clamp(64px,8vw,104px)]">
      <h2 className="site-head site-h2 mb-[38px] text-center">Find out if it’s a good price</h2>
      <ul className="grid grid-cols-1 gap-[30px] min-[761px]:grid-cols-3 min-[761px]:gap-9">
        {FACES.map(({ mood, color, blob, says, price, verdict, meaning }) => (
          <li
            key={mood}
            className="grid grid-cols-[150px_minmax(0,1fr)] items-center gap-4 min-[761px]:block min-[761px]:text-center"
          >
            <div className="relative mx-auto aspect-[300/276] w-full max-w-[300px]">
              <div className={`absolute inset-x-[5%] top-[5%] bottom-[1%] ${blob}`} />
              <Art
                box="-4 0 208 257"
                label={`Grapes with a ${mood} face`}
                className="absolute top-[2%] left-[15%] h-[94%] w-[70%]"
              >
                <Grapes color={color} mood={mood} />
              </Art>
            </div>
            <div>
              <p className={`${gaegu.className} mt-3.5 mb-3 text-[42px] leading-none`}>{says}</p>
              <p className="mb-3 font-head text-2xl leading-tight font-medium">{price}</p>
              <Verdict kind={verdict} />
              <p className="mt-3 text-oa-soft">{meaning}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-9 text-center text-[15px] text-oa-soft">Example prices and stores</p>
    </section>
  );
}

const STORY: {
  who: ShopperName;
  tag: string;
  when: string;
  title: string;
  body: string;
  cheaper?: boolean;
}[] = [
  {
    who: "Sunny Finch Scoop",
    tag: "Grapes, lb",
    when: "8:10 in the morning",
    title: "Sunny Finch Scoop scans the grapes",
    body: "It takes a few seconds at Maple Market. The price is now public.",
  },
  {
    who: "Mellow Maple Sprout",
    tag: "2 neighbors agree",
    when: "Just after lunch",
    title: "Mellow Maple Sprout sees the same tag",
    body: "Two people agree, so everyone can trust the price a little more.",
  },
  {
    who: "Brave Fox Stride",
    tag: "$2.01 less a pound",
    when: "5:15, before dinner",
    title: "Brave Fox Stride skips the wrong store",
    body: "A parent across town was headed to Big Lane, where grapes are $3.99.",
    cheaper: true,
  },
];

function OnePriceTag() {
  return (
    <section className="bg-oa-shelf py-[clamp(56px,7vw,92px)] text-oa-pine">
      <h2 className="site-wrap site-head site-h2 mb-[46px] text-center">What one price tag can do</h2>
      <ol className="grid grid-cols-1 gap-10 min-[761px]:grid-cols-3 min-[761px]:gap-0">
        {STORY.map(({ who, tag, when, title, body, cheaper }) => (
          <li key={who} className="flex flex-col items-center text-center">
            <Scout name={who} size={148} className="-mb-0.5" />
            <div className="site-rail h-[52px] w-full">
              <p className={`site-tag h-[84px] w-[172px] px-3 py-[9px] ${cheaper ? "!bg-oa-tag" : ""}`}>
                <span className="block text-base leading-[1.15] whitespace-nowrap">{tag}</span>
                <span className="block text-[40px] leading-[1.1] font-semibold tracking-[-0.03em]">1.98</span>
              </p>
            </div>
            <div className="mt-9 max-w-[330px] px-[22px] pt-[22px]">
              <p className="text-base text-[#3f5f67]">{when}</p>
              <h3 className="site-head mt-1 mb-2 text-[27px]">{title}</h3>
              <p>{body}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="site-wrap mt-11 text-center">
        <p className="site-head mb-[22px] text-[clamp(26px,2.8vw,36px)]">
          They’ve never met. They just helped each other.
        </p>
        <Link href="/neighborhood" className="site-btn bg-oa-pine text-white">
          Meet the neighbors
        </Link>
        <p className="mt-5 text-[15px]">Example people, prices and stores</p>
      </div>
    </section>
  );
}

function KnowBeforeYouGo() {
  return (
    <section className="bg-oa-mist">
      <div className="site-wrap grid grid-cols-1 items-center gap-[34px] py-[clamp(56px,7vw,96px)] min-[761px]:grid-cols-[minmax(0,1fr)_minmax(0,.86fr)] min-[761px]:gap-[72px]">
        <div>
          <h2 className="site-head site-h2">Know before you go</h2>
          <p className="mt-5 mb-[30px] max-w-[25em] text-[21px]">
            OpenAisle puts the stores near you side by side, so you can pick one before you leave the
            house. Bring your whole list, and it adds up the total at each one.
          </p>
          <div className="flex flex-wrap items-center gap-x-[26px] gap-y-3.5">
            <Link href="/basket" className="site-btn bg-oa-plum text-white">
              Compare a basket
            </Link>
            <Link href="/find" className="site-link">
              See single prices
            </Link>
          </div>
        </div>
        <Image
          src={friends}
          alt="Two shoppers comparing what’s on a store shelf"
          placeholder="blur"
          sizes="(min-width: 1240px) 510px, (min-width: 761px) 42vw, 100vw"
          className="aspect-[4/4.5] w-full rounded-3xl object-cover object-[56%_50%]"
        />
      </div>
    </section>
  );
}

function YourStreet() {
  return (
    <section className="bg-oa-dusk text-white">
      <div className="site-wrap pt-[clamp(60px,8vw,100px)] text-center">
        <h2 className="site-head site-h1">Somebody on your street knows</h2>
        <p className="mx-auto mt-4 mb-[26px] max-w-[32em] text-xl">
          OpenAisle has <PriceCount /> so far. It only works if neighbors fill in the rest, and your
          store could be next.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href={APP_URL} className="site-btn bg-oa-lamp text-oa-night">
            Add your first price
          </Link>
          <Link href="/about" className="site-btn bg-oa-night text-white">
            Why it matters
          </Link>
        </div>
      </div>
      <Street />
    </section>
  );
}

export default function Home() {
  return (
    <SiteShell
      ground="bg-oa-lilac"
      note="The people, posts, prices and stores on this page are examples, apart from the count of real prices."
    >
      <Hero />
      <GoodPrice />
      <OnePriceTag />
      <KnowBeforeYouGo />
      <YourStreet />
    </SiteShell>
  );
}
