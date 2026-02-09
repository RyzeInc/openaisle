import { NextRequest, NextResponse } from "next/server";

/**
 * Receipt Processing API
 * 
 * This endpoint processes receipt images using Claude Vision to extract:
 * - Product names/descriptions
 * - Quantities and prices
 * - Store information
 * - Totals and tax
 * 
 * Uses structured output to get consistent, parseable results.
 * Image is stored for training receipt parsing models.
 * 
 * Request body:
 * {
 *   image: string (base64-encoded JPEG image data),
 *   storeId: string (the ID of the store),
 *   source: 'camera' | 'upload' (source of the image)
 * }
 * 
 * Response:
 * {
 *   success: boolean,
 *   products?: Array<{
 *     name: string,
 *     price: number (in cents),
 *     quantity: number,
 *     category?: string
 *   }>,
 *   totals?: {
 *     subtotal: number,
 *     tax?: number,
 *     discount?: number,
 *     total: number
 *   },
 *   storeInfo?: {
 *     name?: string,
 *     date?: string,
 *     time?: string
 *   },
 *   error?: string,
 *   rawText?: string (OCR extracted text for debugging)
 * }
 */

const CLAUDE_MODEL = "claude-3-5-sonnet-20241022";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { image, storeId, source } = body;

    if (!image || !storeId) {
      return NextResponse.json(
        { success: false, error: "Missing required fields: image and storeId" },
        { status: 400 }
      );
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: "Anthropic API key not configured" },
        { status: 500 }
      );
    }

    // Remove data URL prefix if present
    const base64Image = image.includes(",") ? image.split(",")[1] : image;

    // Call Claude to extract receipt data using vision
    const claudeResponse = await fetch("https://api.anthropic.com/v1/messages/create", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: 2048,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: {
                  type: "base64",
                  media_type: "image/jpeg",
                  data: base64Image,
                },
              },
              {
                type: "text",
                text: `Analyze this receipt image and extract all product information. Return a JSON object with this structure:
{
  "storeInfo": {
    "name": "store name if visible",
    "address": "address if visible",
    "date": "receipt date if visible",
    "time": "receipt time if visible",
    "receiptNumber": "receipt/transaction number if visible"
  },
  "lineItems": [
    {
      "description": "product description",
      "quantity": number (quantity purchased),
      "unitPrice": number (price per unit in cents, e.g. 299 for $2.99),
      "totalPrice": number (total for this line in cents),
      "category": "category if determinable (e.g. 'produce', 'dairy', 'meat')",
      "barcode": "barcode if visible"
    }
  ],
  "totals": {
    "subtotal": number (in cents),
    "tax": number (tax in cents, 0 if not shown),
    "discount": number (discount in cents, 0 if none),
    "total": number (total amount in cents)
  },
  "confidence": 0.95
}

For prices, convert to cents (e.g., \$2.99 = 299 cents).
If you cannot determine a value, use null or 0.
Ensure all price values are integers (in cents).`,
              },
            ],
          },
        ],
      }),
    });

    if (!claudeResponse.ok) {
      const error = await claudeResponse.text();
      console.error("Claude API error:", error);
      return NextResponse.json(
        { success: false, error: "Failed to process receipt with vision model" },
        { status: 500 }
      );
    }

    const claudeData = await claudeResponse.json();

    // Extract the response text
    const responseText =
      claudeData.content?.[0]?.type === "text" ? claudeData.content[0].text : "";

    // Parse JSON from response
    let extractedData;
    try {
      // Find JSON in the response (Claude might add explanatory text)
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("No JSON found in response");
      }
      extractedData = JSON.parse(jsonMatch[0]);
    } catch (parseError) {
      console.error("Failed to parse Claude response:", responseText);
      return NextResponse.json(
        { success: false, error: "Failed to parse receipt data", rawText: responseText },
        { status: 500 }
      );
    }

    // Return structured extracted data
    return NextResponse.json({
      success: true,
      products: extractedData.lineItems || [],
      totals: extractedData.totals,
      storeInfo: extractedData.storeInfo,
      confidence: extractedData.confidence || 0.9,
      extractedData: extractedData, // Full data for training
    });
  } catch (error) {
    console.error("Receipt processing error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error processing receipt",
      },
      { status: 500 }
    );
  }
}

