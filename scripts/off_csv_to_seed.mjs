#!/usr/bin/env node
import fs from "node:fs";
import readline from "node:readline";

function digitsOnly(value) {
  return String(value ?? "").replace(/\D/g, "");
}

function canonicalGtin(raw) {
  const d = digitsOnly(raw);
  if (!d) return null;
  if (d.length === 13 && d.startsWith("0")) return d.slice(1);
  if ([8, 12, 13, 14].includes(d.length)) return d;
  return null;
}

function pickFirst(row, keys) {
  for (const k of keys) {
    const v = row[k];
    if (v && v.trim()) return v.trim();
  }
  return null;
}

function isUsProduct(row) {
  const tags = (row.countries_tags ?? "").toLowerCase();
  if (tags.includes("en:united-states") || tags.includes("en:usa") || tags.includes("en:us")) {
    return true;
  }

  const countriesEn = (row.countries_en ?? "").toLowerCase();
  if (countriesEn.includes("united states") || /\busa\b/.test(countriesEn)) {
    return true;
  }

  const countries = (row.countries ?? "").toLowerCase();
  if (countries.includes("united states") || /\busa\b/.test(countries)) {
    return true;
  }

  return false;
}

function isLowQuality(row) {
  const statesTags = (row.states_tags ?? "").toLowerCase();
  if (statesTags.includes("product-name-to-be-completed")) return true;
  if (statesTags.includes("brands-to-be-completed")) return true;
  if (statesTags.includes("quantity-to-be-completed")) return true;
  return false;
}

function parseArgs(argv) {
  const args = {
    input: "",
    output: "",
    rejects: "",
    maxRows: 0,
    maxOutput: 0,
    progressEvery: 50000,
    noUsOnly: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--input") args.input = argv[++i];
    else if (arg === "--output") args.output = argv[++i];
    else if (arg === "--rejects") args.rejects = argv[++i];
    else if (arg === "--max-rows") args.maxRows = Number(argv[++i]);
    else if (arg === "--max-output") args.maxOutput = Number(argv[++i]);
    else if (arg === "--progress-every") args.progressEvery = Number(argv[++i]);
    else if (arg === "--no-us-only") args.noUsOnly = true;
    else if (arg === "--help") return { help: true };
  }

  return args;
}

function parseDelimitedLine(line, delimiter) {
  const fields = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];

    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      fields.push(current);
      current = "";
    } else {
      current += ch;
    }
  }

  fields.push(current);
  return fields;
}

function stripBom(value) {
  if (!value) return value;
  return value.replace(/^\uFEFF/, "");
}

function detectDelimiter(line) {
  const commas = (line.match(/,/g) || []).length;
  const tabs = (line.match(/\t/g) || []).length;
  return tabs > commas ? "\t" : ",";
}

function printHelp() {
  console.log(`Usage: node scripts/off_csv_to_seed.mjs --input <file.tsv> --output <out.jsonl> [options]

Options:
  --rejects <path>        Write rejected rows as JSONL
  --max-rows <n>          Stop after N rows read
  --max-output <n>        Stop after N rows kept
  --progress-every <n>    Log progress every N rows (default 50000)
  --no-us-only            Disable US-only filter`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.input || !args.output) {
    printHelp();
    process.exit(args.help ? 0 : 1);
  }

  const seedTime = Date.now();
  const seen = new Set();

  let headers = null;
  let delimiter = ",";
  let total = 0;
  let kept = 0;
  let dupes = 0;
  let bad = 0;
  let missing = 0;
  let notUs = 0;
  let lowQuality = 0;

  const inStream = fs.createReadStream(args.input, { encoding: "utf8" });
  const rl = readline.createInterface({ input: inStream, crlfDelay: Infinity });
  const out = fs.createWriteStream(args.output, { flags: "w" });
  const rejects = args.rejects ? fs.createWriteStream(args.rejects, { flags: "w" }) : null;

  for await (const line of rl) {
    if (!headers) {
      delimiter = detectDelimiter(line);
      headers = parseDelimitedLine(line, delimiter).map(stripBom);
      continue;
    }

    total += 1;
    if (args.maxRows && total > args.maxRows) break;
    if (!line.trim()) continue;

    const values = parseDelimitedLine(line, delimiter);
    const row = {};
    for (let i = 0; i < headers.length; i++) {
      row[headers[i]] = values[i] ?? "";
    }

    if (!args.noUsOnly && !isUsProduct(row)) {
      notUs += 1;
      continue;
    }

    if (isLowQuality(row)) {
      lowQuality += 1;
      continue;
    }

    const upc = canonicalGtin(row.code || row._id || "");
    if (!upc) {
      bad += 1;
      if (rejects) rejects.write(JSON.stringify({ reason: "bad_upc", row }) + "\n");
      continue;
    }

    const name = pickFirst(row, [
      "product_name",
      "product_name_en",
      "abbreviated_product_name",
      "generic_name",
      "generic_name_en",
    ]);
    const brand = pickFirst(row, ["brands", "brands_en"]);
    if (!name || !brand) {
      missing += 1;
      if (rejects) rejects.write(JSON.stringify({ reason: "missing_name_or_brand", row }) + "\n");
      continue;
    }

    if (seen.has(upc)) {
      dupes += 1;
      continue;
    }
    seen.add(upc);

    const lastModifiedT = Number(row.last_modified_t || 0);
    const lastModifiedMs = Number.isFinite(lastModifiedT) && lastModifiedT > 0 ? lastModifiedT * 1000 : null;

    const doc = {
      upc,
      name,
      brand,
      sizeText: pickFirst(row, ["quantity"]),
      imageUrl: pickFirst(row, ["image_url", "image_front_url"]),
      offLastModifiedT: lastModifiedMs ?? undefined,
      source: "seed",
      createdAt: lastModifiedMs ?? seedTime,
      updatedAt: seedTime,
    };

    out.write(JSON.stringify(doc) + "\n");
    kept += 1;

    if (args.maxOutput && kept >= args.maxOutput) break;

    if (args.progressEvery && total % args.progressEvery === 0) {
      console.error(
        JSON.stringify({ total, kept, dupes, bad, missing, notUs, lowQuality })
      );
    }
  }

  out.end();
  if (rejects) rejects.end();

  console.log(JSON.stringify({ total, kept, dupes, bad, missing, notUs, lowQuality }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
