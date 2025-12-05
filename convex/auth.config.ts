const domain = process.env.CLERK_FRONTEND_API_URL;

if (!domain) {
  throw new Error("Missing CLERK_FRONTEND_API_URL in environment");
}

export default {
  providers: [
    {
      domain,
      applicationID: "convex",
    },
  ],
};
