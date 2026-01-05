"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Search, MapPin, ChevronRight, Store, ShoppingCart } from "lucide-react";

export interface StoreOption {
  id: string;
  name: string;
  chainName?: string;
  address?: string;
}

interface StoreSelectScreenProps {
  stores: StoreOption[];
  lastStoreId?: string | null;
  onSelectStore: (storeId: string) => void;
  className?: string;
}

/**
 * StoreSelectScreen - "Start Shopping Trip" landing screen
 * 
 * Displays before camera starts, allowing user to select which store
 * they're shopping at. This ensures prices are attributed correctly.
 */
export function StoreSelectScreen({
  stores,
  lastStoreId,
  onSelectStore,
  className,
}: StoreSelectScreenProps) {
  const [searchQuery, setSearchQuery] = React.useState("");
  
  // Find last used store for quick-start
  const lastStore = React.useMemo(() => {
    if (!lastStoreId) return null;
    return stores.find(s => s.id === lastStoreId) ?? null;
  }, [stores, lastStoreId]);
  
  // Filter stores by search
  const filteredStores = React.useMemo(() => {
    if (!searchQuery.trim()) return stores;
    const q = searchQuery.toLowerCase();
    return stores.filter(s => 
      s.name.toLowerCase().includes(q) ||
      s.chainName?.toLowerCase().includes(q) ||
      s.address?.toLowerCase().includes(q)
    );
  }, [stores, searchQuery]);
  
  // Group stores by chain
  const groupedStores = React.useMemo(() => {
    const groups: Record<string, StoreOption[]> = {};
    for (const store of filteredStores) {
      const key = store.chainName || "Other";
      if (!groups[key]) groups[key] = [];
      groups[key].push(store);
    }
    return groups;
  }, [filteredStores]);
  
  const chainNames = Object.keys(groupedStores).sort();

  return (
    <div className={cn(
      "min-h-screen bg-[#F4EFE6] flex flex-col",
      className
    )}>
      {/* Header */}
      <div className="px-6 pt-12 pb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2.5 rounded-2xl bg-[#6c47ff]/10">
            <ShoppingCart className="size-6 text-[#6c47ff]" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-black">Start Shopping</h1>
            <p className="text-sm text-black/60">Select the store you&apos;re at</p>
          </div>
        </div>
      </div>
      
      {/* Quick Start - Last Store */}
      {lastStore && (
        <div className="px-6 mb-4">
          <button
            type="button"
            onClick={() => onSelectStore(lastStore.id)}
            className="w-full flex items-center gap-4 p-4 bg-[#6c47ff] rounded-2xl text-white shadow-lg shadow-[#6c47ff]/20 active:scale-[0.98] transition-transform"
          >
            <div className="p-2 rounded-xl bg-white/20">
              <Store className="size-5" />
            </div>
            <div className="flex-1 text-left">
              <p className="font-semibold">Continue at {lastStore.chainName || lastStore.name}</p>
              <p className="text-sm text-white/80">{lastStore.name}</p>
            </div>
            <ChevronRight className="size-5 text-white/60" />
          </button>
        </div>
      )}
      
      {/* Search */}
      <div className="px-6 mb-4">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-black/40" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search stores..."
            className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white/70 border border-black/10 text-sm text-black placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-[#6c47ff]/30"
          />
        </div>
      </div>
      
      {/* Store List */}
      <div className="flex-1 overflow-y-auto px-6 pb-24">
        {chainNames.length === 0 ? (
          <div className="text-center py-12">
            <Store className="size-12 text-black/20 mx-auto mb-3" />
            <p className="text-black/50">No stores found</p>
            <p className="text-sm text-black/40 mt-1">Try a different search</p>
          </div>
        ) : (
          <div className="space-y-6">
            {chainNames.map((chainName) => (
              <div key={chainName}>
                <h2 className="text-xs font-semibold text-black/50 uppercase tracking-wider mb-2 px-1">
                  {chainName}
                </h2>
                <div className="space-y-2">
                  {groupedStores[chainName].map((store) => (
                    <button
                      key={store.id}
                      type="button"
                      onClick={() => onSelectStore(store.id)}
                      className="w-full flex items-center gap-3 p-3.5 bg-white/70 rounded-2xl border border-black/10 hover:bg-white active:scale-[0.98] transition-all"
                    >
                      <div className="p-2 rounded-xl bg-black/5">
                        <MapPin className="size-4 text-black/60" />
                      </div>
                      <div className="flex-1 text-left">
                        <p className="font-medium text-black">{store.name}</p>
                        {store.address && (
                          <p className="text-xs text-black/50 mt-0.5 line-clamp-1">{store.address}</p>
                        )}
                      </div>
                      <ChevronRight className="size-4 text-black/30" />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      
      {/* Bottom hint */}
      <div className="fixed bottom-0 inset-x-0 p-4 bg-gradient-to-t from-[#F4EFE6] via-[#F4EFE6] to-transparent pointer-events-none">
        <p className="text-center text-xs text-black/40">
          Selecting a store helps keep prices accurate for your area
        </p>
      </div>
    </div>
  );
}
