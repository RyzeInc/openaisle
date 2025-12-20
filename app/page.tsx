import Image from "next/image";
import { SignedIn, SignedOut, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";

export default function Home() {
  return (
    <div className="min-h-dvh bg-zinc-50 text-zinc-950 dark:bg-black dark:text-zinc-50">
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-3">
          <Image
            src="/icons/icon-192.png"
            alt="OpenAisle"
            width={36}
            height={36}
            className="rounded-lg"
          />
          <div className="font-semibold tracking-tight">OpenAisle</div>
        </div>

        <div className="flex items-center gap-3">
          <SignedOut>
            <SignInButton mode="modal">
              <button className="rounded-full border border-black/10 bg-white px-4 py-2 text-sm font-medium hover:bg-black/[0.03] dark:border-white/15 dark:bg-white/10 dark:hover:bg-white/15">
                Sign in
              </button>
            </SignInButton>

            <SignUpButton mode="modal">
              <button className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white hover:bg-black/90 dark:bg-white dark:text-black dark:hover:bg-white/90">
                Sign up
              </button>
            </SignUpButton>
          </SignedOut>

          <SignedIn>
            <UserButton />
          </SignedIn>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-6 pb-16 pt-10">
        <div className="rounded-3xl border border-black/10 bg-white p-8 shadow-sm dark:border-white/10 dark:bg-white/5">
          <h1 className="text-3xl font-semibold tracking-tight">
            Price transparency, before you shop.
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-zinc-600 dark:text-zinc-300">
            Scan barcodes and shelf labels, compare prices across stores, and build baskets that reflect real-world prices.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <SignedIn>
              <a
                href="https://scan.openaisle.app"
                className="inline-flex items-center justify-center rounded-2xl bg-black px-5 py-3 text-sm font-medium text-white hover:bg-black/90 dark:bg-white dark:text-black dark:hover:bg-white/90"
              >
                Open Scanner (PWA)
              </a>

              <a
                href="https://scan.openaisle.app/#scan"
                className="inline-flex items-center justify-center rounded-2xl border border-black/10 bg-white px-5 py-3 text-sm font-medium hover:bg-black/[0.03] dark:border-white/10 dark:bg-white/10 dark:hover:bg-white/15"
              >
                Go to Scan tab
              </a>
            </SignedIn>

            <SignedOut>
              <div className="text-sm text-zinc-600 dark:text-zinc-300">
                Sign in to access the scanner PWA.
              </div>
            </SignedOut>
          </div>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-black/10 bg-white p-5 dark:border-white/10 dark:bg-white/5">
            <div className="font-semibold">Scan</div>
            <div className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
              Capture barcodes and shelf prices fast.
            </div>
          </div>
          <div className="rounded-2xl border border-black/10 bg-white p-5 dark:border-white/10 dark:bg-white/5">
            <div className="font-semibold">Compare</div>
            <div className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
              See what’s cheaper before you go.
            </div>
          </div>
          <div className="rounded-2xl border border-black/10 bg-white p-5 dark:border-white/10 dark:bg-white/5">
            <div className="font-semibold">Basket</div>
            <div className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
              Build a list that reflects real prices.
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
