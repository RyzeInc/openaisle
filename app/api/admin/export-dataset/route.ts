/**
 * app/api/admin/export-dataset/route.ts
 *
 * Exports the shelf-tag corpus as JSONL — one training example per line —
 * the standard input format for vision fine-tuning pipelines.
 *
 *   GET /api/admin/export-dataset                → all labeled examples
 *   GET /api/admin/export-dataset?goldOnly=true  → human-verified only
 *   GET /api/admin/export-dataset?format=stats   → readiness report
 *   GET /api/admin/export-dataset?labelsOnly=true → labels without images
 *
 * Each JSONL line:
 *   { "image": {...}, "label": {...}, "weight": 2, "isGold": true, "meta": {...} }
 *
 * This is the artifact that lets us train our own model and stop renting one.
 */

import { NextRequest, NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import { requireAdminRequest } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const gate = await requireAdminRequest();
  if (!gate.ok) return gate.response;
  const { convex } = gate;

  try {
    const { searchParams } = new URL(req.url);
    const format = searchParams.get("format") ?? "jsonl";
    const goldOnly = searchParams.get("goldOnly") === "true";
    const labelsOnly = searchParams.get("labelsOnly") === "true";
    const includeUsed = searchParams.get("includeUsed") === "true";
    const limit = Number(searchParams.get("limit") ?? 500);

    // Readiness report — "can we train our own model yet?"
    if (format === "stats") {
      const [shelf, receipt, memory, independence] = await Promise.all([
        convex.query(api.datasetExport.corpusStats, {}),
        convex.query(api.receiptTraining.stats, {}),
        convex.query(api.shorthandMemory.stats, {}),
        convex.query(api.selfSufficiency.report, {}),
      ]);

      return NextResponse.json({
        // How independent are we of outside services right now?
        // See docs/EXTERNAL_DEPENDENCIES.md for the standing principle.
        selfSufficiency: independence,
        shelfTagCorpus: shelf,
        receiptMatcherCorpus: receipt,
        learnedMemory: memory,
        summary: {
          canTrainShelfModel: shelf.readyToTrain,
          canTrainMatcher: receipt.readyToTrain,
          // Every learned mapping is a lookup we never pay for again
          lookupsSavedByMemory: memory.estimatedLookupsSaved,
          independentCapabilities: `${independence.summary.independentCapabilities}/${independence.summary.totalCapabilities}`,
          biggestRemainingDependency: independence.summary.biggestRemainingDependency,
        },
      });
    }

    const data = await convex.query(api.datasetExport.exportShelfTagDataset, {
      limit,
      goldOnly,
      includeUsed,
      labelsOnly,
    });

    if (format === "json") {
      return NextResponse.json(data);
    }

    // JSONL — one example per line
    const lines = (data.examples as unknown[])
      .map((ex) => JSON.stringify(ex))
      .join("\n");
    const stamp = new Date().toISOString().split("T")[0];
    const name = goldOnly
      ? `shelf-tags-gold-${stamp}.jsonl`
      : `shelf-tags-${stamp}.jsonl`;

    return new NextResponse(lines, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Content-Disposition": `attachment; filename="${name}"`,
        "X-Example-Count": String(data.count),
        "X-Gold-Count": String(data.goldCount),
      },
    });
  } catch (error) {
    console.error("[export-dataset] Error:", error);
    return NextResponse.json(
      { error: "Failed to export dataset", details: String(error) },
      { status: 500 }
    );
  }
}
