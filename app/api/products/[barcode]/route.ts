import { NextResponse } from 'next/server';

/**
 * Server-side proxy for Open Food Facts API lookups.
 * Queries multiple OFF databases in parallel for maximum coverage.
 * Falls back gracefully if product is not found.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ barcode: string }> }
) {
  const { barcode } = await params;
  
  console.log(`[OFF API] Looking up barcode: ${barcode}`);
  
  // Validate barcode format
  if (!/^\d{8,14}$/.test(barcode)) {
    console.log(`[OFF API] Invalid barcode format: ${barcode}`);
    return NextResponse.json(
      { error: 'Invalid barcode format' },
      { status: 400 }
    );
  }
  
  // Query multiple OFF databases in parallel for maximum coverage
  // Using world endpoint as primary (most comprehensive)
  const databases = [
    'world',           // Global database (most comprehensive)
    'world-obf',       // Open Beauty Facts (cosmetics)
    'world-opf',       // Open Pet Food Facts
    'world-opff',      // Open Products Facts (non-food)
  ];
  
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000); // 5s timeout for world endpoints
  
  try {
    const fetches = databases.map(async (db) => {
      const url = `https://${db === 'world' ? 'world' : db}.openfoodfacts.org/api/v2/product/${barcode}.json`;
      console.log(`[OFF API] Fetching from ${db}: ${url}`);
      
      try {
        const response = await fetch(url, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'OpenAisle/1.0 (contact@openaisle.app)',
          },
        });
        
        if (!response.ok) {
          console.log(`[OFF API] ${db} returned status ${response.status}`);
          return null;
        }
        
        const data = await response.json();
        console.log(`[OFF API] ${db} returned status: ${data.status}, product: ${data.product?.product_name || 'N/A'}`);
        
        if (data.status === 1 && data.product) {
          return data;
        }
        return null;
      } catch (err) {
        console.log(`[OFF API] Error fetching from ${db}:`, err);
        return null;
      }
    });
    
    // Race all fetches - return first successful result
    const results = await Promise.all(fetches);
    const found = results.find((r) => r !== null);
    
    clearTimeout(timeout);
    
    if (found) {
      console.log(`[OFF API] Found product: ${found.product.product_name}`);
      return NextResponse.json(found);
    }
    
    console.log(`[OFF API] Product not found in any database`);
    return NextResponse.json(
      { status: 0, status_verbose: 'product not found' },
      { status: 404 }
    );
  } catch (error) {
    clearTimeout(timeout);
    console.error('[OFF API] Error fetching from OFF:', error);
    return NextResponse.json(
      { error: 'Failed to fetch product data' },
      { status: 500 }
    );
  }
}
