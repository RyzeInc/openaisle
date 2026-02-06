/**
 * lib/googleDrive.ts
 * 
 * Google Drive upload helper using OAuth2 refresh token.
 * Uploads captured price-tag and receipt images to a shared Google Drive folder.
 * 
 * Setup:
 *   1. Run `node scripts/google-auth.mjs` once to get a refresh token
 *   2. Set env vars in .env.local:
 *      GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN
 *      GOOGLE_DRIVE_PRICETAG_FOLDER_ID, GOOGLE_DRIVE_RECEIPT_FOLDER_ID
 */

import { google } from "googleapis";
import { Readable } from "stream";

// ── Config ────────────────────────────────────────────────────────────────

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const REFRESH_TOKEN = process.env.GOOGLE_REFRESH_TOKEN;

const FOLDER_IDS = {
  "price-tag": process.env.GOOGLE_DRIVE_PRICETAG_FOLDER_ID,
  "receipt": process.env.GOOGLE_DRIVE_RECEIPT_FOLDER_ID,
} as const;

export type ImageCategory = keyof typeof FOLDER_IDS;

// ── Auth ──────────────────────────────────────────────────────────────────

let driveClient: ReturnType<typeof google.drive> | null = null;

function getDriveClient() {
  if (driveClient) return driveClient;

  if (!CLIENT_ID || !CLIENT_SECRET || !REFRESH_TOKEN) {
    console.warn(
      "[GoogleDrive] Missing credentials. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REFRESH_TOKEN in .env.local"
    );
    return null;
  }

  const oauth2Client = new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET);
  oauth2Client.setCredentials({ refresh_token: REFRESH_TOKEN });

  driveClient = google.drive({ version: "v3", auth: oauth2Client });
  return driveClient;
}

// ── Public helpers ────────────────────────────────────────────────────────

export function isDriveConfigured(): boolean {
  return !!(CLIENT_ID && CLIENT_SECRET && REFRESH_TOKEN);
}

export interface DriveUploadResult {
  fileId: string;
  webViewLink: string;      // Link to view in browser
  webContentLink: string;   // Direct download link (works in <img>)
  thumbnailLink?: string;
}

/**
 * Upload a base64-encoded image to Google Drive.
 *
 * @param base64Image  - raw base64 string (no data: prefix)
 * @param category     - "price-tag" or "receipt"
 * @param metadata     - optional info baked into the filename
 * @returns            - Drive file metadata, or null on failure
 */
export async function uploadImageToDrive(
  base64Image: string,
  category: ImageCategory,
  metadata?: {
    barcode?: string;
    storeId?: string;
    price?: number;
    timestamp?: number;
  }
): Promise<DriveUploadResult | null> {
  const drive = getDriveClient();
  if (!drive) return null;

  const folderId = FOLDER_IDS[category];
  if (!folderId) {
    console.warn(`[GoogleDrive] No folder ID configured for category "${category}"`);
    return null;
  }

  // Build a descriptive filename
  const ts = metadata?.timestamp ?? Date.now();
  const date = new Date(ts).toISOString().replace(/[:.]/g, "-");
  const parts = [category, date];
  if (metadata?.barcode) parts.push(`upc-${metadata.barcode}`);
  if (metadata?.storeId) parts.push(`store-${metadata.storeId}`);
  if (metadata?.price != null) parts.push(`price-${metadata.price}`);
  const filename = `${parts.join("_")}.jpg`;

  // Convert base64 → Buffer → Readable stream
  const buffer = Buffer.from(base64Image, "base64");
  const stream = Readable.from(buffer);

  try {
    const res = await drive.files.create({
      requestBody: {
        name: filename,
        parents: [folderId],
        mimeType: "image/jpeg",
      },
      media: {
        mimeType: "image/jpeg",
        body: stream,
      },
      fields: "id, webViewLink, webContentLink, thumbnailLink",
    });

    const file = res.data;
    if (!file.id) {
      console.error("[GoogleDrive] Upload succeeded but no file ID returned");
      return null;
    }

    // Make the file viewable by anyone with the link (unlisted, not public search)
    await drive.permissions.create({
      fileId: file.id,
      requestBody: {
        role: "reader",
        type: "anyone",
      },
    });

    console.log(`[GoogleDrive] ✅ Uploaded ${filename} → ${file.id}`);

    return {
      fileId: file.id,
      webViewLink: file.webViewLink ?? `https://drive.google.com/file/d/${file.id}/view`,
      webContentLink: file.webContentLink ?? `https://drive.google.com/uc?export=view&id=${file.id}`,
      thumbnailLink: file.thumbnailLink ?? undefined,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[GoogleDrive] ❌ Upload failed: ${message}`);
    return null;
  }
}
