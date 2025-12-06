import type { AuthConfig } from "convex/server";

const authConfig: AuthConfig = {
  providers: [
    {
      domain: "https://in-mule-82.clerk.accounts.dev",
      applicationID: "convex",
    },
  ],
};

export default authConfig;
