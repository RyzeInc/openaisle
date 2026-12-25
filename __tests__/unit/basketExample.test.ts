import { rankBaskets } from "@/lib/basketExample";

const STORES = [
  { name: "Dear", miles: 1, prices: [400, 300] },
  { name: "Cheap", miles: 2, prices: [200, 100] },
  { name: "Gappy", miles: 3, prices: [100, null] },
];

describe("rankBaskets", () => {
  it("totals the amounts and puts the cheapest complete store first", () => {
    const { ranked, best, worst, savingCents } = rankBaskets(STORES, [2, 1]);
    expect(ranked.map((s) => s.name)).toEqual(["Cheap", "Dear", "Gappy"]);
    expect(best.totalCents).toBe(500);
    expect(worst.name).toBe("Dear");
    expect(savingCents).toBe(600);
  });

  it("counts a store as complete when the missing item isn't on the list", () => {
    const { ranked } = rankBaskets(STORES, [1, 0]);
    expect(ranked[0]).toMatchObject({ name: "Gappy", missing: 0, totalCents: 100 });
  });

  it("copes with an empty list", () => {
    expect(rankBaskets(STORES, [0, 0])).toMatchObject({ itemCount: 0, savingCents: 0 });
  });
});
