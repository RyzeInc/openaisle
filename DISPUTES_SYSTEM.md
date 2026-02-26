# Price Dispute System Documentation

## Overview

The price dispute system enables users to report price discrepancies for the same product at the same store. When a user observes a price that differs from a previously recorded price, they can file a dispute, which creates a structured record linking the two observations.

## Implementation Files

### 1. API Route: `app/api/disputes/route.ts`

**Purpose:** HTTP endpoints for dispute management

#### POST `/api/disputes`

Creates a new price dispute.

**Request Body:**
```json
{
  "observationId": "string (Convex ID)",
  "challengerPrice": "number (price in cents)",
  "challengerReason": "string (optional, reason for dispute)"
}
```

**Response (Success):**
```json
{
  "success": true,
  "disputeId": "string",
  "status": "open",
  "message": "Price dispute created",
  "discrepancyCents": number,
  "discrepancyPercent": "string (e.g., '15.50%')"
}
```

**Response (Error):**
```json
{
  "success": false,
  "error": "string (error message)",
  "details": "string (only in development mode)"
}
```

**Status Codes:**
- `200`: Dispute created successfully
- `400`: Missing or invalid required fields
- `404`: Observation not found
- `500`: Server error

#### GET `/api/disputes?productId=X&storeId=Y`

Retrieves all open and confirmed disputes for a given product/store combination.

**Query Parameters:**
- `productId` (required): Convex ID of the product
- `storeId` (required): Convex ID of the store

**Response (Success):**
```json
{
  "success": true,
  "count": number,
  "disputes": [
    {
      "disputeId": "string",
      "challengedPrice": "string (e.g., '3.99')",
      "challengerPrice": "string (e.g., '4.49')",
      "discrepancyCents": number,
      "discrepancy": "string (percentage, e.g., '12.53%')",
      "status": "open" | "confirmed",
      "createdAt": number (epoch ms),
      "reason": "string",
      "challengedObservedAt": number (epoch ms),
      "challengerObservedAt": number (epoch ms)
    }
  ]
}
```

**Response (Error):**
```json
{
  "success": false,
  "error": "string",
  "details": "string (only in development)"
}
```

---

### 2. Convex Module: `convex/disputes.ts`

**Purpose:** Convex actions and queries for dispute management

#### ACTION: `createDispute(args)`

Server-side action to create a new dispute.

**Arguments:**
- `observationId`: Id<"priceObservations">
- `challengerPrice`: number (price in cents)
- `challengerReason`: optional string

**Logic:**
1. Fetches the challenged observation from Convex
2. Validates that the observation exists
3. Extracts the challenged price (in cents)
4. Calculates discrepancy metrics:
   - `discrepancyCents`: Absolute difference between prices
   - `discrepancyPercent`: Percentage difference
5. Creates `observationDisputes` record with:
   - `challengedObservationId`: The observation being challenged
   - `challengerObservationId`: Will be linked when challenger submits their own observation
   - `challengedPriceCents`: Price from the challenged observation
   - `challengerPriceCents`: New price from the challenger
   - `discrepancyCents`: Absolute difference
   - `discrepancyPercent`: Percentage difference
   - `status`: "open"
   - `createdAt`: Current timestamp
6. Returns dispute metadata

**Returns:**
```typescript
{
  success: boolean,
  disputeId: Id<"observationDisputes">,
  status: "open" | "confirmed" | "rejected" | "ambiguous" | "expired",
  message: string,
  discrepancyCents: number,
  discrepancyPercent: string
}
```

#### QUERY: `getDisputesByProductAndStore(args)`

Retrieves all active disputes for a specific product/store combination.

**Arguments:**
- `productId`: Id<"products">
- `storeId`: Id<"stores">

**Logic:**
1. Queries all priceObservations for the product/store combination
2. For each observation, queries disputes where it was the challenged observation
3. Filters to only "open" or "confirmed" disputes
4. Joins with observation data to provide full context
5. Returns disputes sorted by creation date (newest first)

**Returns:**
```typescript
Array<{
  disputeId: Id<"observationDisputes">,
  challengedPrice: string,
  challengerPrice: string,
  discrepancyCents: number,
  discrepancy: string (percentage),
  status: "open" | "confirmed",
  createdAt: number,
  reason: string,
  challengedObservedAt?: number,
  challengerObservedAt?: number
}>
```

#### QUERY: `getDisputesByOwner(args)`

Retrieves all disputes filed by a specific user.

**Arguments:**
- `ownerKey`: string (userId or deviceId)

**Returns:**
```typescript
Array<{
  disputeId: Id<"observationDisputes">,
  challengedPrice: string,
  challengerPrice: string,
  discrepancy: string (percentage),
  status: "open" | "confirmed",
  createdAt: number
}>
```

#### QUERY: `getDisputeById(args)`

Retrieves a single dispute with full details.

**Arguments:**
- `disputeId`: Id<"observationDisputes">

**Returns:**
```typescript
{
  disputeId: Id<"observationDisputes">,
  challengedPrice: string,
  challengerPrice: string,
  discrepancyCents: number,
  discrepancy: string (percentage),
  status: string,
  createdAt: number,
  resolvedAt?: number,
  resolutionMethod?: string,
  challengedObservedAt?: number,
  challengerObservedAt?: number,
  challengedStore?: Id<"stores">,
  challengerStore?: Id<"stores">
} | null
```

---

### 3. Schema: `convex/schema.ts`

**Table:** `observationDisputes`

**Purpose:** Stores price dispute records linking challenged and challenger observations.

**Fields:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `challengedObservationId` | Id<"priceObservations"> | ✓ | The observation being challenged |
| `challengerObservationId` | Id<"priceObservations"> | ✓ | The new observation challenging it |
| `challengerOwnerKey` | string | ✓ | User/device ID of challenger |
| `challengedOwnerKey` | string | ✓ | User/device ID of original observer |
| `challengedPriceCents` | number | ✓ | Original observed price (cents) |
| `challengerPriceCents` | number | ✓ | Challenger's reported price (cents) |
| `discrepancyCents` | number | ✓ | Absolute difference in cents |
| `discrepancyPercent` | number | ✓ | Percentage difference (0-1) |
| `status` | enum | ✓ | "open" \| "confirmed" \| "rejected" \| "ambiguous" \| "expired" |
| `resolvedAt` | number | ✗ | Timestamp when dispute was resolved |
| `resolutionMethod` | enum | ✗ | "auto_corroboration" \| "auto_consensus" \| "auto_expiry" \| "admin" |
| `resolutionNote` | string | ✗ | Admin notes on resolution |
| `createdAt` | number | ✓ | Timestamp when dispute was created |

**Indexes:**
- `by_challenged`: Query disputes by challenged observation ID
- `by_challenger`: Query disputes by challenger observation ID
- `by_status`: Query by dispute status (for resolution workflows)
- `by_challenged_owner`: Query disputes for a specific challenged owner
- `by_challenger_owner`: Query disputes filed by a specific challenger

---

## Usage Examples

### Creating a Dispute

```typescript
// Client-side: Report a price mismatch
const response = await fetch("/api/disputes", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    observationId: "abc123...",  // ID of the original observation
    challengerPrice: 499,         // My observed price (cents)
    challengerReason: "Price on shelf is $4.99, not $3.99"
  })
});

const result = await response.json();
if (result.success) {
  console.log("Dispute created:", result.disputeId);
  console.log("Discrepancy:", result.discrepancyPercent);
}
```

### Querying Disputes

```typescript
// Client-side: Get all disputes for a product at a store
const response = await fetch(
  `/api/disputes?productId=xyz789&storeId=def456`
);

const result = await response.json();
if (result.success) {
  console.log(`Found ${result.count} disputes:`);
  result.disputes.forEach(dispute => {
    console.log(`
      Original: $${dispute.challengedPrice}
      Reported: $${dispute.challengerPrice}
      Difference: ${dispute.discrepancy}
    `);
  });
}
```

---

## Data Flow

### Dispute Creation Flow

```
User Reports Price Mismatch
         ↓
POST /api/disputes
         ↓
Route Handler Validates Input
         ↓
Calls convex.action(api.disputes.createDispute)
         ↓
Action Fetches Challenged Observation
         ↓
Calculates Discrepancies
         ↓
Inserts observationDisputes Record
         ↓
Returns Dispute Details
```

### Dispute Query Flow

```
Client Requests Disputes
         ↓
GET /api/disputes?productId=X&storeId=Y
         ↓
Route Handler Validates Query Params
         ↓
Calls convex.query(api.disputes.getDisputesByProductAndStore)
         ↓
Query Fetches Observations for Product/Store
         ↓
Queries Disputes for Each Observation
         ↓
Filters by Status (open/confirmed only)
         ↓
Joins with Observation Data
         ↓
Returns Dispute Array (sorted by date)
```

---

## Error Handling

### API Route Errors

| Scenario | Status | Response |
|----------|--------|----------|
| Missing required fields | 400 | `{ success: false, error: "..." }` |
| Observation not found | 404 | `{ success: false, error: "Observation not found" }` |
| Server error | 500 | `{ success: false, error: "Failed to create dispute" }` |

### Convex Action Errors

- **Observation Not Found:** Throws error if `observationId` doesn't exist
- **Type Validation:** Convex validates all argument types automatically

---

## Future Enhancements

1. **Automatic Resolution**: Implement logic to resolve disputes based on:
   - Multiple corroborating observations
   - Consensus pricing
   - Time-based expiry

2. **Observer Reputation**: Factor dispute outcomes into observer reputation scores

3. **Alerts**: Notify observers when disputes are filed against their observations

4. **Analytics**: Track dispute patterns to identify:
   - Stores with pricing inconsistencies
   - Products with frequent disputes
   - Time-based pricing variations

5. **Admin Dashboard**: Interface for manual dispute resolution

---

## Testing

### Test Cases to Implement

1. **Create Dispute - Happy Path**
   - Valid observationId
   - Valid challengerPrice
   - Verify dispute record created
   - Verify discrepancies calculated correctly

2. **Create Dispute - Error Cases**
   - Missing observationId
   - Missing challengerPrice
   - Invalid challengerPrice (negative)
   - Non-existent observationId

3. **Get Disputes - Happy Path**
   - Valid productId and storeId
   - Return open disputes only
   - Verify sorting (newest first)
   - Verify data completeness

4. **Get Disputes - Edge Cases**
   - Product with no observations
   - Product with observations but no disputes
   - Multiple disputes for same observation

---

## Integration Checklist

- [x] Create API route handler (`app/api/disputes/route.ts`)
- [x] Create Convex actions and queries (`convex/disputes.ts`)
- [x] Export disputes module in `convex/index.ts`
- [ ] Generate Convex types: `npm run convex codegen`
- [ ] Test API endpoints with real observationIds
- [ ] Implement dispute resolution logic
- [ ] Add dispute UI to mobile/web app
- [ ] Update app navigation to include disputes
- [ ] Add analytics tracking for disputes
- [ ] Create admin dashboard for dispute management

---

## Schema Compliance

This implementation uses the `observationDisputes` table fields exactly as defined in `convex/schema.ts`:

✓ `challengedObservationId`
✓ `challengerObservationId`
✓ `challengerOwnerKey`
✓ `challengedOwnerKey`
✓ `challengedPriceCents`
✓ `challengerPriceCents`
✓ `discrepancyCents`
✓ `discrepancyPercent`
✓ `status`
✓ `resolvedAt` (optional)
✓ `resolutionMethod` (optional)
✓ `resolutionNote` (optional)
✓ `createdAt`

No schema modifications were made. All fields are used as-is.
