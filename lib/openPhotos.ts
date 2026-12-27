/**
 * Photos from Open Food Facts and its sister sites. They're CC BY-SA, so a copy
 * may be kept as long as its source is credited. Shops' photos may not.
 */
const HOSTS = /^images\.open(?:food|petfood|beauty|products)facts\.org$/;

export function isOpenPhoto(url?: string | null): boolean {
  if (!url) return false;
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" && HOSTS.test(hostname);
  } catch {
    return false;
  }
}
