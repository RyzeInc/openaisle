/**
 * How a recorded price is described on the public site.
 */

import { Verdict, type VerdictKey } from "@/components/site/ui";
import type { JudgedPrice } from "@/lib/priceCompare";

const KINDS = { cheapest: "good", typical: "typical", high: "high" } as const;

/** Nothing at all when there is no other recent price to judge it against. */
export function PriceVerdict({
  price,
  small,
}: {
  price: Pick<JudgedPrice, "verdict" | "isStale">;
  small?: boolean;
}) {
  const kind: VerdictKey | null = price.isStale ? "old" : price.verdict && KINDS[price.verdict];
  return kind ? <Verdict kind={kind} small={small} /> : null;
}
