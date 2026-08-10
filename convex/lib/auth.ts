// convex/lib/auth.ts
//
// Server-side identity helpers.
//
// Everything here is a plain async function — nothing is wrapped in
// query()/mutation()/action(), so none of it is registered as callable
// Convex API. Import these from function modules; never call them from a client.

import type { UserIdentity } from "convex/server";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";

export type AnyCtx = QueryCtx | MutationCtx;

/**
 * Owner keys minted for signed-out devices by lib/useOwnerKey.ts:
 * `anon_${crypto.randomUUID()}`, with a `anon_${Date.now()}` fallback.
 */
const ANON_OWNER_KEY_PATTERN = /^anon_[A-Za-z0-9-]{8,64}$/;

/**
 * Legacy bare literal produced by the `ownerKey || "anon"` fallbacks in
 * ScanTab. It is a shared bucket, not a real identity — accepted for one
 * release so in-flight PWA clients keep working, then removed.
 */
const LEGACY_ANON_OWNER_KEY = "anon";

export function isAnonymousOwnerKey(key: string): boolean {
  return key === LEGACY_ANON_OWNER_KEY || ANON_OWNER_KEY_PATTERN.test(key);
}

export async function getIdentity(ctx: AnyCtx): Promise<UserIdentity | null> {
  return await ctx.auth.getUserIdentity();
}

export async function requireIdentity(ctx: AnyCtx): Promise<UserIdentity> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Not authenticated");
  return identity;
}

export async function getUserByClerkId(
  ctx: AnyCtx,
  clerkUserId: string
): Promise<Doc<"users"> | null> {
  return await ctx.db
    .query("users")
    .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", clerkUserId))
    .first();
}

/** Current user's `users` row, or null when signed out / not yet bootstrapped. */
export async function getUser(ctx: AnyCtx): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return await getUserByClerkId(ctx, identity.subject);
}

export async function requireUser(ctx: AnyCtx): Promise<Doc<"users">> {
  const identity = await requireIdentity(ctx);
  const user = await getUserByClerkId(ctx, identity.subject);
  if (!user) {
    throw new Error("No user record for this identity; call users.ensureMyUser first.");
  }
  return user;
}

/**
 * Mutation-only: get the caller's `users` row, creating it if this is their
 * first write. Shared with convex/users.ts so there is one implementation.
 */
export async function getOrCreateUserDoc(
  ctx: MutationCtx,
  clerkUserId: string
): Promise<Doc<"users">> {
  const existing = await getUserByClerkId(ctx, clerkUserId);
  if (existing) return existing;

  const _id = await ctx.db.insert("users", {
    clerkUserId,
    phoneHash: undefined,
    createdAt: Date.now(),
    status: "active",
  });
  const user = await ctx.db.get(_id);
  if (!user) throw new Error("Failed to create user.");
  return user;
}

export type ResolvedOwner = {
  /**
   * The value to persist in `ownerKey` columns. For signed-in callers this is
   * the Clerk user id (`identity.subject`), which is what `users.clerkUserId`
   * holds — so downstream joins actually match.
   */
  ownerKey: string;
  /** Set only when signed in AND a `users` row exists. */
  userId?: Id<"users">;
  isAnonymous: boolean;
};

/**
 * Derive the owner of a write from the request, never from a client argument.
 *
 * 1. Authenticated  → the Clerk subject. `providedOwnerKey` is ignored entirely,
 *    so a caller cannot attribute writes to someone else.
 * 2. Anonymous      → the client's `anon_*` key, shape-checked. This is what
 *    keeps signed-out baskets and scans working.
 * 3. Otherwise      → reject.
 *
 * Step 2's shape check is what closes impersonation: the shipped client only
 * ever emits `anon_*`, so a `user_...` key can only come from a hand-crafted
 * request.
 */
export async function resolveOwner(
  ctx: AnyCtx,
  providedOwnerKey?: string
): Promise<ResolvedOwner> {
  const identity = await ctx.auth.getUserIdentity();

  if (identity) {
    const user = await getUserByClerkId(ctx, identity.subject);
    return { ownerKey: identity.subject, userId: user?._id, isAnonymous: false };
  }

  if (providedOwnerKey && isAnonymousOwnerKey(providedOwnerKey)) {
    return { ownerKey: providedOwnerKey, isAnonymous: true };
  }

  throw new Error(
    "Missing or invalid owner key. Sign in, or pass the device's anon_* key."
  );
}

/**
 * Mutation-flavoured `resolveOwner` that also materialises the `users` row for
 * signed-in callers, so first-write-before-bootstrap still earns credit.
 */
export async function resolveOwnerForWrite(
  ctx: MutationCtx,
  providedOwnerKey?: string
): Promise<ResolvedOwner> {
  const identity = await ctx.auth.getUserIdentity();

  if (identity) {
    const user = await getOrCreateUserDoc(ctx, identity.subject);
    return { ownerKey: identity.subject, userId: user._id, isAnonymous: false };
  }

  return await resolveOwner(ctx, providedOwnerKey);
}

/**
 * Read-flavoured `resolveOwner`: returns null instead of throwing when there is
 * no usable identity. A signed-out visitor with no device key should see an
 * empty basket, not an error.
 */
export async function resolveOwnerForRead(
  ctx: AnyCtx,
  providedOwnerKey?: string
): Promise<ResolvedOwner | null> {
  const identity = await ctx.auth.getUserIdentity();

  if (identity) {
    const user = await getUserByClerkId(ctx, identity.subject);
    return { ownerKey: identity.subject, userId: user?._id, isAnonymous: false };
  }

  if (providedOwnerKey && isAnonymousOwnerKey(providedOwnerKey)) {
    return { ownerKey: providedOwnerKey, isAnonymous: true };
  }

  return null;
}

/**
 * Assert the caller owns `basketOwnerKey`. Used by mutations addressed by a
 * record id rather than an owner key, where there is otherwise nothing tying
 * the row to the caller.
 */
export async function assertOwns(
  ctx: AnyCtx,
  basketOwnerKey: string,
  providedOwnerKey?: string
): Promise<void> {
  const owner = await resolveOwnerForRead(ctx, providedOwnerKey);
  if (!owner || owner.ownerKey !== basketOwnerKey) {
    throw new Error("Not authorized to modify this item");
  }
}
