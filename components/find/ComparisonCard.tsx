/**
 * One item across stores, on a shelf tag.
 */

import Image from "next/image";
import Link from "next/link";
import { BetterMove, PriceRows } from "./PriceVerdict";
import { BarcodeRule } from "@/components/landing/illustrations";
import { CartonPlaceholder } from "@/components/landing/drawings";
import type { Comparison } from "@/lib/priceCompare";

/**
 * Product photos come from several hosts (Open Food Facts, our own storage),
 * so they skip the image optimizer rather than needing each host listed.
 */
export function ProductPhoto({
  src,
  alt,
  size,
}: {
  src?: string | null;
  alt: string;
  size: number;
}) {
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-black/10 bg-white"
      style={{ width: size, height: size }}
    >
      {src ? (
        <Image
          src={src}
          alt={alt}
          width={size}
          height={size}
          unoptimized
          className="size-full object-contain p-1"
        />
      ) : (
        <CartonPlaceholder className="size-3/4" />
      )}
    </span>
  );
}

export function ComparisonCard({
  name,
  detail,
  imageUrl,
  comparison,
  now,
  label,
  href,
  sightings,
}: {
  name: string;
  detail?: string;
  imageUrl?: string | null;
  comparison: Comparison;
  now: number;
  /** Says whether this is a real record or a made-up example. */
  label: string;
  href?: string;
  sightings?: Record<string, number>;
}) {
  return (
    <figure className="shelf-tag border border-black/10 p-5 pt-7 text-left sm:p-7 sm:pt-9">
      <figcaption className="flex items-center gap-4">
        <ProductPhoto src={imageUrl} alt="" size={72} />
        <div className="min-w-0 flex-1">
          <p className="tag-label text-[var(--oa-blue-strong)]">{label}</p>
          <p className="display mt-1.5 text-xl">{name}</p>
          {detail && <p className="text-sm text-zinc-600">{detail}</p>}
        </div>
      </figcaption>

      <div className="mt-4 border-t-2 border-[#12141a]">
        <PriceRows rows={comparison.rows.slice(0, 3)} now={now} sightings={sightings} />
      </div>

      <div className="mt-3">
        <BetterMove comparison={comparison} />
      </div>

      <div className="mt-5 flex items-end justify-between gap-4">
        <BarcodeRule className="h-5 w-28 text-zinc-800" />
        {href && (
          <Link href={href} className="text-link text-sm">
            See every store
          </Link>
        )}
      </div>
    </figure>
  );
}
