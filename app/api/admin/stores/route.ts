import { NextRequest, NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import { requireAdminRequest } from "@/lib/adminAuth";


/**
 * GET /api/admin/stores - List all store locations
 */
export async function GET() {
  const gate = await requireAdminRequest();
  if (!gate.ok) return gate.response;
  const { convex } = gate;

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
 * POST /api/admin/stores - Import Overpass data or add manual location
 * 
 * Accepts either:
 * 1. Raw Overpass API JSON response with 'elements' array
 * 2. Manual location entry with type: "manual"
 */
export async function POST(request: NextRequest) {
  const gate = await requireAdminRequest();
  if (!gate.ok) return gate.response;
  const { convex } = gate;

  try {
    const body = await request.json();
    console.log("POST /api/admin/stores - body type:", body.type);
    
    // Check if this is a manual location entry
    if (body.type === "manual") {
      console.log("Processing manual location entry");
      // Handle manual location entry
      const result = await convex.mutation(api.stores.addManualLocation, {
        chainName: body.chainName,
        storeName: body.storeName,
        address: body.address,
        city: body.city,
        state: body.state,
        zipCode: body.zipCode,
        lat: body.lat,
        lng: body.lng,
      });
      
      console.log("Manual location result:", result);
      
      return NextResponse.json({
        success: result.success,
        imported: result.success ? 1 : 0,
        skipped: result.success ? 0 : 1,
        errors: result.success ? [] : [result.error],
      });
    }
    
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
  const gate = await requireAdminRequest();
  if (!gate.ok) return gate.response;
  const { convex } = gate;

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
  const gate = await requireAdminRequest();
  if (!gate.ok) return gate.response;
  const { convex } = gate;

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
