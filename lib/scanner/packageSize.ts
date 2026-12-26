/**
 * Package sizes as printed on tags and receipts, turned into numbers.
 */

import { convertUnit, readUnit, SIZE_UNIT_PATTERN } from "../units";

export interface PackageSize {
  min: number;
  /** Absent for "4 lbs or more". */
  max?: number;
  unit: string;
}

const NUMBER = String.raw`\d+(?:\.\d+)?|\.\d+|\d\/\d`;
const SIZE = String.raw`(?:(${NUMBER})\s*(?:-|–|or|to)\s*)?(${NUMBER})[\s-]*(${SIZE_UNIT_PATTERN})\b`;

const toNumber = (text: string) => {
  const [top, bottom] = text.split("/");
  return bottom ? Number(top) / Number(bottom) : Number(text);
};

const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * What one package holds. "6-pk. 16-oz bot." is 96 oz, because that is what
 * the price pays for. "6 or 8-oz pkg." covers two sizes, so min and max differ.
 */
export function parsePackageSize(
  sizeText?: string | null,
  options: {
    alternatives?: string[];
    packCount?: number | null;
    /** The unit price's unit. "6 rolls, 450 sq ft" is 450 sq ft when priced by the foot. */
    unit?: string | null;
  } = {},
): PackageSize | null {
  const text = sizeText ?? "";

  // "4-6-16 OZ" is 4 to a case, 6 to a pack, 16 oz each.
  const casePackSize = text.match(new RegExp(String.raw`^\s*\d+-(\d+)-(${NUMBER})\s*(${SIZE_UNIT_PATTERN})\b`, "i"));
  const packs = text.match(/(\d+)[\s-]*(?:pk|pack|x)\b/i);
  const pack = Number(casePackSize?.[1] ?? packs?.[1] ?? options.packCount ?? 1) || 1;

  const found = [casePackSize ? `${casePackSize[2]} ${casePackSize[3]}` : text, ...(options.alternatives ?? [])]
    .map((candidate) => {
      const sizes = [...candidate.replace(/^\s*\d+[\s-]*(?:pk|pack|x)\b\.?/i, "").matchAll(new RegExp(SIZE, "gi"))].map((m) => ({
        low: toNumber(m[1] ?? m[2]),
        high: toNumber(m[2]),
        unit: readUnit(m[3]) ?? m[3],
      }));
      return sizes.find((size) => options.unit && convertUnit(1, size.unit, options.unit) !== null) ?? sizes[0];
    })
    .filter((size) => size !== undefined);
  if (!found.length) return null;

  const { unit } = found[0];
  const same = found.filter((size) => size.unit === unit);
  const times = ["ct", "dozen", "roll", "load"].includes(unit) ? 1 : pack;
  const min = round(Math.min(...same.map((size) => size.low)) * times);
  const max = round(Math.max(...same.map((size) => size.high)) * times);
  if (!(min > 0)) return null;
  return /\bor more\b|\+/i.test(text) ? { min, unit } : { min, max, unit };
}
