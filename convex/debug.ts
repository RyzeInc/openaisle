import { query } from "./_generated/server";

export const ping = query({
  args: {},
  handler: async () => "debug ok",
});
