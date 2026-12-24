import type { Metadata } from "next";
import { SiteShell } from "@/components/landing/SiteShell";
import { FindExperience } from "@/components/find/FindExperience";

export const metadata: Metadata = {
  title: "Find prices",
  description:
    "Search grocery prices logged by shoppers, with the store and when each one was seen. No account needed.",
};

export default async function FindPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const query = (Array.isArray(q) ? q[0] : q) ?? "";

  return (
    <SiteShell>
      {/* Keyed so following a link to another search starts fresh. */}
      <FindExperience key={query} initialQuery={query} />
    </SiteShell>
  );
}
