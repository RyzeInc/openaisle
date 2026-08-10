#!/usr/bin/env node
/**
 * scripts/import-receipts.mjs
 *
 * Bulk-ingest a folder of receipts into the learning system.
 *
 * Accepts PDFs (multi-page — e.g. an iOS Notes batch scan), HEIC, JPG, PNG.
 * Each page/photo is normalized to a downscaled JPEG, sent through the
 * vision parser, and used to seed shorthandMemory + receiptLineTraining.
 *
 * Usage:
 *   node scripts/import-receipts.mjs <folder> [options]
 *
 * Options:
 *   --batch N      receipts per request (default 4)
 *   --delay MS     pause between batches (default 1500; raise on free tier)
 *   --limit N      only process the first N receipts
 *   --dry-run      parse and report, write nothing
 *   --no-upc       skip OFF resolution (faster; seeds training log only)
 *   --url URL      app base URL (default http://localhost:3000)
 *
 * Prereqs: `npm run dev` running, and for PDFs: python3 -m pip install pymupdf
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";

// ── args ────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
if (argv.length === 0 || argv[0].startsWith("--")) {
  console.error("Usage: node scripts/import-receipts.mjs <folder> [--batch N] [--delay MS] [--limit N] [--dry-run] [--no-upc] [--max-edge N] [--url URL]");
  process.exit(1);
}

const SRC = argv[0];
const flag = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i !== -1 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : fallback;
};
const has = (name) => argv.includes(`--${name}`);

const BATCH = Number(flag("batch", 4));
const DELAY = Number(flag("delay", 1500));
const LIMIT = Number(flag("limit", 0));
const DRY_RUN = has("dry-run");
const RESOLVE_UPCS = !has("no-upc");
const BASE_URL = flag("url", "http://localhost:3000");
// Receipts need more pixels than shelf tags to stay legible, but image
// tokens scale with area — on a rate-limited tier a full-res receipt can
// exceed the per-request token ceiling. Tune with --max-edge.
const MAX_EDGE = Number(flag("max-edge", 1400));

if (!fs.existsSync(SRC)) {
  console.error(`Folder not found: ${SRC}`);
  process.exit(1);
}

const WORK = fs.mkdtempSync(path.join(os.tmpdir(), "receipt-import-"));

// ── conversion helpers ──────────────────────────────────────────────────

/** HEIC/JPG/PNG → downscaled JPEG via macOS sips. */
function convertImage(src, dst) {
  execFileSync("sips", ["-s", "format", "jpeg", "-Z", String(MAX_EDGE), src, "--out", dst], {
    stdio: "ignore",
  });
  return [dst];
}

/** PDF → one JPEG per page via pymupdf. */
function convertPdf(src, outDir, stem) {
  const script = `
import sys, fitz
src, out_dir, stem, max_edge = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
doc = fitz.open(src)
paths = []
for i, page in enumerate(doc):
    rect = page.rect
    scale = max_edge / max(rect.width, rect.height)
    pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale))
    p = f"{out_dir}/{stem}_p{i+1}.jpg"
    pix.save(p)
    paths.append(p)
print("\\n".join(paths))
`;
  const out = execFileSync("python3", ["-c", script, src, outDir, stem, String(MAX_EDGE)], {
    encoding: "utf8",
  });
  return out.trim().split("\n").filter(Boolean);
}

// ── gather + convert ────────────────────────────────────────────────────
const entries = fs
  .readdirSync(SRC)
  .filter((f) => !f.startsWith("."))
  .sort();

console.log(`Found ${entries.length} file(s) in ${SRC}`);

const pages = [];
for (const name of entries) {
  const full = path.join(SRC, name);
  if (!fs.statSync(full).isFile()) continue;
  const ext = path.extname(name).toLowerCase();
  const stem = path.basename(name, ext).replace(/[^A-Za-z0-9_-]/g, "_");

  try {
    if (ext === ".pdf") {
      const out = convertPdf(full, WORK, stem);
      out.forEach((p) => pages.push({ name: path.basename(p), file: p }));
      console.log(`  ${name}: ${out.length} page(s)`);
    } else if ([".heic", ".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff"].includes(ext)) {
      const dst = path.join(WORK, `${stem}.jpg`);
      convertImage(full, dst);
      pages.push({ name: `${stem}.jpg`, file: dst });
    } else {
      console.log(`  ${name}: skipped (unsupported ${ext})`);
    }
  } catch (err) {
    console.warn(`  ${name}: conversion failed — ${err.message?.slice(0, 120)}`);
  }
}

const selected = LIMIT > 0 ? pages.slice(0, LIMIT) : pages;
console.log(`\n${selected.length} receipt page(s) ready. Batch=${BATCH} delay=${DELAY}ms dryRun=${DRY_RUN}\n`);

if (selected.length === 0) process.exit(0);

// ── send ────────────────────────────────────────────────────────────────
const totals = {
  processed: 0, ok: 0, failed: 0,
  lines: 0, distinct: 0, seeded: 0, resolved: 0, unresolved: 0,
};
const unresolvedSamples = new Set();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (let i = 0; i < selected.length; i += BATCH) {
  const slice = selected.slice(i, i + BATCH);
  const images = slice.map((p) => ({
    name: p.name,
    base64: fs.readFileSync(p.file).toString("base64"),
  }));

  const label = `[${i + 1}-${Math.min(i + BATCH, selected.length)}/${selected.length}]`;
  try {
    const res = await fetch(`${BASE_URL}/api/admin/import-receipts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ images, dryRun: DRY_RUN, resolveUpcs: RESOLVE_UPCS }),
    });

    if (!res.ok) {
      console.warn(`${label} HTTP ${res.status}: ${(await res.text()).slice(0, 160)}`);
      totals.failed += slice.length;
    } else {
      const r = await res.json();
      totals.processed += r.receipts.processed;
      totals.ok += r.receipts.ok;
      totals.failed += r.receipts.failed;
      totals.lines += r.lines.total;
      totals.distinct += r.lines.distinctShorthands;
      totals.seeded += r.memory.seeded;
      totals.resolved += r.memory.upcResolvedViaOFF;
      totals.unresolved += r.memory.unresolved;
      (r.unresolvedSamples || []).forEach((s) => unresolvedSamples.add(s));

      console.log(
        `${label} ok=${r.receipts.ok}/${r.receipts.processed} ` +
          `lines=${r.lines.total} seeded=${r.memory.seeded} unresolved=${r.memory.unresolved}`
      );
    }
  } catch (err) {
    console.warn(`${label} request failed: ${err.message}`);
    totals.failed += slice.length;
  }

  if (i + BATCH < selected.length) await sleep(DELAY);
}

// ── report ──────────────────────────────────────────────────────────────
console.log("\n" + "=".repeat(60));
console.log("RECEIPT IMPORT COMPLETE");
console.log("=".repeat(60));
console.log(`Receipts parsed     : ${totals.ok}/${totals.processed} (${totals.failed} failed)`);
console.log(`Line items captured : ${totals.lines}`);
console.log(`Distinct shorthands : ${totals.distinct}`);
console.log(`Memory entries seeded: ${totals.seeded}  (UPC via OFF: ${totals.resolved})`);
console.log(`Unresolved          : ${totals.unresolved}`);

if (unresolvedSamples.size > 0) {
  console.log("\nShorthands we could NOT resolve — these are the best candidates");
  console.log("for new abbreviation-dictionary entries:");
  [...unresolvedSamples].slice(0, 30).forEach((s) => console.log(`  · ${s}`));
}

console.log(`\nTemp files: ${WORK}`);
console.log(`Check readiness: curl -s "${BASE_URL}/api/admin/export-dataset?format=stats" | python3 -m json.tool`);
