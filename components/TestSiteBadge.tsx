/** On a private test site, so it's never mistaken for the real one. */
export function TestSiteBadge() {
  if (process.env.VERCEL_ENV !== "preview") return null;
  const usesRealData = process.env.NEXT_PUBLIC_CONVEX_URL?.includes("combative-coyote-767");
  return (
    <p
      className={`pointer-events-none fixed left-1/2 top-[env(safe-area-inset-top)] z-[2000] -translate-x-1/2 rounded-b-xl px-3 py-1 text-xs font-semibold ${
        usesRealData ? "bg-red-600 text-white" : "bg-sky-600 text-white"
      }`}
    >
      {usesRealData ? "Test site using REAL data" : "Test site"}
    </p>
  );
}
