// app/api/receipt/check-matches/route.ts
//
// Second look at a reviewed receipt: does each product it was matched to
// really fit the line in the photo? See lib/receipt/matchReview.ts.

import { NextRequest, NextResponse } from "next/server";
import { readImageWithVision, activeVisionProvider } from "@/lib/ml/visionClient";
import type { MatchCheckLine } from "@/lib/receipt/matchReview";
import { readerFailed } from "@/lib/ml/readerFailed";
import { refuseIfOverused } from "@/lib/readerLimits";

export const maxDuration = 60;

const MAX_LINES = 200;

const CHECK_PROMPT = `You double-check a receipt scanner. You get a photo of a store receipt and a numbered list. Each entry is one line of that receipt and the product it was matched to in a product database. Its price is about to be published under that product for other shoppers, so a wrong match does real harm. A needless question also costs the shopper time, so only raise real doubts.

For each entry, find the line in the photo, work out for yourself what was bought, and compare that with "product". "readAs" and "brand" are the scanner's own reading and may be mistaken.

Verdicts:
- "right": the product fits the line.
- "unsure": something specific doesn't fit, but it could still be the product.
- "wrong": it's a different product, or "pricePaid" isn't what the photo shows for that line.

What to compare: the kind of product, the brand, organic or not, the flavor or variety, and the size when the line prints one.

What is not a reason to doubt a match:
- Wording. Volunteers write the product names, so word order, spelling, language, missing details and a missing brand or size mean nothing by themselves.
- A line that shows no brand, such as loose produce, matched to some brand of that same item.
- A detail the line leaves out, such as the size or the flavor.
- "pricePaid" being lower than the first price printed, when a discount is printed under the line.

A store's own brand is sold only by that store, so another chain's brand is "wrong".
When "scanned" is true, the shopper scanned the barcode on the package. Trust the brand, size and variety. Answer "wrong" only if it's plainly a different kind of product from the line, which means they scanned the wrong package.

"reason" is one short sentence for the shopper, in plain words, naming what doesn't fit: "The receipt says bone broth, but this is regular broth." Leave it empty when the verdict is "right".

Return only this JSON, with one entry for every number in the list:
{"checks":[{"n":1,"bought":"<what the line is, in your own reading>","verdict":"right"|"unsure"|"wrong","reason":""}]}`;

export async function POST(request: NextRequest) {
  const refusal = await refuseIfOverused(request, "check");
  if (refusal) return refusal;
  if (activeVisionProvider() === "none") {
    return NextResponse.json({ error: "No vision provider configured." }, { status: 503 });
  }

  let body: { imageBase64?: unknown; storeName?: unknown; lines?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected JSON" }, { status: 400 });
  }
  const { imageBase64, storeName, lines } = body;
  if (typeof imageBase64 !== "string" || !imageBase64 || !Array.isArray(lines) || lines.length === 0 || lines.length > MAX_LINES) {
    return NextResponse.json({ error: "imageBase64 and 1 to 200 lines are required" }, { status: 400 });
  }

  const result = await readImageWithVision({
    systemPrompt: CHECK_PROMPT,
    userText: `Store: ${typeof storeName === "string" && storeName ? storeName.slice(0, 100) : "see the photo"}\n\n${(lines as MatchCheckLine[])
      .map((l) => JSON.stringify(l).slice(0, 1000))
      .join("\n")}`,
    imageBase64,
    maxTokens: activeVisionProvider() === "anthropic" ? 16000 : 4096,
    effort: "medium",
  });
  if (!result.ok) {
    console.error("[Match check] reader error:", result.provider, result.error);
    return readerFailed("check", `${result.status ?? ""} ${result.error ?? ""}`);
  }

  try {
    const { checks } = JSON.parse(result.content.match(/\{[\s\S]*\}/)?.[0] ?? "");
    if (!Array.isArray(checks)) throw new Error("no checks");
    return NextResponse.json({ checks, model: result.model, timeMs: result.latencyMs });
  } catch {
    console.error("[Match check] unreadable answer:", result.content.slice(0, 300));
    return readerFailed("check", "answer wasn't usable");
  }
}
