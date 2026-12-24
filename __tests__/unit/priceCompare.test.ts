import {
  STALE_AFTER_DAYS,
  basisSuffix,
  biggestGap,
  comparePrices,
  formatPrice,
  streetLabel,
  timeAgo,
  type PriceRow,
} from "@/lib/priceCompare";

const NOW = Date.UTC(2026, 11, 24, 12);
const DAY = 86_400_000;

function row(storeId: string, priceCents: number, daysAgo = 1, priceBasis?: string): PriceRow {
  return { storeId, storeName: storeId, priceCents, priceBasis, observedAt: NOW - daysAgo * DAY };
}

const verdicts = (rows: PriceRow[]) =>
  Object.fromEntries(comparePrices(rows, NOW).rows.map((r) => [r.storeId, r.verdict]));

describe("comparePrices", () => {
  it("labels the lowest price cheapest and one well above the middle high", () => {
    expect(verdicts([row("a", 300), row("b", 320), row("c", 420)])).toEqual({
      a: "cheapest",
      b: "typical",
      c: "high",
    });
  });

  it("reports the saving between the best and worst recent price", () => {
    const result = comparePrices([row("a", 399), row("b", 319)], NOW);
    expect(result.best?.storeId).toBe("b");
    expect(result.worst?.storeId).toBe("a");
    expect(result.savingCents).toBe(80);
  });

  it("gives no verdict when only one store has a price", () => {
    const result = comparePrices([row("a", 300)], NOW);
    expect(result.rows[0].verdict).toBeNull();
    expect(result.best).toBeNull();
  });

  it("does not crown a winner when every store charges the same", () => {
    const result = comparePrices([row("a", 300), row("b", 300)], NOW);
    expect(result.rows.map((r) => r.verdict)).toEqual(["typical", "typical"]);
    expect(result.best).toBeNull();
    expect(result.savingCents).toBe(0);
  });

  it("leaves old prices out of the verdict, even when they are the lowest", () => {
    const result = comparePrices(
      [row("old", 100, STALE_AFTER_DAYS + 1), row("a", 300), row("b", 350)],
      NOW,
    );
    expect(result.best?.storeId).toBe("a");
    const old = result.rows.find((r) => r.storeId === "old");
    expect(old).toMatchObject({ isStale: true, verdict: null });
    expect(result.rows[result.rows.length - 1].storeId).toBe("old");
  });

  it("never ranks a per-pound price against a per-item one", () => {
    const result = comparePrices(
      [row("a", 300), row("b", 350), row("weighed", 149, 1, "lb")],
      NOW,
    );
    expect(result.best?.storeId).toBe("a");
    expect(result.rows.find((r) => r.storeId === "weighed")?.verdict).toBeNull();
    expect(result.rankedCount).toBe(2);
  });

  it("keeps only the latest price for each store", () => {
    const result = comparePrices([row("a", 500, 9), row("a", 300, 1), row("b", 400)], NOW);
    expect(result.rows).toHaveLength(2);
    expect(result.best?.storeId).toBe("a");
  });
});

describe("biggestGap", () => {
  const product = (productId: string, rows: PriceRow[]) => ({ productId, name: productId, rows });

  it("picks the widest gap among prices from the past week", () => {
    const gap = biggestGap(
      [
        product("milk", [row("a", 300), row("b", 380)]),
        product("eggs", [row("a", 200), row("b", 500, 20)]),
        product("tea", [row("a", 200), row("b", 320)]),
      ],
      NOW,
    );
    expect(gap).toMatchObject({ productId: "tea", gapCents: 120 });
  });

  it("returns null when nothing can honestly be compared", () => {
    expect(biggestGap([product("milk", [row("a", 300)])], NOW)).toBeNull();
    expect(biggestGap([], NOW)).toBeNull();
  });
});

describe("formatting", () => {
  it("formats cents and units", () => {
    expect(formatPrice(5)).toBe("$0.05");
    expect(formatPrice(1299)).toBe("$12.99");
    expect(basisSuffix("lb")).toBe("/lb");
    expect(basisSuffix("each")).toBe("");
    expect(basisSuffix(undefined)).toBe("");
  });

  it("describes how old a price is", () => {
    expect(timeAgo(NOW, NOW)).toBe("today");
    expect(timeAgo(NOW + DAY, NOW)).toBe("today");
    expect(timeAgo(NOW - DAY, NOW)).toBe("yesterday");
    expect(timeAgo(NOW - 6 * DAY, NOW)).toBe("6 days ago");
    expect(timeAgo(NOW - 21 * DAY, NOW)).toBe("3 weeks ago");
    expect(timeAgo(NOW - 90 * DAY, NOW)).toBe("3 months ago");
    expect(timeAgo(NOW - 800 * DAY, NOW)).toBe("over a year ago");
  });

  it("finds the street in the addresses we store", () => {
    expect(streetLabel("3122-600, Mahan Drive, Tallahassee, FL, 32308-5508")).toBe("Mahan Drive");
    expect(streetLabel("1390, Unit 7, Village Square Boulevard, Tallahassee, FL")).toBe(
      "Village Square Boulevard",
    );
    expect(streetLabel("12 Main Street, Ocala, FL")).toBe("Main Street");
    expect(streetLabel("Tallahassee, FL")).toBeUndefined();
    expect(streetLabel(undefined)).toBeUndefined();
  });
});
