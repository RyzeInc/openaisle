import { cn } from "@/lib/utils";
import { describeDeal, formatDealPrice, type PricedWithDeal } from "@/lib/deal";

/** The sale beside a regular price: "2 for $10.00: $5.00 each". Nothing when there's no sale. */
export function DealLine({ price, className }: { price: PricedWithDeal; className?: string }) {
  const deal = describeDeal(price);
  if (!deal) return null;
  return (
    <span className={cn("block font-medium text-emerald-700", className)}>
      {deal.text}
      {deal.cents !== undefined && `: ${formatDealPrice(deal.cents, price.priceBasis)}`}
      {deal.wasCents !== undefined && `, was $${(deal.wasCents / 100).toFixed(2)}`}
    </span>
  );
}
