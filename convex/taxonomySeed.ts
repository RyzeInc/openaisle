import { mutation, internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { Id } from "./_generated/dataModel";

/**
 * Seed data for product category taxonomy
 * Run once to populate the productCategories table
 */

// Category structure: { name, slug, offTag?, children?: Category[] }
type CategoryDefinition = {
  name: string;
  slug: string;
  offTag?: string;
  children?: CategoryDefinition[];
};

// Food categories based on OFF taxonomy (simplified for US market)
const FOOD_CATEGORIES: CategoryDefinition[] = [
  {
    name: "Beverages",
    slug: "beverages",
    offTag: "en:beverages",
    children: [
      { name: "Water", slug: "water", offTag: "en:waters", children: [
        { name: "Still Water", slug: "still-water", offTag: "en:spring-waters" },
        { name: "Sparkling Water", slug: "sparkling-water", offTag: "en:sparkling-waters" },
        { name: "Flavored Water", slug: "flavored-water", offTag: "en:flavored-waters" },
      ]},
      { name: "Sodas & Soft Drinks", slug: "sodas", offTag: "en:sodas", children: [
        { name: "Colas", slug: "colas", offTag: "en:colas" },
        { name: "Lemon-Lime", slug: "lemon-lime", offTag: "en:lemon-lime-sodas" },
        { name: "Ginger Ale", slug: "ginger-ale", offTag: "en:ginger-ales" },
        { name: "Root Beer", slug: "root-beer" },
      ]},
      { name: "Juices", slug: "juices", offTag: "en:fruit-juices", children: [
        { name: "Orange Juice", slug: "orange-juice", offTag: "en:orange-juices" },
        { name: "Apple Juice", slug: "apple-juice", offTag: "en:apple-juices" },
        { name: "Grape Juice", slug: "grape-juice", offTag: "en:grape-juices" },
        { name: "Cranberry Juice", slug: "cranberry-juice" },
      ]},
      { name: "Coffee & Tea", slug: "coffee-tea", children: [
        { name: "Ground Coffee", slug: "ground-coffee", offTag: "en:ground-coffees" },
        { name: "Instant Coffee", slug: "instant-coffee", offTag: "en:instant-coffees" },
        { name: "Tea Bags", slug: "tea-bags", offTag: "en:teas" },
        { name: "Ready-to-Drink Coffee", slug: "rtd-coffee" },
        { name: "Ready-to-Drink Tea", slug: "rtd-tea", offTag: "en:iced-teas" },
      ]},
      { name: "Sports & Energy Drinks", slug: "sports-energy", children: [
        { name: "Sports Drinks", slug: "sports-drinks", offTag: "en:sports-drinks" },
        { name: "Energy Drinks", slug: "energy-drinks", offTag: "en:energy-drinks" },
      ]},
      { name: "Milk & Plant Milks", slug: "milk", offTag: "en:milks", children: [
        { name: "Whole Milk", slug: "whole-milk" },
        { name: "2% Milk", slug: "two-percent-milk" },
        { name: "Skim Milk", slug: "skim-milk" },
        { name: "Almond Milk", slug: "almond-milk", offTag: "en:almond-milks" },
        { name: "Oat Milk", slug: "oat-milk", offTag: "en:oat-milks" },
        { name: "Soy Milk", slug: "soy-milk", offTag: "en:soy-milks" },
      ]},
    ],
  },
  {
    name: "Dairy & Eggs",
    slug: "dairy-eggs",
    offTag: "en:dairies",
    children: [
      { name: "Eggs", slug: "eggs", offTag: "en:eggs", children: [
        { name: "Large Eggs", slug: "large-eggs" },
        { name: "Extra Large Eggs", slug: "extra-large-eggs" },
        { name: "Egg Whites", slug: "egg-whites" },
      ]},
      { name: "Butter & Margarine", slug: "butter", offTag: "en:butters", children: [
        { name: "Salted Butter", slug: "salted-butter" },
        { name: "Unsalted Butter", slug: "unsalted-butter" },
        { name: "Margarine", slug: "margarine", offTag: "en:margarines" },
      ]},
      { name: "Cheese", slug: "cheese", offTag: "en:cheeses", children: [
        { name: "Cheddar", slug: "cheddar", offTag: "en:cheddar" },
        { name: "Mozzarella", slug: "mozzarella", offTag: "en:mozzarella" },
        { name: "American", slug: "american-cheese" },
        { name: "Cream Cheese", slug: "cream-cheese", offTag: "en:cream-cheeses" },
        { name: "Shredded Cheese", slug: "shredded-cheese" },
      ]},
      { name: "Yogurt", slug: "yogurt", offTag: "en:yogurts", children: [
        { name: "Greek Yogurt", slug: "greek-yogurt", offTag: "en:greek-yogurts" },
        { name: "Regular Yogurt", slug: "regular-yogurt" },
        { name: "Kids Yogurt", slug: "kids-yogurt" },
      ]},
    ],
  },
  {
    name: "Bread & Bakery",
    slug: "bread-bakery",
    offTag: "en:breads",
    children: [
      { name: "Sliced Bread", slug: "sliced-bread", children: [
        { name: "White Bread", slug: "white-bread" },
        { name: "Wheat Bread", slug: "wheat-bread" },
        { name: "Whole Grain Bread", slug: "whole-grain-bread" },
      ]},
      { name: "Buns & Rolls", slug: "buns-rolls", children: [
        { name: "Hamburger Buns", slug: "hamburger-buns" },
        { name: "Hot Dog Buns", slug: "hot-dog-buns" },
        { name: "Dinner Rolls", slug: "dinner-rolls" },
      ]},
      { name: "Tortillas & Wraps", slug: "tortillas", offTag: "en:tortillas", children: [
        { name: "Flour Tortillas", slug: "flour-tortillas" },
        { name: "Corn Tortillas", slug: "corn-tortillas" },
      ]},
    ],
  },
  {
    name: "Snacks",
    slug: "snacks",
    offTag: "en:snacks",
    children: [
      { name: "Chips", slug: "chips", offTag: "en:chips", children: [
        { name: "Potato Chips", slug: "potato-chips", offTag: "en:crisps" },
        { name: "Tortilla Chips", slug: "tortilla-chips" },
        { name: "Corn Chips", slug: "corn-chips" },
      ]},
      { name: "Crackers", slug: "crackers", offTag: "en:crackers" },
      { name: "Cookies", slug: "cookies", offTag: "en:cookies" },
      { name: "Nuts & Seeds", slug: "nuts-seeds", offTag: "en:nuts" },
      { name: "Popcorn", slug: "popcorn", offTag: "en:popcorn" },
      { name: "Candy & Chocolate", slug: "candy", offTag: "en:confectioneries", children: [
        { name: "Chocolate Bars", slug: "chocolate-bars", offTag: "en:chocolate-bars" },
        { name: "Gummy Candy", slug: "gummy-candy" },
        { name: "Hard Candy", slug: "hard-candy" },
      ]},
    ],
  },
  {
    name: "Canned & Jarred Goods",
    slug: "canned-goods",
    offTag: "en:canned-foods",
    children: [
      { name: "Canned Vegetables", slug: "canned-vegetables" },
      { name: "Canned Beans", slug: "canned-beans", offTag: "en:canned-legumes" },
      { name: "Canned Soups", slug: "canned-soups", offTag: "en:soups" },
      { name: "Canned Tuna & Fish", slug: "canned-tuna", offTag: "en:canned-fishes" },
      { name: "Pasta Sauce", slug: "pasta-sauce", offTag: "en:pasta-sauces" },
      { name: "Salsa", slug: "salsa", offTag: "en:salsas" },
    ],
  },
  {
    name: "Pasta & Grains",
    slug: "pasta-grains",
    children: [
      { name: "Pasta", slug: "pasta", offTag: "en:pastas", children: [
        { name: "Spaghetti", slug: "spaghetti", offTag: "en:spaghetti" },
        { name: "Penne", slug: "penne" },
        { name: "Macaroni", slug: "macaroni" },
      ]},
      { name: "Rice", slug: "rice", offTag: "en:rices", children: [
        { name: "White Rice", slug: "white-rice" },
        { name: "Brown Rice", slug: "brown-rice" },
        { name: "Instant Rice", slug: "instant-rice" },
      ]},
      { name: "Oatmeal", slug: "oatmeal", offTag: "en:oatmeals" },
    ],
  },
  {
    name: "Cereal & Breakfast",
    slug: "cereal-breakfast",
    offTag: "en:breakfast-cereals",
    children: [
      { name: "Cold Cereal", slug: "cold-cereal" },
      { name: "Hot Cereal", slug: "hot-cereal" },
      { name: "Granola & Muesli", slug: "granola", offTag: "en:granolas" },
      { name: "Breakfast Bars", slug: "breakfast-bars" },
      { name: "Pancake & Waffle Mix", slug: "pancake-mix" },
    ],
  },
  {
    name: "Condiments & Sauces",
    slug: "condiments",
    offTag: "en:sauces",
    children: [
      { name: "Ketchup", slug: "ketchup", offTag: "en:ketchups" },
      { name: "Mustard", slug: "mustard", offTag: "en:mustards" },
      { name: "Mayonnaise", slug: "mayonnaise", offTag: "en:mayonnaises" },
      { name: "BBQ Sauce", slug: "bbq-sauce", offTag: "en:barbecue-sauces" },
      { name: "Hot Sauce", slug: "hot-sauce", offTag: "en:hot-sauces" },
      { name: "Salad Dressing", slug: "salad-dressing", offTag: "en:salad-dressings" },
      { name: "Soy Sauce", slug: "soy-sauce", offTag: "en:soy-sauces" },
    ],
  },
  {
    name: "Frozen Foods",
    slug: "frozen",
    offTag: "en:frozen-foods",
    children: [
      { name: "Frozen Vegetables", slug: "frozen-vegetables" },
      { name: "Frozen Fruits", slug: "frozen-fruits" },
      { name: "Frozen Pizza", slug: "frozen-pizza", offTag: "en:frozen-pizzas" },
      { name: "Frozen Meals", slug: "frozen-meals" },
      { name: "Ice Cream", slug: "ice-cream", offTag: "en:ice-creams", children: [
        { name: "Ice Cream Tubs", slug: "ice-cream-tubs" },
        { name: "Ice Cream Bars", slug: "ice-cream-bars" },
        { name: "Ice Cream Cones", slug: "ice-cream-cones" },
      ]},
      { name: "Frozen Meat", slug: "frozen-meat" },
    ],
  },
  {
    name: "Meat & Seafood",
    slug: "meat-seafood",
    offTag: "en:meats",
    children: [
      { name: "Beef", slug: "beef", offTag: "en:beef", children: [
        { name: "Ground Beef", slug: "ground-beef" },
        { name: "Steaks", slug: "steaks" },
        { name: "Roasts", slug: "roasts" },
      ]},
      { name: "Chicken", slug: "chicken", offTag: "en:chicken-meat", children: [
        { name: "Chicken Breast", slug: "chicken-breast" },
        { name: "Chicken Thighs", slug: "chicken-thighs" },
        { name: "Whole Chicken", slug: "whole-chicken" },
      ]},
      { name: "Pork", slug: "pork", offTag: "en:pork", children: [
        { name: "Pork Chops", slug: "pork-chops" },
        { name: "Bacon", slug: "bacon", offTag: "en:bacons" },
        { name: "Ham", slug: "ham", offTag: "en:hams" },
      ]},
      { name: "Deli Meat", slug: "deli-meat" },
      { name: "Seafood", slug: "seafood", offTag: "en:seafood", children: [
        { name: "Fresh Fish", slug: "fresh-fish" },
        { name: "Shrimp", slug: "shrimp", offTag: "en:shrimps" },
      ]},
    ],
  },
  {
    name: "Produce",
    slug: "produce",
    offTag: "en:fruits-and-vegetables",
    children: [
      { name: "Fruits", slug: "fruits", offTag: "en:fruits", children: [
        { name: "Apples", slug: "apples", offTag: "en:apples" },
        { name: "Bananas", slug: "bananas", offTag: "en:bananas" },
        { name: "Oranges", slug: "oranges", offTag: "en:oranges" },
        { name: "Berries", slug: "berries", offTag: "en:berries" },
        { name: "Grapes", slug: "grapes", offTag: "en:grapes" },
      ]},
      { name: "Vegetables", slug: "vegetables", offTag: "en:vegetables", children: [
        { name: "Lettuce & Greens", slug: "lettuce", offTag: "en:lettuces" },
        { name: "Tomatoes", slug: "tomatoes", offTag: "en:tomatoes" },
        { name: "Potatoes", slug: "potatoes", offTag: "en:potatoes" },
        { name: "Onions", slug: "onions", offTag: "en:onions" },
        { name: "Carrots", slug: "carrots", offTag: "en:carrots" },
      ]},
    ],
  },
];

// Beauty/Personal Care categories
const BEAUTY_CATEGORIES: CategoryDefinition[] = [
  {
    name: "Hair Care",
    slug: "hair-care",
    offTag: "en:hair-products",
    children: [
      { name: "Shampoo", slug: "shampoo", offTag: "en:shampoos" },
      { name: "Conditioner", slug: "conditioner", offTag: "en:conditioners" },
      { name: "Hair Styling", slug: "hair-styling" },
    ],
  },
  {
    name: "Body Care",
    slug: "body-care",
    children: [
      { name: "Body Wash", slug: "body-wash", offTag: "en:shower-gels" },
      { name: "Bar Soap", slug: "bar-soap", offTag: "en:soaps" },
      { name: "Lotion", slug: "lotion", offTag: "en:body-milks" },
      { name: "Deodorant", slug: "deodorant", offTag: "en:deodorants" },
    ],
  },
  {
    name: "Oral Care",
    slug: "oral-care",
    offTag: "en:oral-hygiene",
    children: [
      { name: "Toothpaste", slug: "toothpaste", offTag: "en:toothpastes" },
      { name: "Mouthwash", slug: "mouthwash", offTag: "en:mouthwashes" },
      { name: "Toothbrushes", slug: "toothbrushes" },
    ],
  },
  {
    name: "Skin Care",
    slug: "skin-care",
    offTag: "en:face-creams",
    children: [
      { name: "Face Wash", slug: "face-wash" },
      { name: "Moisturizer", slug: "moisturizer" },
      { name: "Sunscreen", slug: "sunscreen", offTag: "en:sunscreens" },
    ],
  },
];

// Household/Products categories
const PRODUCTS_CATEGORIES: CategoryDefinition[] = [
  {
    name: "Cleaning Supplies",
    slug: "cleaning",
    children: [
      { name: "All-Purpose Cleaners", slug: "all-purpose-cleaners" },
      { name: "Dish Soap", slug: "dish-soap" },
      { name: "Laundry Detergent", slug: "laundry-detergent" },
      { name: "Dishwasher Detergent", slug: "dishwasher-detergent" },
    ],
  },
  {
    name: "Paper Products",
    slug: "paper-products",
    children: [
      { name: "Paper Towels", slug: "paper-towels" },
      { name: "Toilet Paper", slug: "toilet-paper" },
      { name: "Facial Tissue", slug: "facial-tissue" },
      { name: "Napkins", slug: "napkins" },
    ],
  },
  {
    name: "Trash & Storage",
    slug: "trash-storage",
    children: [
      { name: "Trash Bags", slug: "trash-bags" },
      { name: "Food Storage Bags", slug: "food-storage-bags" },
      { name: "Aluminum Foil", slug: "aluminum-foil" },
      { name: "Plastic Wrap", slug: "plastic-wrap" },
    ],
  },
];

// Pet Food categories
const PETFOOD_CATEGORIES: CategoryDefinition[] = [
  {
    name: "Dog Food",
    slug: "dog-food",
    offTag: "en:dog-food",
    children: [
      { name: "Dry Dog Food", slug: "dry-dog-food" },
      { name: "Wet Dog Food", slug: "wet-dog-food" },
      { name: "Dog Treats", slug: "dog-treats" },
    ],
  },
  {
    name: "Cat Food",
    slug: "cat-food",
    offTag: "en:cat-food",
    children: [
      { name: "Dry Cat Food", slug: "dry-cat-food" },
      { name: "Wet Cat Food", slug: "wet-cat-food" },
      { name: "Cat Treats", slug: "cat-treats" },
    ],
  },
];

type ProductType = "food" | "beauty" | "petfood" | "products" | "other";

// Seed mutation - run once to populate taxonomy
export const seedTaxonomy = mutation({
  args: {},
  handler: async (ctx) => {
    // Check if already seeded
    const existing = await ctx.db.query("productCategories").first();
    if (existing) {
      throw new Error("Taxonomy already seeded. Delete existing data first if you want to re-seed.");
    }

    // Helper to recursively insert categories (defined inside handler for proper typing)
    async function insertCategory(
      category: CategoryDefinition,
      productType: ProductType,
      parentId: Id<"productCategories"> | undefined,
      depth: number,
      sortOrder: number
    ): Promise<void> {
      const categoryId = await ctx.db.insert("productCategories", {
        name: category.name,
        slug: category.slug,
        parentId,
        productType,
        depth,
        sortOrder,
        offTag: category.offTag,
        createdAt: Date.now(),
      });

      if (category.children) {
        for (let i = 0; i < category.children.length; i++) {
          await insertCategory(category.children[i], productType, categoryId, depth + 1, i);
        }
      }
    }

    // Seed food categories
    for (let i = 0; i < FOOD_CATEGORIES.length; i++) {
      await insertCategory(FOOD_CATEGORIES[i], "food", undefined, 0, i);
    }

    // Seed beauty categories
    for (let i = 0; i < BEAUTY_CATEGORIES.length; i++) {
      await insertCategory(BEAUTY_CATEGORIES[i], "beauty", undefined, 0, i);
    }

    // Seed products (household) categories
    for (let i = 0; i < PRODUCTS_CATEGORIES.length; i++) {
      await insertCategory(PRODUCTS_CATEGORIES[i], "products", undefined, 0, i);
    }

    // Seed pet food categories
    for (let i = 0; i < PETFOOD_CATEGORIES.length; i++) {
      await insertCategory(PETFOOD_CATEGORIES[i], "petfood", undefined, 0, i);
    }

    return { success: true, message: "Taxonomy seeded successfully" };
  },
});

// Query to get all categories in a tree structure
export const getCategoryTree = mutation({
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

    // Define proper recursive type for tree nodes
    type CategoryNode = (typeof categories)[0] & { children: CategoryNode[] };
    
    // Build tree structure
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

// Query to get category by slug
export const getCategoryBySlug = mutation({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    return ctx.db
      .query("productCategories")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .first();
  },
});

// Query to get category breadcrumb (path from root to category)
export const getCategoryBreadcrumb = mutation({
  args: { categoryId: v.id("productCategories") },
  handler: async (ctx, { categoryId }) => {
    type BreadcrumbItem = { _id: Id<"productCategories">; name: string; slug: string };
    const breadcrumb: BreadcrumbItem[] = [];
    
    // Use a for loop with max depth to avoid infinite loops
    let currentId: Id<"productCategories"> | undefined = categoryId;
    for (let i = 0; i < 10 && currentId; i++) {
      const cat: { _id: Id<"productCategories">; name: string; slug: string; parentId?: Id<"productCategories"> } | null = await ctx.db.get(currentId);
      if (!cat) break;
      breadcrumb.unshift({ _id: cat._id, name: cat.name, slug: cat.slug });
      currentId = cat.parentId;
    }
    
    return breadcrumb;
  },
});

// Query to get subcategories of a category
export const getSubcategories = mutation({
  args: { parentId: v.optional(v.id("productCategories")) },
  handler: async (ctx, { parentId }) => {
    if (parentId) {
      return ctx.db
        .query("productCategories")
        .withIndex("by_parent", (q) => q.eq("parentId", parentId))
        .collect();
    } else {
      // Get top-level categories (no parent)
      const all = await ctx.db.query("productCategories").collect();
      return all.filter(c => !c.parentId);
    }
  },
});

// Find category by OFF tag
export const getCategoryByOffTag = mutation({
  args: { offTag: v.string() },
  handler: async (ctx, { offTag }) => {
    return ctx.db
      .query("productCategories")
      .withIndex("by_offTag", (q) => q.eq("offTag", offTag))
      .first();
  },
});
