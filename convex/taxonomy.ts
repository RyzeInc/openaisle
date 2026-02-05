import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { Id } from "./_generated/dataModel";

/**
 * Product Taxonomy Queries
 * 
 * Use these to:
 * 1. Find equivalent products across stores via catalogItems
 * 2. Browse products by category
 * 3. Get price comparisons for a concept across all stores
 */

// Get all products linked to a catalog item (concept)
export const getEquivalentProducts = query({
  args: { catalogItemId: v.id("catalogItems") },
  handler: async (ctx, { catalogItemId }) => {
    // Get all product links for this concept
    const links = await ctx.db
      .query("productCatalogLinks")
      .withIndex("by_catalog", (q) => q.eq("catalogItemId", catalogItemId))
      .collect();

    // Get full product details for each link
    const products = await Promise.all(
      links.map(async (link) => {
        const product = await ctx.db.get(link.productId);
        if (!product) return null;

        // Get chain info if it's a store brand
        let chain = null;
        if (link.chainId) {
          chain = await ctx.db.get(link.chainId);
        }

        return {
          ...product,
          isStoreBrand: link.isStoreBrand,
          chain: chain ? { _id: chain._id, name: chain.name, slug: chain.slug } : null,
        };
      })
    );

    return products.filter(Boolean);
  },
});

// Get catalog items (concepts) for a category
export const getCatalogItemsByCategory = query({
  args: { categoryId: v.id("productCategories") },
  handler: async (ctx, { categoryId }) => {
    return ctx.db
      .query("catalogItems")
      .withIndex("by_category", (q) => q.eq("categoryId", categoryId))
      .collect();
  },
});

// Get all prices for a concept across all stores
export const getConceptPrices = query({
  args: { catalogItemId: v.id("catalogItems") },
  handler: async (ctx, { catalogItemId }) => {
    // Get linked products
    const links = await ctx.db
      .query("productCatalogLinks")
      .withIndex("by_catalog", (q) => q.eq("catalogItemId", catalogItemId))
      .collect();

    const productIds = links.map((l) => l.productId);

    // Get latest prices for each product at each store
    const priceData: Array<{
      storeId: Id<"stores">;
      storeName: string;
      chainName: string;
      productId: Id<"products">;
      productName: string | undefined;
      brand: string | undefined;
      isStoreBrand: boolean;
      priceCents: number;
      priceBasis: string | undefined;
      observedAt: number;
    }> = [];

    for (const link of links) {
      const product = await ctx.db.get(link.productId);
      if (!product) continue;

      // Get most recent price observation for this product
      const observations = await ctx.db
        .query("priceObservations")
        .filter((q) => q.eq(q.field("productId"), link.productId))
        .order("desc")
        .take(100);

      // Group by store and take most recent
      const storeLatest = new Map<
        string,
        (typeof observations)[0]
      >();

      for (const obs of observations) {
        const key = obs.storeId;
        const existing = storeLatest.get(key);
        if (!existing || obs.observedAt > existing.observedAt) {
          storeLatest.set(key, obs);
        }
      }

      // Get store details for each observation
      for (const [storeId, obs] of storeLatest) {
        const store = await ctx.db.get(obs.storeId);
        if (!store) continue;
        const chain = await ctx.db.get(store.chainId);
        if (!chain) continue;

        priceData.push({
          storeId: obs.storeId,
          storeName: store.name,
          chainName: chain.name,
          productId: link.productId,
          productName: product.name,
          brand: product.brand,
          isStoreBrand: link.isStoreBrand,
          priceCents: obs.priceCents,
          priceBasis: obs.priceBasis,
          observedAt: obs.observedAt,
        });
      }
    }

    // Sort by price
    priceData.sort((a, b) => a.priceCents - b.priceCents);

    return priceData;
  },
});

// Create or find a catalog item for a concept
export const findOrCreateCatalogItem = mutation({
  args: {
    name: v.string(),
    categoryId: v.optional(v.id("productCategories")),
    standardSize: v.optional(v.number()),
    standardUnit: v.optional(v.string()),
    displaySize: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Try to find existing by name (case-insensitive match would need search index)
    const existing = await ctx.db
      .query("catalogItems")
      .withIndex("by_name", (q) => q.eq("name", args.name))
      .first();

    if (existing) {
      return existing._id;
    }

    // Create new
    return ctx.db.insert("catalogItems", {
      name: args.name,
      categoryId: args.categoryId,
      standardSize: args.standardSize,
      standardUnit: args.standardUnit,
      displaySize: args.displaySize,
      createdAt: Date.now(),
    });
  },
});

// Link a product to a catalog item
export const linkProductToCatalog = mutation({
  args: {
    productId: v.id("products"),
    catalogItemId: v.id("catalogItems"),
    isStoreBrand: v.boolean(),
    chainId: v.optional(v.id("storeChains")),
  },
  handler: async (ctx, args) => {
    // Check if already linked
    const existing = await ctx.db
      .query("productCatalogLinks")
      .withIndex("by_product", (q) => q.eq("productId", args.productId))
      .first();

    if (existing) {
      // Update existing link
      await ctx.db.patch(existing._id, {
        catalogItemId: args.catalogItemId,
        isStoreBrand: args.isStoreBrand,
        chainId: args.chainId,
        updatedAt: Date.now(),
      });
      return existing._id;
    }

    // Create new link
    return ctx.db.insert("productCatalogLinks", {
      productId: args.productId,
      catalogItemId: args.catalogItemId,
      isStoreBrand: args.isStoreBrand,
      chainId: args.chainId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  },
});

// Get catalog item for a product
export const getProductCatalogItem = query({
  args: { productId: v.id("products") },
  handler: async (ctx, { productId }) => {
    const link = await ctx.db
      .query("productCatalogLinks")
      .withIndex("by_product", (q) => q.eq("productId", productId))
      .first();

    if (!link) return null;

    const catalogItem = await ctx.db.get(link.catalogItemId);
    if (!catalogItem) return null;

    // Get category info if available
    let category = null;
    if (catalogItem.categoryId) {
      category = await ctx.db.get(catalogItem.categoryId);
    }

    return {
      ...catalogItem,
      category,
      isStoreBrand: link.isStoreBrand,
      chainId: link.chainId,
    };
  },
});

// Suggest catalog items based on product name/brand
export const suggestCatalogItems = query({
  args: {
    productName: v.string(),
    brand: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, { productName, brand, limit = 5 }) => {
    // Simple name-based matching for now
    // In production, this would use search index or fuzzy matching
    const allItems = await ctx.db.query("catalogItems").take(100);
    
    const productNameLower = productName.toLowerCase();
    const scored = allItems.map((item) => {
      const nameLower = item.name.toLowerCase();
      let score = 0;
      
      // Check for word overlap
      const productWords = productNameLower.split(/\s+/);
      const itemWords = nameLower.split(/\s+/);
      
      for (const pw of productWords) {
        for (const iw of itemWords) {
          if (pw === iw) score += 10;
          else if (iw.includes(pw) || pw.includes(iw)) score += 5;
        }
      }
      
      return { item, score };
    });

    return scored
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((s) => s.item);
  },
});

// Get category hierarchy for display
export const getCategoryHierarchy = query({
  args: {
    productType: v.optional(
      v.union(
        v.literal("food"),
        v.literal("beauty"),
        v.literal("petfood"),
        v.literal("products"),
        v.literal("other")
      )
    ),
  },
  handler: async (ctx, { productType }) => {
    let categories;
    if (productType) {
      categories = await ctx.db
        .query("productCategories")
        .withIndex("by_productType", (q) => q.eq("productType", productType))
        .collect();
    } else {
      categories = await ctx.db.query("productCategories").collect();
    }

    // Build tree structure
    type CategoryNode = typeof categories[0] & { children: CategoryNode[] };
    const categoryMap = new Map<string, CategoryNode>();
    const roots: CategoryNode[] = [];

    // First pass: create map of all categories
    for (const cat of categories) {
      categoryMap.set(cat._id, { ...cat, children: [] });
    }

    // Second pass: build tree
    for (const cat of categories) {
      const node = categoryMap.get(cat._id)!;
      if (cat.parentId) {
        const parent = categoryMap.get(cat.parentId);
        if (parent) {
          parent.children.push(node);
        }
      } else {
        roots.push(node);
      }
    }

    // Sort children by sortOrder
    const sortChildren = (items: CategoryNode[]) => {
      items.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      for (const item of items) {
        if (item.children.length > 0) {
          sortChildren(item.children);
        }
      }
    };
    sortChildren(roots);

    return roots;
  },
});

// Browse products by category with price range info
export const browseByCategory = query({
  args: {
    categoryId: v.id("productCategories"),
    includeSubcategories: v.optional(v.boolean()),
  },
  handler: async (ctx, { categoryId, includeSubcategories = true }) => {
    // Get catalog items in this category
    let catalogItems = await ctx.db
      .query("catalogItems")
      .withIndex("by_category", (q) => q.eq("categoryId", categoryId))
      .collect();

    // If including subcategories, get those too
    if (includeSubcategories) {
      const subcategories = await ctx.db
        .query("productCategories")
        .withIndex("by_parent", (q) => q.eq("parentId", categoryId))
        .collect();

      for (const subcat of subcategories) {
        const subItems = await ctx.db
          .query("catalogItems")
          .withIndex("by_category", (q) => q.eq("categoryId", subcat._id))
          .collect();
        catalogItems = catalogItems.concat(subItems);
      }
    }

    // For each catalog item, get price range
    const results = await Promise.all(
      catalogItems.map(async (item) => {
        const links = await ctx.db
          .query("productCatalogLinks")
          .withIndex("by_catalog", (q) => q.eq("catalogItemId", item._id))
          .collect();

        const productCount = links.length;
        const storeCount = new Set<string>();
        let minPrice: number | undefined;
        let maxPrice: number | undefined;

        // Get price range across all linked products
        for (const link of links) {
          const observations = await ctx.db
            .query("priceObservations")
            .filter((q) => q.eq(q.field("productId"), link.productId))
            .order("desc")
            .take(10);

          for (const obs of observations) {
            storeCount.add(obs.storeId);
            if (minPrice === undefined || obs.priceCents < minPrice) {
              minPrice = obs.priceCents;
            }
            if (maxPrice === undefined || obs.priceCents > maxPrice) {
              maxPrice = obs.priceCents;
            }
          }
        }

        return {
          catalogItem: item,
          productCount,
          storeCount: storeCount.size,
          minPriceCents: minPrice,
          maxPriceCents: maxPrice,
        };
      })
    );

    return results.filter((r) => r.productCount > 0);
  },
});
