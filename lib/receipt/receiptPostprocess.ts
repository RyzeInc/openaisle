// lib/receipt/receiptPostprocess.ts

/**
 * Receipt OCR text postprocessor.
 * 
 * Cleans up raw PaddleOCR output before sending to the LLM parser.
 * Chain-agnostic — no store-specific abbreviation dictionaries.
 * The LLM handles abbreviation expansion (it's good at that).
 * 
 * This module handles only mechanical OCR noise that confuses the LLM:
 * - Garbled characters / encoding artifacts
 * - Duplicate whitespace and empty lines
 * - Common OCR substitutions (0↔O, 1↔l, etc.)
 * - Price format normalization
 */

/**
 * Clean raw OCR text for LLM consumption.
 * Returns the cleaned text.
 */
export function postprocessReceiptOCR(rawText: string): string {
  let text = rawText;

  // 1. Normalize line endings
  text = text.replace(/\r\n?/g, "\n");

  // 2. Collapse runs of whitespace within lines (but keep newlines)
  text = text
    .split("\n")
    .map(line => line.replace(/\s{2,}/g, " ").trim())
    .join("\n");

  // 3. Remove blank lines (more than 2 consecutive)
  text = text.replace(/\n{3,}/g, "\n\n");

  // 4. Fix common OCR price artifacts:
  //    - "$ 3.99" → "$3.99"
  //    - "S3.99" (S misread as $) → "$3.99"
  //    - "3,99" → "3.99" (comma→dot for US receipts)
  text = text.replace(/\$\s+(\d)/g, "$$$1");
  text = text.replace(/(?<!\w)S(\d+\.\d{2})(?!\w)/g, "$$$1");
  // Only fix comma→period when it looks like a price (digit,digit digit)
  text = text.replace(/(\d),(\d{2})(?!\d)/g, "$1.$2");

  // 5. Fix OCR l/1 confusion in prices: "$l.99" → "$1.99"
  text = text.replace(/\$l(\d*\.\d{2})/g, "$$1$1");

  // 6. Strip non-printable characters (except newline/tab)
  text = text.replace(/[^\x20-\x7E\n\t]/g, "");

  // 7. Remove lines that are purely decorative (dashes, equals, asterisks)
  text = text
    .split("\n")
    .filter(line => !/^[-=*_]{3,}$/.test(line.trim()))
    .join("\n");

  // 8. Trim leading/trailing whitespace
  text = text.trim();

  return text;
}
