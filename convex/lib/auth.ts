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
import { ADMIN_DISABLED } from "../../lib/adminSwitch";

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

/**
 * ⚠️ TEMPORARY — ADMIN GATE DISABLED
 *
 * While this is `false`, `requireAdmin` waves everyone through and the admin
 * data layer is effectively public. Nothing else has been removed: flip this
 * to `true` and the gate below resumes exactly as written.
 *
 * To re-enable, all three of these must be switched back together:
 *   1. this constant
 *   2. ADMIN_GATE_ENABLED in lib/adminAuth.ts   (the API routes)
 *   3. ADMIN_GATE_ENABLED in proxy.ts           (the middleware)
 *
 * Before turning it on, grant yourself admin or you'll lock yourself out:
 *   npx convex env set ADMIN_CLERK_USER_IDS "user_yourClerkId"
 */
const ADMIN_GATE_ENABLED = false;

/**
 * Clerk user ids granted admin without a database write, e.g.
 *   npx convex env set ADMIN_CLERK_USER_IDS "user_abc,user_def"
 *
 * This exists so the first admin can be created on a fresh deployment — there
 * is no bootstrap path through the UI, by design.
 */
function envAdminClerkIds(): string[] {
  return (process.env.ADMIN_CLERK_USER_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

/** True when this user row, or its Clerk id, carries admin access. */
export function isAdminUser(user: Doc<"users"> | null): boolean {
  if (ADMIN_DISABLED) return false;

  // Gate disabled: report everyone as admin so the dashboard still renders.
  if (!ADMIN_GATE_ENABLED) return true;

  if (!user) return false;
  if (user.status !== "active") return false;
  return user.role === "admin" || envAdminClerkIds().includes(user.clerkUserId);
}

/**
 * Gate for every admin-only query/mutation.
 *
 * Throws for signed-out callers and for signed-in non-admins alike, and never
 * reveals which of the two happened. Call this first in the handler, before any
 * `ctx.db` access.
 *
 * Currently refuses everyone — see lib/adminSwitch.ts.
 */
export async function requireAdmin(ctx: AnyCtx): Promise<Doc<"users"> | null> {
  if (ADMIN_DISABLED) throw new Error("Not authorized");
  if (!ADMIN_GATE_ENABLED) return null;

  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Not authorized");

  const user = await getUserByClerkId(ctx, identity.subject);
  if (!isAdminUser(user)) throw new Error("Not authorized");

  return user as Doc<"users">;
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
