/**
 * What went wrong for shoppers lately, and what they had to correct.
 *   npm run problems             the last 7 days, live
 *   npm run problems -- 30       the last 30 days
 *   npm run problems -- 7 dev    the test database
 */
import { execFileSync } from "node:child_process";

const [days = "7", which = "live"] = process.argv.slice(2);
const args = ["convex", "run", "problems:recent", JSON.stringify({ days: Number(days) }), ...(which === "live" ? ["--prod"] : [])];
const found = JSON.parse(execFileSync("npx", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }));

const kinds = Map.groupBy(found, (p) => p.kind);
const total = (list) => list.reduce((sum, p) => sum + p.count, 0);
if (!found.length) console.log(`Nothing went wrong in the last ${days} days.`);
for (const [kind, list] of [...kinds].sort((a, b) => total(b[1]) - total(a[1]))) {
  console.log(`\n${kind} (${total(list)})`);
  for (const p of list.slice(0, 15)) {
    const when = new Date(p.lastAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    console.log(`  ${when}  ${p.where}${p.detail ? `: ${p.detail}` : ""}${p.count > 1 ? `  ×${p.count}` : ""}`);
  }
  if (list.length > 15) console.log(`  …and ${list.length - 15} more`);
}
