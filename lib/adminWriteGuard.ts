// lib/adminWriteGuard.ts
//
// Prevents a developer machine from writing into the PRODUCTION Convex
// deployment by accident.
//
// Why this exists: admin/bulk routes (receipt import, dataset tooling) write
// training data and learned mappings through ADMIN_CONVEX_URL, which is a
// separate variable from the app's NEXT_PUBLIC_CONVEX_URL. Those two silently
// pointed at different deployments — admin at production, app at dev — so
// running the bulk receipt importer locally would have written ~100 receipts'
// worth of training data and shorthand mappings straight into production.
//
// Reads against production are harmless. WRITES are not. This guard blocks
// only the write path, and only when the two URLs disagree in development.

export interface AdminWriteCheck {
  allowed: boolean;
  reason?: string;
  adminUrl?: string;
  appUrl?: string;
}

/** Deployment name embedded in a Convex cloud URL, for readable messages. */
function deploymentName(url?: string): string {
  if (!url) return "(unset)";
  const m = url.match(/https?:\/\/([^.]+)\.convex\.cloud/);
  return m ? m[1] : url;
}

/**
 * Assert it is safe for an admin route to WRITE.
 *
 * Blocks when running in development and ADMIN_CONVEX_URL targets a different
 * deployment than the app itself uses — the signature of a misrouted write.
 *
 * Escape hatch: set ALLOW_CROSS_DEPLOYMENT_WRITES=true when you genuinely
 * intend to write to another deployment (e.g. a one-off production backfill).
 */
export function checkAdminWriteAllowed(): AdminWriteCheck {
  const adminUrl = process.env.ADMIN_CONVEX_URL;
  const appUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

  // No override configured — admin uses the same deployment as the app.
  if (!adminUrl || adminUrl === appUrl) return { allowed: true, adminUrl, appUrl };

  if (process.env.ALLOW_CROSS_DEPLOYMENT_WRITES === "true") {
    return { allowed: true, adminUrl, appUrl };
  }

  // In production the admin URL is expected to be set deliberately by the
  // deployment environment, so only guard local/dev runs.
  if (process.env.NODE_ENV === "production") {
    return { allowed: true, adminUrl, appUrl };
  }

  return {
    allowed: false,
    adminUrl,
    appUrl,
    reason:
      `Refusing to write: ADMIN_CONVEX_URL points at "${deploymentName(adminUrl)}" ` +
      `but this app is running against "${deploymentName(appUrl)}". ` +
      `Writing here would put local/test data into another deployment. ` +
      `Point ADMIN_CONVEX_URL at the same deployment, or set ` +
      `ALLOW_CROSS_DEPLOYMENT_WRITES=true if this is intentional.`,
  };
}
