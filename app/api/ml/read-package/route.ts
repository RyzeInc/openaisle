import { canonicalBrand } from "@/lib/brands";
import { NextRequest, NextResponse } from "next/server";
import { extractJson, splitDataUrl } from "@/lib/ml/modelJson";
import { readerFailed } from "@/lib/ml/readerFailed";
import { readImageWithVision } from "@/lib/ml/visionClient";
import { refuseIfOverused } from "@/lib/readerLimits";
import { PACKAGE_SYSTEM_PROMPT } from "@/lib/scanner/packagePrompt";

export const maxDuration = 30; // seconds

/** A photo is resized to well under this before it's sent. */
const MAX_IMAGE_CHARS = 4_000_000;

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim().slice(0, 160) : undefined);

/** The name, brand and size printed on a package, from the photo a shopper adds. */
export async function POST(request: NextRequest) {
  const refusal = await refuseIfOverused(request, "package");
  if (refusal) return refusal;
  const { image } = await request.json().catch(() => ({}));
  if (typeof image !== "string" || !image || image.length > MAX_IMAGE_CHARS) {
    return NextResponse.json({ error: "image is required" }, { status: 400 });
  }
  const { data, mimeType } = splitDataUrl(image);
  const result = await readImageWithVision({
    systemPrompt: PACKAGE_SYSTEM_PROMPT,
    userText: "Read this package.",
    imageBase64: data,
    mimeType,
    maxTokens: 2048,
  });
  const read = result.ok ? extractJson(result.content) : null;
  if (!read) {
    console.error("[Read package] failed:", result.status, (result.error ?? result.content).slice(0, 300));
    return readerFailed("package", `${result.status ?? ""} ${result.error ?? "answer wasn't usable"}`);
  }
  const confidence = Number(read.confidence) || 0;
  const name = confidence >= 0.5 ? text(read.name) : undefined;
  return NextResponse.json({ name, brand: name && (canonicalBrand(text(read.brand)) ?? null), sizeText: name && text(read.sizeText), confidence });
}
