/*
 * OpenAisle Search Engine
 *
 * This module implements a simple fuzzy‑search and filtering engine
 * for the OpenAisle PWA.  It is designed to be plug‑and‑play: you can
 * import the class into your client side code and immediately begin
 * searching through your product catalogue.  The search engine is
 * deliberately built without external dependencies so it can be used
 * offline and with minimal build tooling.  It uses a small
 * Levenshtein implementation for typo tolerance and matches tokens
 * in any order (e.g. “BBQ Lays” vs “Lays BBQ”).  You can adjust the
 * thresholds for error tolerance in the options.  Sorting and
 * filtering by category/department, brand, size/weight and price are
 * supported out of the box.
 *
 * Usage:
 *
 *   import { SearchEngine } from './openaisle_search.js';
 *   const engine = new SearchEngine(items);
 *   const results = engine.search('Lays BBQ', {
 *     filters: { category: 'Snacks' },
 *     sortBy: 'price_asc'
 *   });
 *
 * The module is written in ES6 and can be consumed directly in a
 * browser or bundled with your PWA.  See the bottom of this file for
 * an example integration.
 */

// Sample data structure:
// {
//   id: string,
//   name: string,
//   category: string,
//   brand: string,
//   size: string,      // human readable size or weight (e.g. "1 lb", "12 oz bag")
//   price: number,     // price per package (USD)
//   pricePerUnit: number | null, // price per pound/kg or null if not sold by weight
// }

/**
 * Compute the Levenshtein distance between two strings.  This
 * implementation is deliberately simple: it uses a dynamic
 * programming matrix and is suitable for short tokens (e.g. search
 * keywords).  For longer strings the algorithm is O(n*m) in time
 * and can be slow; we only use it for small tokens.
 *
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  // Shortcut for equality
  if (a === b) return 0;
  // If one string is empty, distance is the other length
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = [];
  // Initialize first row
  for (let i = 0; i <= m; i++) {
    dp[i] = [i];
  }
  // Initialize first column
  for (let j = 0; j <= n; j++) {
    dp[0][j] = j;
  }
  // Compute matrix
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,      // deletion
        dp[i][j - 1] + 1,      // insertion
        dp[i - 1][j - 1] + cost // substitution
      );
    }
  }
  return dp[m][n];
}

/**
 * Tokenize a string into lower‑case words.  Non‑word characters are
 * treated as separators.  Empty tokens are removed.
 *
 * @param {string} text
 * @returns {string[]}
 */
function tokenize(text) {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/**
 * Basic fuzzy match between a query and a target string.  The query
 * may contain multiple tokens; each token must match at least one
 * token in the target for the entire string to match.  A match
 * occurs if either the query token is a substring of the target
 * token, the target token is a substring of the query token, or the
 * Levenshtein distance is within a threshold relative to the token
 * length.  The threshold can be configured via options.
 *
 * @param {string} query
 * @param {string} target
 * @param {object} [options]
 * @param {number} [options.maxEdits] Maximum allowed edits for fuzzy matching.  Defaults to 2.
 * @returns {boolean}
 */
function fuzzyMatch(query, target, options = {}) {
  const { maxEdits = 2 } = options;
  const qTokens = tokenize(query);
  const tTokens = tokenize(target);
  // For each query token ensure there is at least one matching token in target
  return qTokens.every((qt) => {
    return tTokens.some((tt) => {
      if (tt.includes(qt) || qt.includes(tt)) return true;
      const distance = levenshtein(qt, tt);
      // Allow more edits for longer tokens (up to 40% of token length)
      const dynamicThreshold = Math.min(maxEdits, Math.ceil(Math.max(qt.length, tt.length) * 0.4));
      return distance <= dynamicThreshold;
    });
  });
}

/**
 * SearchEngine class encapsulates fuzzy matching, filtering and
 * sorting logic.  Instantiate with an array of items and call
 * `.search(query, options)` to retrieve results.
 */
export class SearchEngine {
  /**
   * Create a new SearchEngine
   * @param {Array} items The product catalogue.  Each item should follow the data structure described at the top of this file.
   * @param {object} [config]
   * @param {number} [config.maxEdits] Maximum allowed edits for fuzzy matching.  Default 2.
   */
  constructor(items, config = {}) {
    this.items = items || [];
    this.config = {
      maxEdits: config.maxEdits ?? 2,
    };
  }

  /**
   * Perform a search over the product catalogue.
   * @param {string} query The search string entered by the user.  When empty or null all items are returned.
   * @param {object} [options]
   * @param {object} [options.filters] Filter rules (category, brand, priceMin, priceMax, sizeMin, sizeMax).
   * @param {string} [options.sortBy] Sorting order: 'price_asc', 'price_desc', 'name_asc', 'name_desc', 'relevance'.  Default 'relevance'.
   * @returns {Array} Array of items matching the query and filters sorted accordingly.
   */
  search(query = '', options = {}) {
    const { filters = {}, sortBy = 'relevance' } = options;
    // Normalize query
    const q = query.trim().toLowerCase();
    // Filter items by fuzzy match or return all if query empty
    let matches = this.items.filter((item) => {
      // First apply filters
      if (!this._applyFilters(item, filters)) return false;
      // If query is empty, return all filtered items
      if (!q) return true;
      // Fuzzy match against name, brand and category fields
      const fields = [item.name, item.brand, item.category].filter(Boolean).join(' ');
      return fuzzyMatch(q, fields, { maxEdits: this.config.maxEdits });
    });
    // Compute relevance scores when query is present
    if (q) {
      matches = matches.map((item) => {
        item._score = this._computeScore(q, item);
        return item;
      });
    }
    // Sorting
    matches.sort((a, b) => {
      switch (sortBy) {
        case 'price_asc':
          return (a.price - b.price) || a.name.localeCompare(b.name);
        case 'price_desc':
          return (b.price - a.price) || a.name.localeCompare(b.name);
        case 'name_asc':
          return a.name.localeCompare(b.name);
        case 'name_desc':
          return b.name.localeCompare(a.name);
        case 'relevance':
        default:
          // Higher score first; fallback to name
          return (b._score - a._score) || a.name.localeCompare(b.name);
      }
    });
    return matches;
  }

  /**
   * Apply filters to a single item.  Supports category, brand, price range,
   * and size/weight range.  Weight/size values should be numeric (e.g.
   * weight in grams or ounces) for range filtering; if not available
   * the filter is ignored for that item.
   *
   * @param {object} item
   * @param {object} filters
   * @returns {boolean}
   */
  _applyFilters(item, filters) {
    if (filters.category && item.category !== filters.category) return false;
    if (filters.brand && item.brand !== filters.brand) return false;
    // price range filtering
    if (typeof filters.priceMin === 'number' && item.price < filters.priceMin) return false;
    if (typeof filters.priceMax === 'number' && item.price > filters.priceMax) return false;
    // weight/size filtering: assume item.sizeNumeric property exists if numeric size is provided
    if (typeof filters.weightMin === 'number' && typeof item.sizeNumeric === 'number' && item.sizeNumeric < filters.weightMin) return false;
    if (typeof filters.weightMax === 'number' && typeof item.sizeNumeric === 'number' && item.sizeNumeric > filters.weightMax) return false;
    return true;
  }

  /**
   * Compute a relevance score for an item given the query.  Higher scores
   * indicate stronger matches.  The score is based on exact token matches
   * (higher weight) and fuzzy matches (lower weight).  Additional
   * heuristics can be added here if needed (e.g. weighting by fields).
   *
   * @param {string} query
   * @param {object} item
   * @returns {number}
   */
  _computeScore(query, item) {
    const qTokens = tokenize(query);
    const fields = `${item.name} ${item.brand} ${item.category}`;
    const tTokens = tokenize(fields);
    let score = 0;
    qTokens.forEach((qt) => {
      // Exact match weight
      if (tTokens.includes(qt)) {
        score += 5;
      } else {
        // Fuzzy: find best distance
        let bestDist = Infinity;
        tTokens.forEach((tt) => {
          const dist = levenshtein(qt, tt);
          if (dist < bestDist) bestDist = dist;
        });
        // The lower the distance the higher the score; cap at 3
        score += Math.max(3 - bestDist, 0);
      }
    });
    return score;
  }
}

/* Example integration
------------------------------------------------------------------
This example demonstrates how you might integrate the SearchEngine
within a web page.  A minimal HTML structure is included to provide
semantic labels for assistive technology.  To keep this file
framework agnostic, the example uses vanilla JavaScript.  You can
adapt the code for React, Vue, Svelte or your framework of choice.

<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>OpenAisle Search Demo</title>
      <style>
      :focus {
        outline: 2px solid #005fcc;
        outline-offset: 2px;
      }
      .visually-hidden {
        position: absolute;
        width: 1px;
        height: 1px;
        margin: -1px;
        padding: 0;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        border: 0;
      }
    </style>
  </head>
  <body>
    <form id="search-form" role="search" aria-label="Product search">
      <label for="search-input">Search for products</label>
      <input
        id="search-input"
        type="search"
        name="search"
        placeholder="Search groceries…"
        aria-describedby="search-desc"
      />
      <p id="search-desc" class="visually-hidden">
        Enter product name, brand or category. Results will update automatically.
      </p>
      <button type="submit">Search</button>
    </form>
    <div id="filters">
      <label for="category-select">Category</label>
      <select id="category-select">
        <option value="">All departments</option>
        <!-- Populate categories dynamically -->
      </select>
      <label for="brand-select">Brand</label>
      <select id="brand-select">
        <option value="">All brands</option>
        <!-- Populate brands dynamically -->
      </select>
    </div>
    <p id="results-status" role="status" aria-live="polite"></p>
    <ul id="results-list"></ul>

    <script type="module">
      import { SearchEngine } from './openaisle_search.js';
      // Import your product catalogue
      import items from './items.json' assert { type: 'json' };
      // Initialize engine
      const engine = new SearchEngine(items);
      const searchInput = document.getElementById('search-input');
      const categorySelect = document.getElementById('category-select');
      const brandSelect = document.getElementById('brand-select');
      const resultsList = document.getElementById('results-list');
      const status = document.getElementById('results-status');

      // Populate filter dropdowns
      function populateFilters() {
        const categories = Array.from(new Set(items.map(i => i.category))).sort();
        categories.forEach(cat => {
          const opt = document.createElement('option');
          opt.value = cat;
          opt.textContent = cat;
          categorySelect.appendChild(opt);
        });
        const brands = Array.from(new Set(items.map(i => i.brand))).sort();
        brands.forEach(brand => {
          const opt = document.createElement('option');
          opt.value = brand;
          opt.textContent = brand;
          brandSelect.appendChild(opt);
        });
      }
      populateFilters();

      function renderResults(results) {
        // Clear
        resultsList.innerHTML = '';
        results.forEach(item => {
          const li = document.createElement('li');
          li.textContent = `${item.name} – ${item.brand} – ${item.size} – $${item.price.toFixed(2)}`;
          resultsList.appendChild(li);
        });
        status.textContent = `${results.length} result${results.length !== 1 ? 's' : ''}`;
      }
      function performSearch(event) {
        if (event) event.preventDefault();
        const query = searchInput.value;
        const filters = {};
        if (categorySelect.value) filters.category = categorySelect.value;
        if (brandSelect.value) filters.brand = brandSelect.value;
        const results = engine.search(query, { filters, sortBy: 'relevance' });
        renderResults(results);
      }
      // Perform search on form submit
      document.getElementById('search-form').addEventListener('submit', performSearch);
      // Perform search on input change
      searchInput.addEventListener('input', performSearch);
      categorySelect.addEventListener('change', performSearch);
      brandSelect.addEventListener('change', performSearch);
      // Initial render
      performSearch();
    </script>
  </body>
</html>

------------------------------------------------------------------
End of example integration */