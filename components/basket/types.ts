import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import { formatPrice } from "@/lib/priceCompare";

type Comparison = FunctionReturnType<typeof api.baskets.getBasketComparison>;
export type BasketLine = Comparison["lines"][number];
export type BasketStore = Comparison["stores"][number] & { distance?: number };

export const money = formatPrice;
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
