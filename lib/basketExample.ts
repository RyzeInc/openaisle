/**
 * Ranking for the example basket on the public site.
 */

export type ExampleStore = {
  name: string;
  miles: number;
  /** Cents per item, in list order. Null where nobody has priced it. */
  prices: (number | null)[];
};

export type RankedStore = ExampleStore & {
  totalCents: number;
  /** Items on the list this store has no price for. */
  missing: number;
};

/**
 * Totals a list at every store, cheapest first. A store that is missing a
 * price goes below the complete ones: its total looks low only because
 * something isn't counted. `best` and `worst` are therefore complete too,
 * unless no store is.
 */
export function rankBaskets(stores: ExampleStore[], amounts: number[]) {
  const ranked: RankedStore[] = stores
    .map((store) => {
      let totalCents = 0;
      let missing = 0;
      amounts.forEach((amount, i) => {
        if (amount === 0) return;
        const price = store.prices[i];
        if (price === null) missing += 1;
        else totalCents += price * amount;
      });
      return { ...store, totalCents, missing };
    })
    .sort((a, b) => a.missing - b.missing || a.totalCents - b.totalCents);

  const complete = ranked.filter((store) => store.missing === 0);
  const best = complete[0] ?? ranked[0];
  const worst = complete[complete.length - 1] ?? best;

  return {
    ranked,
    best,
    worst,
    itemCount: amounts.filter((amount) => amount > 0).length,
    savingCents: worst.totalCents - best.totalCents,
  };
}
