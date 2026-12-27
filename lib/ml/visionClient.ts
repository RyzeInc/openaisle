// lib/ml/visionClient.ts
//
// Server-side vision provider selection — ONE place that decides which model
// reads an image, so shelf tags and receipts can never drift apart.
//
// Selection is by which API key is present, in preference order:
//   1. ANTHROPIC_API_KEY → Claude Haiku 5.5
//   2. GROQ_API_KEY      → qwen/qwen3.6-27b
//
// Why Claude is preferred when available:
//   · Haiku 5.5 can think before answering, so it runs at low effort with a
//     roomy max_tokens. Reasoning eating the budget before any JSON came out
//     is what lost ~48% of real shelf tags on Groq.
//   · No practical rate ceiling at our volume; Groq's free tier rejects a
//     request whose max_tokens *reservation* alone exceeds 8000 TPM.
//   · Strong structured-JSON adherence, which is the whole contract here.
//
// Dropping ANTHROPIC_API_KEY into .env.local is the only action needed to
// switch — no code change, no flags.

import Anthropic from "@anthropic-ai/sdk";

export type VisionProviderName = "anthropic" | "groq" | "none";

/** Claude's cheapest vision-capable tier — ideal for high-volume OCR. */
const ANTHROPIC_MODEL = process.env.ANTHROPIC_VISION_MODEL || "claude-haiku-5-5";
/** Haiku 4.5 rejects the effort setting. */
const SUPPORTS_EFFORT = !ANTHROPIC_MODEL.startsWith("claude-haiku-4");
/** Only vision-capable model on the Groq account (llama-4 was retired). */
const GROQ_MODEL = "qwen/qwen3.6-27b";
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

export interface VisionRequest {
  systemPrompt: string;
  userText: string;
  imageBase64: string;
  mimeType?: string;
  maxTokens?: number;
  /** How hard to think. Claude only; reading is easy, judging is less so. */
  effort?: "low" | "medium";
}

export interface VisionResponse {
  ok: boolean;
  /** Raw model text (JSON expected, reasoning traces already stripped). */
  content: string;
  provider: VisionProviderName;
  model: string;
  latencyMs: number;
  promptTokens: number;
  completionTokens: number;
  status?: number;
  error?: string;
}

/** Which provider will be used for the next call. */
export function activeVisionProvider(): VisionProviderName {
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.GROQ_API_KEY) return "groq";
  return "none";
}

export function activeVisionModel(): string | null {
  switch (activeVisionProvider()) {
    case "anthropic":
      return ANTHROPIC_MODEL;
    case "groq":
      return GROQ_MODEL;
    default:
      return null;
  }
}

/** Anthropic accepts a fixed set of image media types. */
function toAnthropicMedia(mime: string): "image/jpeg" | "image/png" | "image/gif" | "image/webp" {
  switch (mime) {
    case "image/png":
      return "image/png";
    case "image/gif":
      return "image/gif";
    case "image/webp":
      return "image/webp";
    default:
      return "image/jpeg";
  }
}

let anthropicClient: Anthropic | null = null;
function getAnthropic(): Anthropic {
  if (!anthropicClient) {
    anthropicClient = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return anthropicClient;
}

async function callAnthropic(req: VisionRequest): Promise<VisionResponse> {
  const started = Date.now();
  const maxTokens = req.maxTokens ?? 4096;

  try {
    const message = await getAnthropic().messages.create({
      model: ANTHROPIC_MODEL,
      max_tokens: maxTokens,
      ...(SUPPORTS_EFFORT ? { output_config: { effort: req.effort ?? ("low" as const) } } : {}),
      system: req.systemPrompt,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: toAnthropicMedia(req.mimeType ?? "image/jpeg"),
                data: req.imageBase64,
              },
            },
            { type: "text", text: req.userText },
          ],
        },
      ],
    });

    const content = message.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");

    // Cut-off or declined replies hold no usable JSON. Say which it was rather
    // than letting them surface as a parse error.
    const stopped: string | null = message.stop_reason;
    if (stopped === "max_tokens" || stopped === "refusal") {
      return {
        ok: false,
        content: "",
        provider: "anthropic",
        model: ANTHROPIC_MODEL,
        latencyMs: Date.now() - started,
        promptTokens: message.usage.input_tokens,
        completionTokens: message.usage.output_tokens,
        status: 502,
        error:
          stopped === "refusal"
            ? "The reader declined this image."
            : "The reader ran out of room before finishing.",
      };
    }

    return {
      ok: true,
      content,
      provider: "anthropic",
      model: ANTHROPIC_MODEL,
      latencyMs: Date.now() - started,
      promptTokens: message.usage.input_tokens,
      completionTokens: message.usage.output_tokens,
    };
  } catch (err) {
    const status =
      err && typeof err === "object" && "status" in err
        ? Number((err as { status?: number }).status)
        : undefined;
    return {
      ok: false,
      content: "",
      provider: "anthropic",
      model: ANTHROPIC_MODEL,
      latencyMs: Date.now() - started,
      promptTokens: 0,
      completionTokens: 0,
      status,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function callGroq(req: VisionRequest): Promise<VisionResponse> {
  const started = Date.now();
  const maxTokens = req.maxTokens ?? 4096;
  const mime = req.mimeType ?? "image/jpeg";

  try {
    const res = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        temperature: 0,
        max_tokens: maxTokens,
        // qwen3.6 is a reasoning model — hide the trace so we get JSON back.
        reasoning_format: "hidden",
        messages: [
          { role: "system", content: req.systemPrompt },
          {
            role: "user",
            content: [
              { type: "text", text: req.userText },
              { type: "image_url", image_url: { url: `data:${mime};base64,${req.imageBase64}` } },
            ],
          },
        ],
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      return {
        ok: false,
        content: "",
        provider: "groq",
        model: GROQ_MODEL,
        latencyMs: Date.now() - started,
        promptTokens: 0,
        completionTokens: 0,
        status: res.status,
        error: JSON.stringify(data?.error ?? data).slice(0, 400),
      };
    }

    // Strip any inline reasoning the model still emits.
    const content = (data?.choices?.[0]?.message?.content ?? "")
      .replace(/<think>[\s\S]*?<\/think>/g, "")
      .trim();

    return {
      ok: true,
      content,
      provider: "groq",
      model: GROQ_MODEL,
      latencyMs: Date.now() - started,
      promptTokens: data?.usage?.prompt_tokens ?? 0,
      completionTokens: data?.usage?.completion_tokens ?? 0,
    };
  } catch (err) {
    return {
      ok: false,
      content: "",
      provider: "groq",
      model: GROQ_MODEL,
      latencyMs: Date.now() - started,
      promptTokens: 0,
      completionTokens: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Read an image with whichever vision provider is configured.
 * Callers stay provider-agnostic; swapping is an env-var change.
 *
 * With both keys set, the other one steps in when Claude can't answer: it's
 * down, over its limit, or this month's spending is used up.
 */
export async function readImageWithVision(req: VisionRequest): Promise<VisionResponse> {
  switch (activeVisionProvider()) {
    case "anthropic": {
      const answer = await callAnthropic(req);
      const canStepIn = !answer.ok && answer.status !== 502 && !!process.env.GROQ_API_KEY;
      return canStepIn ? callGroq({ ...req, maxTokens: Math.min(req.maxTokens ?? 4096, 4096) }) : answer;
    }
    case "groq":
      return callGroq(req);
    default:
      return {
        ok: false,
        content: "",
        provider: "none",
        model: "",
        latencyMs: 0,
        promptTokens: 0,
        completionTokens: 0,
        status: 503,
        error:
          "No vision provider configured. Set ANTHROPIC_API_KEY (preferred) or GROQ_API_KEY in .env.local.",
      };
  }
}
