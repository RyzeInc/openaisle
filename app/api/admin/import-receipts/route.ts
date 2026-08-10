/**
 * app/api/admin/import-receipts/route.ts
 *
 * BULK RECEIPT INGESTION — turns a pile of receipt photos into system knowledge.
 *
 * For each receipt image it:
 *   1. Reads it with the vision model (same path the live app uses)
 *   2. Normalizes every line with OUR shorthand normalizer
 *   3. Logs each line to receiptLineTraining (supervised corpus)
 *   4. Resolves DISTINCT shorthands to UPCs via OFF (deduped — a year of
 *      receipts contains the same ~500 products over and over)
 *   5. Seeds shorthandMemory with source "bulk_import"
 *
 * Seeded mappings are deliberately capped below "high" confidence: they are
 * suggestions until a human confirms one, at which point the entry is
 * promoted. That keeps a bad seed from silently propagating.
 *
 * Driver script: scripts/import-receipts.mjs
 */

import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import { normalizeShorthand, isLikelyProductLine } from "@/lib/receipt/shorthandNormalizer";
import { checkAdminWriteAllowed } from "@/lib/adminWriteGuard";

const convex = new ConvexHttpClient(
  process.env.ADMIN_CONVEX_URL || process.env.NEXT_PUBLIC_CONVEX_URL!
);

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const OFF_SEARCH_URL = "https://world.openfoodfacts.org/cgi/search.pl";

/** Shape returned by the vision receipt parser (see parse-image route). */
interface ParsedLine {
  /** Text exactly as printed on the receipt line. */
  lineText?: string;
  /** Alternate key used by the fallback parser. */
  rawText?: string;
  productName: string;
  quantity?: number;
  unitPrice?: number | null;
  totalPrice?: number;
  barcode?: string | null;
  confidence?: number;
}

/** Turn a store name into a stable chain key. */
function toChainKey(storeName?: string | null): string {
  if (!storeName) return "__global__";
  const n = storeName.toLowerCase();
  // Collapse location suffixes: "Walmart Supercenter #1234" → "walmart"
  const known = [
    "walmart", "kroger", "publix", "target", "costco", "aldi", "safeway",
    "heb", "meijer", "wegmans", "trader joe", "whole foods", "sams club",
    "sam's club", "food lion", "giant", "albertsons", "winn dixie", "sprouts",
  ];
  for (const k of known) {
    if (n.includes(k)) return k.replace(/[^a-z]/g, "");
  }
  return n.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "__global__";
}

/** Resolve one normalized shorthand to a UPC via OFF. Best-effort. */
async function resolveUpc(
  searchQuery: string
): Promise<{ upc: string; name: string } | null> {
  try {
    const url = new URL(OFF_SEARCH_URL);
    url.searchParams.set("search_terms", searchQuery);
    url.searchParams.set("search_simple", "1");
    url.searchParams.set("action", "process");
    url.searchParams.set("json", "1");
    url.searchParams.set("page_size", "1");
    url.searchParams.set("fields", "code,product_name,product_name_en");

    const res = await fetch(url.toString());
    if (!res.ok) return null;
    const data = await res.json();
    const p = data?.products?.[0];
    if (!p?.code) return null;
    return { upc: p.code, name: p.product_name_en || p.product_name || searchQuery };
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      images,
      resolveUpcs = true,
      dryRun = false,
    }: {
      images: Array<{ name: string; base64: string }>;
      resolveUpcs?: boolean;
      dryRun?: boolean;
    } = body;

    if (!Array.isArray(images) || images.length === 0) {
      return NextResponse.json({ error: "images[] required" }, { status: 400 });
    }

    // Bulk import WRITES training data and learned mappings. Refuse if the
    // admin deployment differs from the app's — that combination previously
    // pointed local imports at production.
    if (!dryRun) {
      const guard = checkAdminWriteAllowed();
      if (!guard.allowed) {
        console.error("[import-receipts] blocked:", guard.reason);
        return NextResponse.json(
          { error: "Cross-deployment write blocked", details: guard.reason },
          { status: 409 },
        );
      }
    }

    const origin = req.nextUrl.origin;
    const perReceipt: Array<Record<string, unknown>> = [];

    // Distinct shorthands across the whole batch — this is the dedupe that
    // makes a year of receipts cheap to resolve.
    const distinct = new Map<
      string,
      { chainKey: string; searchQuery: string; rawText: string; name: string; upc?: string }
    >();

    for (const img of images) {
      try {
        // 1. Vision parse — reuse the exact endpoint the live app uses
        const parseRes = await fetch(`${origin}/api/receipt/parse-image`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64: img.base64 }),
        });

        if (!parseRes.ok) {
          const detail = await parseRes.text();
          perReceipt.push({
            name: img.name,
            ok: false,
            status: parseRes.status,
            error: detail.slice(0, 200),
          });
          continue;
        }

        const parsed = await parseRes.json();
        const doc = parsed?.parsed ?? {};
        const storeName: string | null = doc.storeName ?? null;
        const chainKey = toChainKey(storeName);
        const rawLines: ParsedLine[] = Array.isArray(doc.items) ? doc.items : [];

        // 2. Normalize with OUR expertise
        const lines = [];
        for (const item of rawLines) {
          const rawText = item.lineText || item.rawText || item.productName || "";
          if (!rawText || !isLikelyProductLine(rawText)) continue;

          const norm = normalizeShorthand(rawText);
          if (norm.isEmpty) continue;

          lines.push({
            rawText,
            normalized: norm.normalized,
            predictedName: item.productName,
            predictedUpc: item.barcode ?? undefined,
            predictedConfidence: item.confidence,
            matchMethod: item.barcode ? "upc_receipt" : "llm_semantic",
            quantity: item.quantity,
            unitPrice: item.unitPrice ?? undefined,
            totalPrice: item.totalPrice,
          });

          if (!distinct.has(`${chainKey}::${norm.normalized}`)) {
            distinct.set(`${chainKey}::${norm.normalized}`, {
              chainKey,
              searchQuery: norm.searchQuery,
              rawText,
              name: item.productName,
              // A UPC printed on the receipt is ground truth — no search needed
              upc: item.barcode ?? undefined,
            });
          }
        }

        // 3. Persist the supervised corpus
        if (!dryRun && lines.length > 0) {
          await convex.mutation(api.receiptTraining.recordLines, { chainKey, lines });
        }

        perReceipt.push({
          name: img.name,
          ok: true,
          storeName,
          chainKey,
          lineCount: lines.length,
        });
      } catch (err) {
        perReceipt.push({ name: img.name, ok: false, error: String(err).slice(0, 200) });
      }
    }

    // 4/5. Resolve distinct shorthands and seed memory
    let seeded = 0;
    let resolved = 0;
    const unresolved: string[] = [];

    if (resolveUpcs) {
      for (const [key, entry] of distinct.entries()) {
        let upc = entry.upc;
        let name = entry.name;

        if (!upc) {
          const hit = await resolveUpc(entry.searchQuery);
          if (hit) {
            upc = hit.upc;
            name = name || hit.name;
            resolved++;
          }
          // Be polite to OFF between searches
          await new Promise((r) => setTimeout(r, 150));
        }

        if (!upc) {
          unresolved.push(entry.searchQuery);
          continue;
        }

        if (!dryRun) {
          await convex.mutation(api.shorthandMemory.recordConfirmation, {
            normalized: key.split("::")[1],
            rawText: entry.rawText,
            upc,
            displayName: name,
            chainKey: entry.chainKey,
            // NOT user_confirmed — stays a suggestion until a human agrees
            source: "bulk_import",
          });
        }
        seeded++;
      }
    }

    const okCount = perReceipt.filter((r) => r.ok).length;
    const totalLines = perReceipt.reduce(
      (s, r) => s + (typeof r.lineCount === "number" ? r.lineCount : 0),
      0
    );

    return NextResponse.json({
      success: true,
      dryRun,
      receipts: { processed: images.length, ok: okCount, failed: images.length - okCount },
      lines: { total: totalLines, distinctShorthands: distinct.size },
      memory: { seeded, upcResolvedViaOFF: resolved, unresolved: unresolved.length },
      // Unresolved shorthands are the highest-value input for growing the
      // abbreviation dictionary — these are the ones we failed to understand.
      unresolvedSamples: unresolved.slice(0, 40),
      perReceipt,
    });
  } catch (error) {
    console.error("[import-receipts] Error:", error);
    return NextResponse.json(
      { error: "Import failed", details: String(error) },
      { status: 500 }
    );
  }
}
