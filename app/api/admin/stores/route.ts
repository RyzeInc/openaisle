import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";

const convex = new ConvexHttpClient(process.env.ADMIN_CONVEX_URL || process.env.NEXT_PUBLIC_CONVEX_URL!);

/**
 * GET /api/admin/stores - List all store locations
 */
export async function GET() {
  try {
    const locations = await convex.query(api.stores.listStoreLocations);
    const allStores = await convex.query(api.stores.listStores);
    
    return NextResponse.json({
      locations,
      allStores,
      stats: {
        totalLocations: locations.length,
        totalStores: allStores.length,
        chains: new Set(allStores.map(s => s.chainSlug)).size,
      }
    });
  } catch (error) {
    console.error("Error fetching stores:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/stores - Import Overpass data
 * 
 * Accepts raw Overpass API JSON response and extracts store locations.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Support both full Overpass response and just the elements array
    let elements: unknown[];
    let defaultStoreName: string | undefined;
    
    if (body.elements) {
      // Full Overpass response format
      elements = body.elements;
      defaultStoreName = body.defaultStoreName;
    } else if (Array.isArray(body)) {
      // Just the elements array
      elements = body;
    } else if (body.data?.elements) {
      // Wrapped format
      elements = body.data.elements;
      defaultStoreName = body.defaultStoreName;
    } else {
      return NextResponse.json(
        { error: "Invalid format. Expected Overpass API JSON with 'elements' array." },
        { status: 400 }
      );
    }
    
    if (!elements || elements.length === 0) {
      return NextResponse.json(
        { error: "No elements found in the provided data." },
        { status: 400 }
      );
    }
    
    // Call Convex mutation to import the data
    const result = await convex.mutation(api.stores.importOverpassLocations, {
      elements,
      defaultStoreName,
    });
    
    return NextResponse.json({
      success: true,
      imported: result.imported,
      skipped: result.skipped,
      errors: result.errors.slice(0, 20), // Limit errors returned
      totalErrors: result.errors.length,
    });
    
  } catch (error) {
    console.error("Error importing Overpass data:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/admin/stores - Update a store location
 */
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { storeId, storeIds, name, address, lat, lng, hidden } = body;
    
    // Bulk hide/show operation
    if (storeIds && Array.isArray(storeIds) && hidden !== undefined) {
      await convex.mutation(api.stores.bulkSetStoresHidden, {
        storeIds: storeIds as any[],
        hidden,
      });
      return NextResponse.json({ success: true, updated: storeIds.length, hidden });
    }
    
    if (!storeId) {
      return NextResponse.json(
        { error: "storeId is required" },
        { status: 400 }
      );
    }
    
    await convex.mutation(api.stores.updateStoreLocation, {
      storeId: storeId as any,
      name,
      address,
      lat,
      lng,
      hidden,
    });
    
    return NextResponse.json({ success: true });
    
  } catch (error) {
    console.error("Error updating store:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/stores - Delete store locations
 * 
 * Query params:
 * - id: Delete specific store by ID
 * - all: Delete all locations (use with caution)
 */
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const storeId = searchParams.get("id");
    const deleteAll = searchParams.get("all") === "true";
    
    if (deleteAll) {
      const result = await convex.mutation(api.stores.deleteAllStoreLocations);
      return NextResponse.json({
        success: true,
        deleted: result.deleted,
      });
    }
    
    if (storeId) {
      await convex.mutation(api.stores.deleteStoreLocation, {
        storeId: storeId as any,
      });
      return NextResponse.json({ success: true });
    }
    
    return NextResponse.json(
      { error: "Specify 'id' or 'all=true' query parameter" },
      { status: 400 }
    );
    
  } catch (error) {
    console.error("Error deleting store:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
