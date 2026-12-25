/**
 * Constants shared by the public pages.
 *
 * Deliberately not in a "use client" module: server components need the real
 * string, and a client module would hand them a reference instead.
 */

/**
 * Where links into the app point.
 *
 * In production the PWA is served from its own host, so set
 * NEXT_PUBLIC_APP_URL=https://scan.openaisle.app there.
 *
 * When the variable is unset (local dev, previews, a fresh clone) this falls
 * back to the in-app /scan route, which exists on every host.
 */
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "/scan";

/** The app opens on the tab named in the hash (see components/tabs/TabShell). */
export const APP_BASKET_URL = `${APP_URL}#basket`;
export const APP_POSTS_URL = `${APP_URL}#posts`;

type NavLink = {
  label: string;
  href: string;
  /** Shorter wording for the phone header. Links without one are left to the footer. */
  phoneLabel?: string;
  /** Hidden from the header on tablets, where the row would wrap. */
  wideOnly?: boolean;
};

export const NAV_LINKS: readonly NavLink[] = [
  { label: "Prices", href: "/find", phoneLabel: "Prices" },
  { label: "Basket", href: "/basket", phoneLabel: "Basket" },
  { label: "Neighborhood", href: "/neighborhood", phoneLabel: "Nearby" },
  { label: "How it works", href: "/how-it-works", wideOnly: true },
  { label: "Why it matters", href: "/about" },
];
