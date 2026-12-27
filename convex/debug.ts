import { internalQuery, query } from "./_generated/server";

export const ping = query({
  args: {},
  handler: async () => "debug ok",
});

export const listProductCategories = internalQuery({
  args: {},
  handler: async (ctx) => {
    const products = await ctx.db.query("products").collect();
    return products.map(p => ({
      upc: p.upc,
      name: p.name?.substring(0, 40),
      source: p.source,
      hasCategories: !!p.categories && p.categories.length > 0,
      categoryCount: p.categories?.length ?? 0,
      categories: p.categories?.slice(0, 3), // First 3 categories
    }));
  },
});
