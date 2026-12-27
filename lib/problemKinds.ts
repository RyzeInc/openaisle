/** Shared by the app, the server and the database. See convex/problems.ts. */

export const PROBLEM_KINDS = [
  "crash", // A screen broke.
  "reader-failed", // Claude didn't answer, or not usably.
  "limit-reached",
  "lookup-failed", // A database didn't answer. Not the same as "not listed".
  "nothing-found",
  "corrected", // The shopper changed what we came up with.
  "doubted", // The second look disagreed with a match.
  "wrong-store",
  "same-receipt",
  "left-receipt", // Given up before saving.
  "save-failed",
  "upload-failed",
  "no-signal",
] as const;

export type ProblemKind = (typeof PROBLEM_KINDS)[number];

/** One short line, without anything that could say who it was. */
export function tidyDetail(detail?: string): string | undefined {
  const tidy = detail
    ?.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]")
    .replace(/\b(?:user|anon|sess)_[\w-]+/g, "[person]")
    .replace(/(?:\+?\b1[ .-]?)?\(?\b\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/g, "[phone]")
    .replace(/\b\d(?:[ -]?\d){14,}\b/g, "[number]") // Longer than any barcode.
    .replace(/data:\w+\/[\w.+-]+;base64,[\w+/=]+/g, "[photo]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
  return tidy || undefined;
}
