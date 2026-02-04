// app/api/ml/ocr-image/route.ts
//
// API endpoint for server-side OCR using Groq Vision
// Used as fallback for Safari/iOS where WebGL ONNX is unreliable

import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";

const groq = process.env.GROQ_API_KEY 
  ? new Groq({ apiKey: process.env.GROQ_API_KEY })
  : null;

export async function POST(request: NextRequest) {
  try {
    if (!groq) {
      return NextResponse.json(
        { error: "Groq API not configured" },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { imageBase64 } = body;

    if (!imageBase64 || typeof imageBase64 !== "string") {
      return NextResponse.json(
        { error: "imageBase64 is required" },
        { status: 400 }
      );
    }

    const startTime = Date.now();

    // Use Groq's vision model to extract price from image
    const completion = await groq.chat.completions.create({
      model: "meta-llama/llama-4-maverick-17b-128e-instruct",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Look at this price tag image and extract the price information. Return ONLY a JSON object with these fields:
- "price": the main price as a string like "3.99" (no $ sign)
- "unitPrice": unit price if shown (like "0.25" for "$0.25/oz"), or null
- "unitBasis": unit basis if shown (like "oz", "lb", "each"), or null  
- "confidence": your confidence 0-1

Example response: {"price": "3.99", "unitPrice": "0.25", "unitBasis": "oz", "confidence": 0.95}

If you cannot read a price, return: {"price": null, "confidence": 0}`
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${imageBase64}`
              }
            }
          ]
        }
      ],
      temperature: 0.1,
      max_tokens: 200,
    });

    const latencyMs = Date.now() - startTime;
    const responseText = completion.choices[0]?.message?.content || "";

    // Parse JSON from response
    let result;
    try {
      // Extract JSON from response (might have extra text)
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        result = JSON.parse(jsonMatch[0]);
      } else {
        result = { price: null, confidence: 0 };
      }
    } catch {
      console.error("[OCR API] Failed to parse response:", responseText);
      result = { price: null, confidence: 0 };
    }

    return NextResponse.json({
      success: true,
      text: result.price ? `$${result.price}` : "",
      price: result.price,
      unitPrice: result.unitPrice || null,
      unitBasis: result.unitBasis || null,
      confidence: result.confidence || 0,
      latencyMs,
    });
  } catch (err) {
    console.error("[OCR API] Error:", err);
    return NextResponse.json(
      { error: "OCR failed", details: String(err) },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    available: !!groq,
    model: "meta-llama/llama-4-maverick-17b-128e-instruct",
    provider: "groq",
  });
}
