import type { AuthConfig } from "convex/server";

// Set per Convex deployment (NOT in .env.local, NOT in Vercel):
//   npx convex env set        CLERK_JWT_ISSUER_DOMAIN https://in-mule-82.clerk.accounts.dev
//   npx convex env set --prod CLERK_JWT_ISSUER_DOMAIN https://clerk.<your-domain>
//
// The value is the Issuer of the Clerk JWT template named "convex"
// (Clerk Dashboard → JWT Templates). ConvexProviderWithClerk hardcodes
// getToken({ template: "convex" }), so the template name must match exactly.
const domain = process.env.CLERK_JWT_ISSUER_DOMAIN;

if (!domain) {
  // Fail the deploy rather than shipping a deployment that trusts `undefined`.
  // A deployment with no valid issuer rejects every token, which makes
  // ctx.auth.getUserIdentity() return null for every signed-in user.
  throw new Error(
    "CLERK_JWT_ISSUER_DOMAIN is not set on this Convex deployment. " +
      "Set it with: npx convex env set CLERK_JWT_ISSUER_DOMAIN <clerk issuer url>"
  );
}

const authConfig: AuthConfig = {
  providers: [
    {
      domain,
      applicationID: "convex",
    },
  ],
};

export default authConfig;
