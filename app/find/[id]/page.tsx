import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { ProductComparison } from "@/components/find/ProductComparison";

export const metadata: Metadata = {
  title: "Price check",
  description: "What one item costs at each store that has a recorded price.",
};

export default async function FindProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return (
    <SiteShell ownHeader>
      <ProductComparison productId={id} />
    </SiteShell>
  );
}
