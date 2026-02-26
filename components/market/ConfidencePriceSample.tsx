"use client";

import React from "react";
import { PriceWithConfidence } from "@/components/prices/PriceWithConfidence";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Loader2, Info } from "lucide-react";

/**
 * ConfidencePriceSample
 * 
 * Showcase component that displays sample prices with confidence scores
 * Demonstrates the confidence badge integration on the market page
 */
export function ConfidencePriceSample() {
  // Fetch top products to showcase
  const products = useQuery(api.market.getTopProducts, { limit: 5 });

  // For demo purposes, show a sample product with confidence badges
  // In a real implementation, you'd fetch the latest observations for each product-store pair
  const isLoading = products === undefined;

  return (
    <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-zinc-100 bg-gradient-to-r from-blue-50 to-indigo-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Info className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <h3 className="font-semibold text-zinc-900">Price Confidence</h3>
              <p className="text-xs text-zinc-500">
                Confidence scores show data reliability (photo verified, corroborations, freshness)
              </p>
            </div>
          </div>
          <a
            href="/docs/confidence"
            className="text-xs font-medium text-blue-600 hover:text-blue-700 px-2 py-1 rounded hover:bg-blue-100 transition-colors"
          >
            Learn more →
          </a>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-8 text-zinc-400">
            <Loader2 className="w-5 h-5 animate-spin mr-2" />
            <span className="text-sm">Loading sample prices...</span>
          </div>
        ) : !products || products.length === 0 ? (
          <div className="text-center py-8 text-zinc-500">
            <p className="text-sm font-medium">No price data available yet</p>
            <p className="text-xs mt-1">Start scanning prices to see confidence scores</p>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Example with confidence badges - shows how to integrate */}
            {products.slice(0, 3).map((product, index) => (
              <div
                key={`${product.productId}-${index}`}
                className="flex items-center justify-between p-3 bg-zinc-50 rounded-lg border border-zinc-100 hover:border-zinc-200 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm text-zinc-900 truncate">
                    {product.name}
                  </div>
                  {product.brand && (
                    <div className="text-xs text-zinc-500 truncate">{product.brand}</div>
                  )}
                </div>

                {/* Average price with confidence badge */}
                {/* 
                  NOTE: In a production implementation, you would:
                  1. Pass productId and storeId from your observation data
                  2. PriceWithConfidence will automatically fetch confidence and disputes
                  
                  Example:
                  <PriceWithConfidence 
                    priceCents={product.avgCents}
                    productId={product.productId}
                    storeId={storeId}
                    showBadges={true}
                    badgeSize="sm"
                  />
                */}
                <PriceWithConfidence
                  priceCents={product.avgCents}
                  // In a real scenario with product-store pairs:
                  // productId={product.productId}
                  // storeId={product.storeId}
                  showBadges={false} // Disabled since we don't have individual store data here
                  badgeSize="sm"
                />
              </div>
            ))}

            {/* Integration instructions */}
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900">
              <div className="font-medium mb-1">How to use PriceWithConfidence:</div>
              <code className="block text-[11px] font-mono bg-white p-2 rounded border border-blue-100 overflow-x-auto whitespace-pre-wrap break-words">
{`<PriceWithConfidence
  priceCents={priceCents}
  productId={productId}
  storeId={storeId}
  showBadges={true}
  badgeSize="sm"
/>`}
              </code>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
