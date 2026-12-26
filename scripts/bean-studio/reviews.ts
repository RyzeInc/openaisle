import { OVERALLS } from "@/lib/beanAvatar";
import { BEAN_ASSETS } from "@/lib/beanReferences";

export const STATUSES = {
  pending: "Pending",
  rework: "Rework",
  approved: "Approved",
} as const;

export const CHECKLIST = {
  proportions: "Preserves Bean’s proportions",
  anatomy: "Fits Bean’s shoulderless, continuous body",
  perspective: "Follows the three-quarter view",
  attachment: "Attaches at a believable point",
  curvature: "Follows the curve of the body",
  silhouette: "Has a recognizable silhouette",
  occlusion: "Overlaps in the correct order",
  impressions: "Avoids accidental anatomical shapes",
  lighting: "Matches the upper-left light",
  outlines: "Uses consistent outlines",
  materials: "Uses fitting texture and shading",
  face: "Keeps facial features clear where appropriate",
  ground: "Keeps the feet aligned with the ground and toe direction",
  editable: "Has separately editable layers",
  artboard: "Uses the canonical artboard and anchors",
  combinations: "Fits with other items",
  motion: "Works through the relevant poses",
  smallSize: "Reads at 32 and 56 px",
} as const;

export type Status = keyof typeof STATUSES;
export type Criterion = keyof typeof CHECKLIST;
export type Review = { status: Status; note: string; checked: Criterion[] };
export type Reviews = Partial<Record<string, Review>>;
export const EMPTY_REVIEW: Review = { status: "pending", note: "", checked: [] };

// Decisions belong to the reviewer. A curated reference starts pending too.
const key = "openaisle.bean-studio.reviews.v1";

function isCriterion(value: unknown): value is Criterion {
  return typeof value === "string" && Object.hasOwn(CHECKLIST, value);
}

export function readReviews() {
  const reviews: Reviews = {};
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "{}") ?? {};
    for (const { id } of BEAN_ASSETS) {
      // Carry forward the review of the artwork that became the single pair of overalls.
      const row = id === `top-${OVERALLS}` ? (saved["top-12"] ?? saved[id]) : saved[id];
      if (row && Object.hasOwn(STATUSES, row.status) && typeof row.note === "string") {
        const checked = Array.isArray(row.checked) ? [...new Set<Criterion>(row.checked.filter(isCriterion))] : [];
        reviews[id] = { status: row.status, note: row.note, checked };
      }
    }
    return { reviews, local: true };
  } catch {
    return { reviews, local: false };
  }
}

export function saveReviews(reviews: Reviews) {
  // Some browsers block localStorage for file:// pages. Export still works.
  try {
    localStorage.setItem(key, JSON.stringify(reviews));
    return { reviews, local: true };
  } catch {
    return { reviews, local: false };
  }
}

export function exportReviews(reviews: Reviews) {
  const rows = BEAN_ASSETS.filter(({ id }) => reviews[id]).map(({ id, slot, choice, name }) => ({
    id,
    slot,
    choice,
    name,
    ...reviews[id],
  }));
  const data = { version: 1, exportedAt: new Date().toISOString(), reviews: rows };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "bean-reviews.json";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
