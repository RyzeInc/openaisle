import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Whatever couldn't be copied or looked up when it was saved.
crons.daily("finish keeping products", { hourUTC: 8, minuteUTC: 10 }, internal.keep.finishKeeping, {});
crons.daily("finish placing stores", { hourUTC: 8, minuteUTC: 25 }, internal.placeStores.finishPlacing, {});
crons.daily("forget old problems and counts", { hourUTC: 8, minuteUTC: 40 }, internal.problems.forgetOld, {});

export default crons;
