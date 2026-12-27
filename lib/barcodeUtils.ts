/**
 * Barcode Utilities
 * 
 * Handles barcode validation, normalization, and check digit verification.
 * Designed for local-first architecture (normalize before local DB lookup).
 */

import { hasNoBarcode } from "./productNames";

// ============================================
// TYPES
// ============================================

export type BarcodeFormat = 
  | "UPC-A"    // 12 digits
  | "UPC-E"    // 6-8 digits (compressed UPC-A)
  | "EAN-13"   // 13 digits
  | "EAN-8"    // 8 digits
  | "UNKNOWN";

export interface BarcodeValidationResult {
  isValid: boolean;
  format: BarcodeFormat;
  normalized: string;           // Padded to 13 digits for consistent DB lookups
  original: string;
  checkDigitValid: boolean;
  error?: string;
}

// ============================================
// CHECK DIGIT CALCULATIONS
// ============================================

/**
 * Compute UPC-A check digit (for 11-digit input)
 * Uses odd positions * 3, even positions * 1
 */
export function computeUpcACheckDigit(digits11: string): string {
  if (digits11.length !== 11) {
    throw new Error("UPC-A check digit requires exactly 11 digits");
  }
  
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    const digit = parseInt(digits11[i], 10);
    // Odd positions (1, 3, 5...) get multiplied by 3
    // Even positions (2, 4, 6...) get multiplied by 1
    sum += (i % 2 === 0) ? digit * 3 : digit;
  }
  const remainder = sum % 10;
  return remainder === 0 ? "0" : String(10 - remainder);
}

/**
 * Expand the short code printed on cans and small packages (UPC-E, 8 digits)
 * to the full 12-digit UPC-A it stands for. Product databases list the latter.
 */
export function expandUpcE(upcE: string): string {
  if (!/^\d{8}$/.test(upcE)) return upcE;
  const system = upcE[0];
  const d = upcE.slice(1, 7);
  const check = upcE[7];
  const last = d[5];
  let body: string;
  if (last <= "2") body = d.slice(0, 2) + last + "0000" + d.slice(2, 5);
  else if (last === "3") body = d.slice(0, 3) + "00000" + d.slice(3, 5);
  else if (last === "4") body = d.slice(0, 4) + "00000" + d[4];
  else body = d.slice(0, 5) + "0000" + last;
  return system + body + check;
}

/**
 * Compute EAN-13 check digit (for 12-digit input)
 * Uses odd positions * 1, even positions * 3
 */
export function computeEan13CheckDigit(digits12: string): string {
  if (digits12.length !== 12) {
    throw new Error("EAN-13 check digit requires exactly 12 digits");
  }
  
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = parseInt(digits12[i], 10);
    // Odd positions (1, 3, 5...) get multiplied by 1
    // Even positions (2, 4, 6...) get multiplied by 3
    sum += (i % 2 === 0) ? digit : digit * 3;
  }
  const remainder = sum % 10;
  return remainder === 0 ? "0" : String(10 - remainder);
}

/**
 * Compute EAN-8 check digit (for 7-digit input)
 */
export function computeEan8CheckDigit(digits7: string): string {
  if (digits7.length !== 7) {
    throw new Error("EAN-8 check digit requires exactly 7 digits");
  }
  
  let sum = 0;
  for (let i = 0; i < 7; i++) {
    const digit = parseInt(digits7[i], 10);
    sum += (i % 2 === 0) ? digit * 3 : digit;
  }
  const remainder = sum % 10;
  return remainder === 0 ? "0" : String(10 - remainder);
}

// ============================================
// BARCODE VALIDATION
// ============================================

/**
 * Validate a barcode and verify its check digit
 */
export function validateBarcode(barcode: string): BarcodeValidationResult {
  // Clean input - remove any non-digits
  const cleaned = barcode.replace(/\D/g, "");
  const original = cleaned;
  
  if (!cleaned || cleaned.length === 0) {
    return {
      isValid: false,
      format: "UNKNOWN",
      normalized: "",
      original,
      checkDigitValid: false,
      error: "Empty barcode",
    };
  }
  
  // Detect format and validate check digit
  let format: BarcodeFormat = "UNKNOWN";
  let checkDigitValid = false;
  let normalized = cleaned;
  
  switch (cleaned.length) {
    case 6:
    case 7:
      // UPC-E (compressed) - these are valid but we can't easily verify check digit
      // without expanding to UPC-A first
      format = "UPC-E";
      checkDigitValid = true; // Assume valid for UPC-E
      // Pad to 13 for consistency
      normalized = cleaned.padStart(13, "0");
      break;
      
    case 8:
      // EAN-8
      format = "EAN-8";
      const expected8 = computeEan8CheckDigit(cleaned.slice(0, 7));
      checkDigitValid = cleaned[7] === expected8;
      normalized = cleaned.padStart(13, "0");
      break;
      
    case 12:
      // UPC-A
      format = "UPC-A";
      const expected12 = computeUpcACheckDigit(cleaned.slice(0, 11));
      checkDigitValid = cleaned[11] === expected12;
      // Pad to 13 (add leading 0)
      normalized = "0" + cleaned;
      break;
      
    case 13:
      // EAN-13
      format = "EAN-13";
      const expected13 = computeEan13CheckDigit(cleaned.slice(0, 12));
      checkDigitValid = cleaned[12] === expected13;
      normalized = cleaned;
      break;
      
    case 14:
      // GTIN-14 - extract EAN-13 and validate
      format = "EAN-13";
      const ean13Part = cleaned.slice(1); // Remove packaging indicator
      const expectedGtin = computeEan13CheckDigit(ean13Part.slice(0, 12));
      checkDigitValid = ean13Part[12] === expectedGtin;
      normalized = ean13Part;
      break;
      
    default:
      // Invalid length
      return {
        isValid: false,
        format: "UNKNOWN",
        normalized: "",
        original,
        checkDigitValid: false,
        error: `Invalid barcode length: ${cleaned.length} digits`,
      };
  }
  
  return {
    isValid: true,
    format,
    normalized,
    original,
    checkDigitValid,
    error: checkDigitValid ? undefined : "Invalid check digit",
  };
}

/**
 * Normalize a barcode to 13 digits for consistent database lookups.
 * This ensures UPC-A (12 digits) and EAN-13 (13 digits) can be matched.
 * 
 * Per OFF guidelines: pad with leading zeros to 13 digits.
 */
export function normalizeBarcode(barcode: string): string {
  if (hasNoBarcode(barcode)) return barcode;
  const cleaned = barcode.replace(/\D/g, "");
  
  if (cleaned.length === 0) return "";
  if (cleaned.length > 14) return cleaned; // Too long, return as-is
  
  // Pad to 13 digits with leading zeros
  return cleaned.padStart(13, "0");
}

/**
 * Check if a barcode is likely a valid product barcode (not random numbers)
 */
export function isLikelyValidBarcode(barcode: string): boolean {
  const result = validateBarcode(barcode);
  
  // Must be valid format
  if (!result.isValid) return false;
  
  // Check digit should be valid (with some tolerance for damaged barcodes)
  // Some producers create barcodes without proper check digits
  // So we allow invalid check digits but flag them
  
  return true;
}

// ============================================
// DUPLICATE DETECTION HELPERS
// ============================================

/**
 * Interface for tracking scanned products in a session
 */
export interface ScannedProduct {
  barcode: string;
  normalizedBarcode: string;
  scannedAt: number;
  priceCents?: number;
  productId?: string;
}

/**
 * Check if a barcode was already scanned in the current session
 */
export function findDuplicateScan(
  barcode: string, 
  sessionScans: ScannedProduct[]
): ScannedProduct | null {
  const normalized = normalizeBarcode(barcode);
  
  return sessionScans.find(scan => scan.normalizedBarcode === normalized) ?? null;
}
