import Image from "next/image";
import Link from "next/link";

/**
 * Branded frame for the Clerk auth routes.
 *
 * Clerk's widget ships with its own card, heading and chrome. We hide those
 * (see lib/clerkAppearance.ts) and supply this instead, so signing in looks
 * like the rest of OpenAisle: warm paper, the shelf-tag card with its amber
 * rail, and monospace labels.
 */
export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footnote,
}: {
  eyebrow: string;
  title: React.ReactNode;
  subtitle: string;
  children: React.ReactNode;
  footnote?: React.ReactNode;
}) {
  return (
    <div className="landing relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-5 py-14">
      {/* same paper wash as the marketing hero */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(110%_70%_at_18%_0%,#eef2ff_0%,transparent_55%),radial-gradient(90%_60%_at_92%_8%,#fef6e7_0%,transparent_60%)]"
      />

      <div className="relative w-full max-w-[420px]">
        {/* Wordmark */}
        <Link href="/" className="group mx-auto mb-8 flex w-fit items-center gap-2.5">
          <Image
            src="/icons/icon-192.png"
            alt=""
            width={36}
            height={36}
            className="rounded-[10px] transition-transform group-hover:-rotate-6"
          />
          <span className="text-xl font-bold tracking-tight">
            <span className="text-[#4f6cff]">Open</span>
            <span>Aisle</span>
          </span>
        </Link>

        {/* Heading — ours, not Clerk's (theirs leaks the instance name) */}
        <div className="mb-6 text-center">
          <p className="tag-label text-[#4f6cff]">{eyebrow}</p>
          <h1 className="mt-3 text-[1.75rem] leading-tight font-bold tracking-[-0.02em]">
            {title}
          </h1>
          <p className="mt-2 text-sm text-zinc-500">{subtitle}</p>
        </div>

        {/* The form sits in a shelf tag */}
        <div className="shelf-tag p-6 pt-8 sm:p-7 sm:pt-9">{children}</div>

        {footnote && (
          <p className="mt-6 text-center text-xs leading-relaxed text-zinc-500">
            {footnote}
          </p>
        )}

        <p className="mt-6 text-center">
          <Link
            href="/"
            className="tag-label text-zinc-400 transition-colors hover:text-[#4f6cff]"
          >
            &larr; Back to OpenAisle
          </Link>
        </p>
      </div>
    </div>
  );
}
