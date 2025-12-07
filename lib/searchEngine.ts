// lib/searchEngine.ts

// Shape of an item as used by the search engine.
// This matches your Convex `items` table plus Convex's `_id`.
export type SearchItem = {
  _id: string;
  name: string;
  category: string;
  brand: string;
  size: string;
  sizeNumeric?: number;
  price: number;
  pricePerUnit?: number;
};

export type Filters = {
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
};

export type SortOption = "relevance" | "price_asc" | "price_desc";

function normalize(str: string) {
  return str.toLowerCase().normalize("NFKD");
}

function tokenize(str: string) {
  return normalize(str).split(/\s+/).filter(Boolean);
}

// Tiny Levenshtein (for short tokens)
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array(n + 1).fill(0),
  );

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }

  return dp[m][n];
}

export class SearchEngine {
  private items: SearchItem[];

  constructor(items: SearchItem[]) {
    this.items = items;
  }

  search(
    query: string,
    filters: Filters = {},
    sortBy: SortOption = "relevance",
  ): SearchItem[] {
    const q = query.trim();
    const base = this.applyFilters(this.items, filters);

    if (!q) {
      return this.applySort(base, sortBy);
    }

    const qTokens = tokenize(q);

    const scored = base.map((item) => {
      const haystack = [item.name, item.brand, item.category].join(" ");
      const itemTokens = tokenize(haystack);

      let score = 0;

      for (const qt of qTokens) {
        let best = Infinity;
        for (const it of itemTokens) {
          const d = levenshtein(qt, it);
          if (d < best) best = d;
        }

        if (best === 0) score += 3;
        else if (best === 1) score += 2;
        else if (best === 2) score += 1;
      }

      return { item, score };
    });

    const filtered = scored
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .map(({ item }) => item);

    return this.applySort(filtered, sortBy);
  }

  private applyFilters(items: SearchItem[], filters: Filters): SearchItem[] {
    return items.filter((item) => {
      if (filters.category && item.category !== filters.category) return false;
      if (filters.brand && item.brand !== filters.brand) return false;
      if (filters.minPrice != null && item.price < filters.minPrice) return false;
      if (filters.maxPrice != null && item.price > filters.maxPrice) return false;
      return true;
    });
  }

  private applySort(items: SearchItem[], sortBy: SortOption): SearchItem[] {
    const sorted = [...items];

    if (sortBy === "price_asc") {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sortBy === "price_desc") {
      sorted.sort((a, b) => b.price - a.price);
    }

    return sorted;
  }
}
