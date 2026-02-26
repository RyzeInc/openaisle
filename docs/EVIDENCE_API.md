# Evidence Photo API

Observation evidence tracking system for OpenAisle price observations.

## Overview

The evidence API allows users to upload photos as evidence for price observations, which are stored in Convex storage and linked to priceObservations with metadata flags for quality tracking.

## Files

- **`convex/priceEvidence.ts`** - Convex mutations/queries for evidence handling
- **`app/api/prices/evidence/route.ts`** - Next.js API route handlers

## Endpoints

### POST /api/prices/evidence

Upload evidence photo for a price observation.

**Request:**
- Content-Type: `multipart/form-data`
- Fields:
  - `observationId` (string, required): Convex ID of the priceObservation
  - `file` (File, required): Image file (max 10MB)

**Example (JavaScript/TypeScript):**
```javascript
const formData = new FormData();
formData.append("observationId", "observationId123");
formData.append("file", fileInput.files[0]);

const response = await fetch("/api/prices/evidence", {
  method: "POST",
  body: formData,
});

const result = await response.json();
// {
//   success: true,
//   observationId: "observationId123",
//   photoUrl: "https://...",
//   storageId: "storageId456",
//   uploadedAt: 1708889000000
// }
```

**Response (200 OK):**
```json
{
  "success": true,
  "observationId": "observationId123",
  "photoUrl": "https://...",
  "storageId": "storageId456",
  "uploadedAt": 1708889000000
}
```

**Error Responses:**
- **400 Bad Request** - Missing/invalid observationId or file
  ```json
  { "error": "Missing or invalid observationId" }
  ```

- **404 Not Found** - Observation doesn't exist
  ```json
  { "error": "Price observation not found" }
  ```

- **413 Payload Too Large** - File exceeds 10MB
  ```json
  {
    "error": "File too large. Maximum size is 10MB",
    "maxSizeBytes": 10485760,
    "receivedBytes": 15000000
  }
  ```

- **500 Internal Server Error** - Storage or database failure
  ```json
  {
    "error": "Failed to store photo",
    "details": "..."
  }
  ```

### GET /api/prices/evidence?observationId=X

Retrieve evidence photo URL for a price observation.

**Request:**
```
GET /api/prices/evidence?observationId=observationId123
```

**Response (200 OK):**
```json
{
  "success": true,
  "photoUrl": "https://...",
  "storageId": "storageId456",
  "uploadedAt": 1708889000000,
  "observationId": "observationId123"
}
```

**Error Responses:**
- **400 Bad Request** - Missing observationId query param
  ```json
  { "error": "Missing observationId query parameter" }
  ```

- **404 Not Found** - Observation doesn't exist or has no evidence
  ```json
  { "error": "Observation not found or no evidence photo available" }
  ```

- **500 Internal Server Error** - Storage or database failure

## Database Changes

The implementation uses **existing** priceObservations fields:

- **`evidencePhotoUrl`** (optional string) - Public URL to the stored photo
- **`evidencePhotoStorageId`** (optional Id<"_storage">) - Convex storage reference
- **`dataQualityFlags`** (optional string[]) - Updated to include `"photo_verified"` when evidence is uploaded

**No schema changes required** — all fields already exist in the priceObservations table.

## How It Works

### Upload (POST)

1. Client sends multipart FormData with observationId and file
2. API route extracts observationId and validates the file:
   - Checks observationId is provided
   - Validates file exists and is a File object
   - Rejects if file > 10MB
3. Converts file to Uint8Array buffer
4. Calls Convex mutation `uploadEvidencePhoto`:
   - Verifies priceObservation exists
   - Stores file via `ctx.storage.store(file)`
   - Gets public URL via `ctx.storage.getUrl(storageId)`
   - Patches observation with:
     - `evidencePhotoUrl`: the public URL
     - `evidencePhotoStorageId`: the storage ID
     - `dataQualityFlags`: appends `"photo_verified"` (deduped)
5. Returns success response with URLs and metadata

### Retrieval (GET)

1. Client sends query parameter with observationId
2. API route validates observationId is provided
3. Calls Convex query `getEvidencePhoto`:
   - Fetches observation from database
   - Verifies `evidencePhotoStorageId` exists
   - Gets public URL via `ctx.storage.getUrl()`
   - Returns URL and metadata
4. Returns photo URL to client

## Error Handling

| Scenario | HTTP Status | Description |
|----------|------------|-------------|
| Missing observationId | 400 | Field not provided or invalid format |
| Missing file | 400 | File field not provided or not a File object |
| File > 10MB | 413 | Payload too large (Convex has limits) |
| Observation not found | 404 | ObservationId doesn't exist in database |
| No evidence for observation | 404 | Observation exists but has no photo attached |
| Storage failure | 500 | Convex storage error (upload or URL generation) |
| Database error | 500 | Convex database error |

## Data Quality Flags

When evidence is uploaded, the `photo_verified` flag is automatically appended to `dataQualityFlags`:

```javascript
// Before upload
priceObservation.dataQualityFlags = ["barcode_match"];

// After upload
priceObservation.dataQualityFlags = ["barcode_match", "photo_verified"];
```

This allows downstream analysis to:
- Identify observations with visual evidence
- Boost confidence scores for photo-verified prices
- Track data quality improvements over time

## Convex Mutations/Queries

### uploadEvidencePhoto (mutation)

```typescript
args: {
  observationId: v.id("priceObservations"),
  fileBlob: v.bytes(),
  fileName: v.optional(v.string()),
}

returns: {
  success: true,
  observationId,
  photoUrl,
  storageId,
  uploadedAt: now
}
```

### getEvidencePhoto (query)

```typescript
args: {
  observationId: v.id("priceObservations"),
}

returns: {
  success: true,
  photoUrl,
  storageId,
  uploadedAt,
  observationId
}
```

## Integration Examples

### React Component

```typescript
import React, { useState } from 'react';

export function EvidenceUploader({ observationId }: { observationId: string }) {
  const [uploading, setUploading] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("observationId", observationId);
      formData.append("file", file);

      const response = await fetch("/api/prices/evidence", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Upload failed");
      }

      const result = await response.json();
      setPhotoUrl(result.photoUrl);
    } catch (err) {
      setError(String(err));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <input
        type="file"
        accept="image/*"
        onChange={handleUpload}
        disabled={uploading}
      />
      {error && <p style={{ color: 'red' }}>{error}</p>}
      {photoUrl && <img src={photoUrl} alt="Evidence" style={{ maxWidth: '300px' }} />}
    </div>
  );
}
```

### Fetch Evidence

```typescript
async function getEvidencePhoto(observationId: string) {
  const response = await fetch(
    `/api/prices/evidence?observationId=${observationId}`
  );
  
  if (!response.ok) {
    throw new Error("Failed to fetch evidence");
  }

  return await response.json();
  // { success, photoUrl, storageId, uploadedAt, observationId }
}
```

## Testing

### Test Upload

```bash
curl -X POST http://localhost:3000/api/prices/evidence \
  -F "observationId=abc123" \
  -F "file=@/path/to/image.jpg"
```

### Test Retrieve

```bash
curl "http://localhost:3000/api/prices/evidence?observationId=abc123"
```

## Performance Notes

- **Upload:** File is streamed through Next.js and Convex, max 10MB
- **Storage:** Uses Convex managed storage (S3-backed)
- **URL Generation:** URLs are public and long-lived
- **Queries:** GET queries are lightweight (single row fetch)

## Security Considerations

- **No authentication** currently enforced at the API level — add `auth.getUserIdentity()` in mutation if needed
- **File validation** — only checks size; consider adding MIME type validation
- **Public URLs** — Convex storage URLs are public; don't store sensitive data
- **Rate limiting** — consider adding rate limits for bulk uploads

## Future Enhancements

1. Add MIME type validation (images only)
2. Add client-side image compression before upload
3. Add image metadata extraction (EXIF, dimensions)
4. Add OCR integration for receipt scanning
5. Add image quality scoring
6. Add batch upload endpoint
7. Add evidence deletion endpoint
