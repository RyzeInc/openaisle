// lib/auth.ts
//
// Authentication and authorization utilities for admin endpoints

import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

/**
 * Verify that the request is from an authenticated admin user.
 * Returns the user session if authorized, otherwise throws an error.
 */
export async function requireAdminAuth() {
  const { userId, sessionClaims } = await auth();

  if (!userId) {
    throw new Error("Unauthorized: User not authenticated");
  }

  // Check for admin role in Clerk metadata
  const userRole = (sessionClaims?.metadata as any)?.role || (sessionClaims as any)?.role || "user";
  
  if (userRole !== "admin") {
    throw new Error("Forbidden: User does not have admin role");
  }

  return { userId, userRole };
}

/**
 * Wrapper for admin-protected endpoints.
 * Usage: wrap your GET/POST/DELETE/etc handler with this.
 * 
 * Example:
 * export const GET = withAdminAuth(async (req) => {
 *   // Your handler code
 * });
 */
export function withAdminAuth(
  handler: (req: Request | any, user: { userId: string; userRole: string }) => Promise<Response>
) {
  return async (req: Request | any) => {
    try {
      const user = await requireAdminAuth();
      return await handler(req, user);
    } catch (error: any) {
      console.error("[Admin Auth] Error:", error.message);
      
      if (error.message.includes("not authenticated")) {
        return NextResponse.json(
          { error: "Unauthorized: Authentication required" },
          { status: 401 }
        );
      }
      
      if (error.message.includes("does not have admin role")) {
        return NextResponse.json(
          { error: "Forbidden: Admin role required" },
          { status: 403 }
        );
      }

      return NextResponse.json(
        { error: "Internal server error" },
        { status: 500 }
      );
    }
  };
}

