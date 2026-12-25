import Image from "next/image";

/** A plain carton, for items nobody has photographed yet. */
function Carton() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className="size-3/4">
      <path d="M22 34 L36 16 H76 L80 34 V88 H22 Z" fill="#e9e0f5" />
      <path d="M22 34 L36 16 H76 L80 34 Z" fill="#cdbde3" />
      <rect x="32" y="48" width="38" height="24" rx="3" fill="#fff" />
      <path d="M38 56 h26 M38 64 h16" stroke="#8a5bb0" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Product photos come from several hosts (Open Food Facts, our own storage),
 * so they skip the image optimizer rather than needing each host listed.
 */
export function ProductPhoto({
  src,
  alt,
  className = "",
}: {
  src?: string | null;
  alt: string;
  /** Sets the size. */
  className?: string;
}) {
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden ${className}`}>
      {src ? (
        <Image
          src={src}
          alt={alt}
          width={240}
          height={240}
          unoptimized
          className="size-full object-contain mix-blend-multiply"
        />
      ) : (
        <Carton />
      )}
    </span>
  );
}
