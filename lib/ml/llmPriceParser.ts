// lib/ml/llmPriceParser.ts
//
// LLM-powered price understanding using Groq
// Takes OCR text and returns structured price data

import Groq from "groq-sdk";

export interface ParsedPriceData {
  totalPrice: string;
  unitPrice: string | null;
  unitBasis: string | null;
  confidence: number;
  promotion?: {
    type: "multi-buy" | "sale" | "coupon" | null;
    details: string | null;
  };
}

// Lazy-load Groq client (only on server)
let groqClient: Groq | null = null;

function getGroqClient(): Groq {
  if (!groqClient) {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error("GROQ_API_KEY environment variable is not set");
    }
    groqClient = new Groq({ apiKey });
  }
  return groqClient;
}

/**
 * Parse price from OCR text using Groq LLM
 */
export async function parsePriceWithLLM(
  ocrText: string,
  productContext?: {
    name?: string;
    brand?: string;
    size?: string;
  }
): Promise<ParsedPriceData> {
  const startTime = performance.now();

  // Build context string
  let contextStr = "";
  if (productContext) {
    if (productContext.name) contextStr += `Product: ${productContext.name}\n`;
    if (productContext.brand) contextStr += `Brand: ${productContext.brand}\n`;
    if (productContext.size) contextStr += `Size: ${productContext.size}\n`;
  }

  const prompt = `You are a price tag parser. Extract structured price information from OCR text of a retail price tag.

${contextStr ? `Product Context:\n${contextStr}\n` : ""}OCR Text from price tag:
"""
${ocrText}
"""

Extract and return ONLY valid JSON (no markdown, no explanation):
{
  "totalPrice": "X.XX",
  "unitPrice": "X.XX or null",
  "unitBasis": "oz, lb, ea, ct, fl oz, etc or null",
  "confidence": 0.0 to 1.0,
  "promotion": {
    "type": "multi-buy, sale, coupon, or null",
    "details": "e.g. '2 for $5' or 'Save $1' or null"
  }
}

Rules:
- totalPrice should be the main shelf price (no $ symbol)
- unitPrice is price per unit (e.g., per oz, per lb)
- If you see "2 FOR $X", the totalPrice is X/2
- Confidence should reflect how certain you are
- Return ONLY the JSON object`;

  try {
    const groq = getGroqClient();
    
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile", // More capable for JSON parsing
      messages: [
        {
          role: "system",
          content: "You are a price parser. You ONLY output valid JSON, nothing else. No explanation, no markdown, just the JSON object.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.1, // Low temp for consistent parsing
      max_tokens: 256,
    });

    const responseText = completion.choices[0]?.message?.content || "{}";
    const latencyMs = performance.now() - startTime;
    
    console.log(`[LLMPriceParser] Groq response in ${latencyMs.toFixed(0)}ms`);

    try {
      const parsed = JSON.parse(responseText) as ParsedPriceData;
      
      // Validate and clean
      return {
        totalPrice: String(parsed.totalPrice || "").replace(/[^0-9.]/g, ""),
        unitPrice: parsed.unitPrice ? String(parsed.unitPrice).replace(/[^0-9.]/g, "") : null,
        unitBasis: parsed.unitBasis || null,
        confidence: Math.min(1, Math.max(0, Number(parsed.confidence) || 0.5)),
        promotion: parsed.promotion || undefined,
      };
    } catch (parseErr) {
      console.error("[LLMPriceParser] Failed to parse JSON response:", responseText);
      return fallbackRegexParse(ocrText);
    }
  } catch (err) {
    console.error("[LLMPriceParser] Groq API error:", err);
    return fallbackRegexParse(ocrText);
  }
}

/**
 * Fallback regex parser when LLM fails
 */
function fallbackRegexParse(text: string): ParsedPriceData {
  const patterns = {
    totalPrice: /\$?\s*(\d+[\.,]\d{2})/,
    unitPrice: /\$?\s*(\d+[\.,]\d{2,4})\s*(?:per|\/)\s*(\w+)/i,
    multiBuy: /(\d)\s*(?:for|\/)\s*\$?\s*(\d+(?:\.\d{2})?)/i,
  };

  let totalPrice = "";
  let unitPrice: string | null = null;
  let unitBasis: string | null = null;

  // Check for multi-buy first
  const multiBuyMatch = text.match(patterns.multiBuy);
  if (multiBuyMatch) {
    const qty = parseInt(multiBuyMatch[1]);
    const total = parseFloat(multiBuyMatch[2]);
    totalPrice = (total / qty).toFixed(2);
  } else {
    const priceMatch = text.match(patterns.totalPrice);
    if (priceMatch) {
      totalPrice = priceMatch[1].replace(",", ".");
    }
  }

  const unitMatch = text.match(patterns.unitPrice);
  if (unitMatch) {
    unitPrice = unitMatch[1].replace(",", ".");
    const basis = unitMatch[2].toLowerCase();
    if (basis.includes("oz")) unitBasis = "oz";
    else if (basis.includes("lb")) unitBasis = "lb";
    else if (basis.includes("ea")) unitBasis = "ea";
    else if (basis.includes("ct")) unitBasis = "ct";
    else unitBasis = basis;
  }

  return {
    totalPrice,
    unitPrice,
    unitBasis,
    confidence: totalPrice ? 0.6 : 0.2,
  };
}

/**
 * Check if Groq is available
 */
export function isGroqAvailable(): boolean {
  return !!process.env.GROQ_API_KEY;
}
