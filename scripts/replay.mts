/**
 * Reads the founder's own receipts and shelf tags again, and says what changed.
 * Run it before every release, and again afterwards.
 *
 *   npm run replay                                   the live site
 *   npm run replay -- https://the-test-site…         a test site
 *
 * The photos are in private/replays, which is never committed: this repository
 * is public. expected.json there says what each one should give. A photo costs
 * a small fraction of a cent.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { shelfLabelToInferred } from "../lib/priceBasisInference";
import { checkYear } from "../lib/receipt/receiptParser";
import { toChainKey } from "../lib/receipt/shorthandNormalizer";

interface Expected {
  tags: Record<string, Record<string, unknown>>;
  receipts: Record<string, { store: string; date?: string; total: number; lines: Array<{ text: string; price: number }> }>;
}

const base = (process.argv[2] ?? "https://openaisle.app").replace(/\/$/, "");
const folder = process.env.REPLAYS ?? join(process.cwd(), "private/replays");
if (!existsSync(join(folder, "expected.json"))) {
  console.error(`There are no photos to replay in ${folder}.`);
  process.exit(2);
}
const expected: Expected = JSON.parse(readFileSync(join(folder, "expected.json"), "utf8"));

async function read(path: string, file: string) {
  // Private test sites let this in with a key from Vercel. See docs/RELEASING.md.
  const bypass = process.env.TEST_SITE_KEY;
  const ask = () => fetch(base + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(bypass && { "x-vercel-protection-bypass": bypass }) },
    body: JSON.stringify({ imageBase64: readFileSync(join(folder, file)).toString("base64") }),
    signal: AbortSignal.timeout(90_000),
  });
  // A dropped connection says nothing about the reader. A wrong answer isn't retried.
  const response = await ask().catch(ask);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${response.status} ${body.error ?? ""}`);
  return body;
}

async function tag(file: string): Promise<string[]> {
  const { label } = await read("/api/ml/ocr-image", file);
  const got = (label && shelfLabelToInferred(label)) as Record<string, unknown> | null;
  return Object.entries(expected.tags[file])
    .filter(([field, value]) => (got?.[field] ?? null) !== value)
    .map(([field, value]) => `${field} should be ${value}, got ${got?.[field] ?? "nothing"}`);
}

const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
async function receipt(file: string): Promise<string[]> {
  const { parsed } = await read("/api/receipt/parse-image", file);
  const want = expected.receipts[file];
  const wrong: string[] = [];
  if (toChainKey(parsed.storeName) !== want.store) wrong.push(`store should be ${want.store}, got ${parsed.storeName}`);
  const date = checkYear(parsed.receiptDate, parsed.receiptBarcode ?? "");
  if (want.date && date !== want.date) wrong.push(`date should be ${want.date}, got ${date}`);
  if (parsed.total !== want.total) wrong.push(`total should be ${want.total}, got ${parsed.total}`);
  const items = [...parsed.items] as Array<{ lineText: string; totalPrice: number }>;
  for (const line of want.lines) {
    // The price decides. The wording may differ by a letter from one read to the next.
    const at = items.findIndex((i) => i.totalPrice === line.price && plain(i.lineText).includes(plain(line.text)));
    if (at >= 0) items.splice(at, 1);
    else wrong.push(`missing "${line.text}" at ${line.price}`);
  }
  for (const extra of items) wrong.push(`unexpected "${extra.lineText}" at ${extra.totalPrice}`);
  return wrong;
}

const jobs = [
  ...Object.keys(expected.receipts).map((file) => ({ file, check: receipt })),
  ...Object.keys(expected.tags).map((file) => ({ file, check: tag })),
];
let failed = 0;
const next = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const wrong = await job.check(job.file).catch((err) => [String(err)]);
    if (wrong.length) failed++;
    console.log(wrong.length ? `✗ ${job.file}\n    ${wrong.join("\n    ")}` : `✓ ${job.file}`);
  }
};
console.log(`Reading ${jobs.length} photos at ${base}`);
await Promise.all(Array.from({ length: 5 }, next));
console.log(failed ? `${failed} came out different` : "All read right");
process.exit(failed ? 1 : 0);
