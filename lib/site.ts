/**
 * Constants shared by the public pages.
 *
 * Deliberately not in a "use client" module: server components need the real
 * string, and a client module would hand them a reference instead.
 */

/**
 * Where "Open app" links point.
 *
 * In production the PWA is served from its own host, so set
 * NEXT_PUBLIC_APP_URL=https://scan.openaisle.app there.
 *
 * When the variable is unset (local dev, previews, a fresh clone) this falls
 * back to the in-app /scan route, which exists on every host.
 */
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "/scan";

export const NAV_LINKS: readonly (readonly [label: string, href: string])[] = [
  ["Find prices", "/find"],
  ["About", "/about"],
  ["Charter", "/charter"],
  ["Money", "/money"],
];
