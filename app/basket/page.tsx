import type { Metadata } from "next";
import Link from "next/link";
import { BasketExample } from "@/components/site/BasketExample";
import { SiteShell } from "@/components/site/SiteShell";
import { APP_BASKET_URL, APP_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Basket",
  description: "Total your whole grocery list at every store nearby, and see which one is cheapest.",
};

export default function BasketPage() {
  return (
    <SiteShell ground="bg-oa-lime" note="The list, prices and stores on this page are examples.">
      <section className="bg-oa-lime text-oa-leaf">
        <div className="site-wrap grid grid-cols-1 items-end gap-x-[52px] gap-y-5 pt-[34px] pb-[52px] min-[761px]:grid-cols-2">
          <h1 className="site-head site-h1">Which store is cheapest for your whole list?</h1>
          <p className="max-w-[27em] text-xl">
            One good price can hide five bad ones. OpenAisle adds up everything you buy at every store
            nearby. Try it with this example, then make your own.
          </p>
        </div>
      </section>

      <BasketExample>
        <Link href={APP_BASKET_URL} className="site-btn mt-5 bg-oa-plum text-white">
          Start your own list
        </Link>
      </BasketExample>

      <section className="bg-oa-lilac">
        <div className="site-wrap flex flex-wrap items-center justify-between gap-6 py-[clamp(44px,5vw,64px)]">
          <div className="max-w-[36em]">
            <h2 className="site-head text-[clamp(30px,3.4vw,42px)]">A total is only as good as its tags</h2>
            <p className="mt-2.5">
              In this example, nobody has priced bread at Fern Street Grocery. One scan from someone who
              shops there would finish the list for everybody. Your store has gaps like that too.
            </p>
          </div>
          <Link href={APP_URL} className="site-btn bg-oa-plum text-white">
            Add a missing price
          </Link>
        </div>
      </section>
    </SiteShell>
  );
}
