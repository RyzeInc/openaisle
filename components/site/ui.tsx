/**
 * Small pieces used on more than one public page.
 */

import Form from "next/form";
import Image from "next/image";

const VERDICTS = {
  good: { label: "Good price", look: "bg-[#cdeed8] text-[#125430]" },
  typical: { label: "Typical", look: "bg-[#e6e1ee] text-oa-plum" },
  high: { label: "High", look: "bg-[#fbd9cd] text-[#8c2d14]" },
  old: { label: "Old price", look: "bg-[#ece9f0] text-oa-soft" },
} as const;

export type VerdictKey = keyof typeof VERDICTS;

export function Verdict({ kind, small = false }: { kind: VerdictKey; small?: boolean }) {
  const { label, look } = VERDICTS[kind];
  return (
    <span
      className={`inline-block rounded-[9px] font-head leading-tight font-medium whitespace-nowrap ${look} ${
        small ? "px-[9px] py-[5px] text-[15px]" : "px-3.5 py-[7px] text-[17px]"
      }`}
    >
      {label}
    </span>
  );
}

/** The example shoppers. The art is exported from the app's own avatars. */
export type ScoutName = "corner_lot" | "quietmaple" | "tworowsback" | "aisle_nine";

export function Scout({
  name,
  size,
  className = "",
}: {
  name: ScoutName;
  size: number;
  className?: string;
}) {
  return (
    <Image
      src={`/scouts/${name}.webp`}
      alt=""
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

/** A plain GET form to /find, so it works before JavaScript loads. */
export function SearchBox({
  id,
  outlined = false,
  buttonClass = "bg-oa-pear text-oa-leaf",
  labelledBy,
}: {
  id: string;
  /** For white backgrounds. */
  outlined?: boolean;
  buttonClass?: string;
  /** Set when a visible heading already labels the field. */
  labelledBy?: string;
}) {
  return (
    <Form action="/find" role="search">
      {!labelledBy && (
        <label htmlFor={id} className="sr-only">
          Search for an item
        </label>
      )}
      <div className={`site-search ${outlined ? "border-2 border-oa-plum" : ""}`}>
        <input
          id={id}
          name="q"
          type="search"
          autoComplete="off"
          enterKeyHint="search"
          placeholder="Red grapes"
          aria-labelledby={labelledBy}
        />
        <button type="submit" className={`site-btn ${buttonClass}`}>
          Find
        </button>
      </div>
    </Form>
  );
}
