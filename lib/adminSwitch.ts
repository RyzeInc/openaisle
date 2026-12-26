/**
 * Master off switch for everything admin: the /admin page, the /api/admin
 * routes and the admin database functions.
 *
 * While `true`, nobody gets in, admins included. It overrides the
 * ADMIN_GATE_ENABLED constants. Before setting it back to `false`, turn those
 * gates on (see convex/lib/auth.ts), or the admin tools are public again.
 *
 * Takes effect only once both the site and the Convex functions are deployed.
 */
export const ADMIN_DISABLED: boolean = true;
