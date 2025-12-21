// Pseudonymous screen-name generator.
//
// Design goals:
// - Fun + memorable (Neighbor/Ring vibe)
// - Low moderation burden (limited vocabulary)
// - Huge name-space to avoid collisions

export const ADJECTIVES = [
  "Calm",
  "Bright",
  "Curious",
  "Clever",
  "Kind",
  "Swift",
  "Cozy",
  "Bold",
  "Cool",
  "Patient",
  "Sunny",
  "Mellow",
  "Gentle",
  "Lucky",
  "Sly",
  "Brave",
];

export const NOUNS = [
  "Cedar",
  "Pine",
  "Maple",
  "River",
  "Market",
  "Basket",
  "Cart",
  "Aisle",
  "Grocery",
  "Orange",
  "Apple",
  "Owl",
  "Fox",
  "Finch",
  "Huckle",
  "Jabber",
];

export const SUFFIXES = [
  "Scout",
  "Screech",
  "Smirk",
  "Seed",
  "Scoop",
  "Sprout",
  "Spark",
  "Sail",
  "Stride",
  "Shuffle",
  "Whisk",
  "Hula",
];

// Words you never want to allow in screen names.
// Keep this list short for now; expand over time.
export const RESERVED_SUBSTRINGS = ["admin", "mod", "official", "support", "staff"];

// Simple stable hash (FNV-1a) to create deterministic picks without crypto.
export function fnv1a32(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    // 32-bit FNV-1a prime
    h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
  }
  return h >>> 0;
}

export function makeScreenName(seed: string, variant: number): string {
  const base = fnv1a32(`${seed}::${variant}`);
  const a = ADJECTIVES[base % ADJECTIVES.length];
  const n = NOUNS[(base >>> 8) % NOUNS.length];
  const s = SUFFIXES[(base >>> 16) % SUFFIXES.length];
  return `${a} ${n} ${s}`;
}

export function isReservedScreenName(name: string): boolean {
  const lower = name.toLowerCase();
  return RESERVED_SUBSTRINGS.some((w) => lower.includes(w));
}
