import { cn } from "@/lib/utils";
import { isMemberPrice } from "@/lib/receipt/receiptPrice";
import type { ReceiptItem } from "@/lib/receipt/types";

/** The fine print of a receipt line: weight, count, and any discount. */
export function ReceiptPriceDetail({ item, className }: { item: ReceiptItem; className?: string }) {
  const each = item.unitPrice ?? item.totalPrice / (item.quantity || 1);
  const amount = item.unit
    ? `${item.quantity} ${item.unit} at $${each.toFixed(2)}/${item.unit}`
    : item.quantity > 1
      ? `${item.quantity} at $${each.toFixed(2)} each`
      : null;
  if (!amount && !item.regularPrice) return null;

  return (
    <div className={cn("mt-0.5 text-black/50", className)}>
      {amount && <p>{amount}</p>}
      {!!item.regularPrice && (
        <p>
          <span className="font-medium text-emerald-700">
            {item.discountLabel || "On sale"} (-${(item.regularPrice - item.totalPrice).toFixed(2)})
          </span>{" "}
          Reg. ${item.regularPrice.toFixed(2)}
          {isMemberPrice(item) && ", saved as the store's price"}
        </p>
      )}
    </div>
  );
}
