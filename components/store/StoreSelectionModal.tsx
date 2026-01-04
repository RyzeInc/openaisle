"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { 
  X, 
  MapPin, 
  Navigation, 
  Search, 
  Store, 
  Check, 
  ChevronRight, 
  AlertCircle,
  Loader2,
  Clock,
} from "lucide-react";

// ============================================
// TYPES
// ============================================

export interface StoreInfo {
  id: string;
  name: string;
  chainName: string;
  chainSlug: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  distance?: number; // miles
  isOpen?: boolean;
  closesAt?: string;
  opensAt?: string;
}

interface GeolocationState {
  status: "idle" | "requesting" | "granted" | "denied" | "unavailable";
  coords?: { lat: number; lng: number };
  error?: string;
}

// ============================================
// STORE SELECTION MODAL
// ============================================

interface StoreSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  stores: StoreInfo[];
  selectedStoreId?: string;
  onSelectStore: (storeId: string) => void;
  isLoading?: boolean;
  className?: string;
}

/**
 * StoreSelectionModal - Full-screen modal for store selection
 * 
 * Features:
 * - Geolocation support for nearby stores
 * - Search by name/location
 * - Recent stores
 * - Chain-grouped view
 */
export function StoreSelectionModal({
  isOpen,
  onClose,
  stores,
  selectedStoreId,
  onSelectStore,
  isLoading = false,
  className,
}: StoreSelectionModalProps) {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [geo, setGeo] = React.useState<GeolocationState>({ status: "idle" });
  const [recentStoreIds, setRecentStoreIds] = React.useState<string[]>([]);
  const inputRef = React.useRef<HTMLInputElement>(null);

  // Load recent stores from localStorage
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("recentStores");
      if (stored) {
        try {
          setRecentStoreIds(JSON.parse(stored));
        } catch (e) {
          console.error("Failed to parse recent stores:", e);
        }
      }
    }
  }, []);

  // Focus search input when modal opens
  React.useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Request geolocation
  const requestLocation = React.useCallback(() => {
    if (!navigator.geolocation) {
      setGeo({ status: "unavailable", error: "Geolocation not supported" });
      return;
    }

    setGeo({ status: "requesting" });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeo({
          status: "granted",
          coords: {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          },
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setGeo({ status: "denied", error: "Location access denied" });
        } else {
          setGeo({ status: "unavailable", error: error.message });
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  // Filter stores
  const filteredStores = React.useMemo(() => {
    if (!searchQuery.trim()) {
      return stores;
    }

    const query = searchQuery.toLowerCase();
    return stores.filter((store) =>
      store.name.toLowerCase().includes(query) ||
      store.chainName.toLowerCase().includes(query) ||
      store.address.toLowerCase().includes(query) ||
      store.city.toLowerCase().includes(query) ||
      store.zipCode.includes(query)
    );
  }, [stores, searchQuery]);

  // Group by chain
  const groupedByChain = React.useMemo(() => {
    const groups = new Map<string, StoreInfo[]>();
    
    filteredStores.forEach((store) => {
      const existing = groups.get(store.chainSlug) || [];
      existing.push(store);
      groups.set(store.chainSlug, existing);
    });

    // Sort groups by chain name, with stores sorted by distance within each group
    return Array.from(groups.entries())
      .map(([chainSlug, chainStores]) => ({
        chainSlug,
        chainName: chainStores[0].chainName,
        stores: chainStores.sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity)),
      }))
      .sort((a, b) => a.chainName.localeCompare(b.chainName));
  }, [filteredStores]);

  // Recent stores
  const recentStores = React.useMemo(() => {
    return recentStoreIds
      .map((id) => stores.find((s) => s.id === id))
      .filter(Boolean) as StoreInfo[];
  }, [recentStoreIds, stores]);

  // Nearby stores (sorted by distance)
  const nearbyStores = React.useMemo(() => {
    if (geo.status !== "granted") return [];
    return [...stores]
      .filter((s) => s.distance !== undefined)
      .sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity))
      .slice(0, 5);
  }, [stores, geo.status]);

  const handleSelectStore = React.useCallback((storeId: string) => {
    onSelectStore(storeId);
    
    // Save to recent
    const newRecent = [storeId, ...recentStoreIds.filter((id) => id !== storeId)].slice(0, 5);
    setRecentStoreIds(newRecent);
    if (typeof window !== "undefined") {
      localStorage.setItem("recentStores", JSON.stringify(newRecent));
    }
    
    onClose();
  }, [onSelectStore, onClose, recentStoreIds]);

  const formatDistance = (miles?: number) => {
    if (miles === undefined) return null;
    return miles < 1 ? `${(miles * 5280).toFixed(0)} ft` : `${miles.toFixed(1)} mi`;
  };

  if (!isOpen) return null;

  return (
    <div className={cn(
      "fixed inset-0 z-50 bg-white flex flex-col",
      "animate-in slide-in-from-bottom-full duration-300",
      className
    )}>
      {/* Header */}
      <div className="shrink-0 border-b border-zinc-200 bg-white sticky top-0 z-10">
        <div className="flex items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 size-10 flex items-center justify-center rounded-full hover:bg-zinc-100 active:bg-zinc-200 transition-colors"
          >
            <X className="size-6 text-zinc-600" />
          </button>
          <h1 className="text-lg font-semibold text-zinc-900">Select Store</h1>
        </div>

        {/* Search */}
        <div className="px-4 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-zinc-400" />
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by store name, city, or zip..."
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-zinc-100 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto pb-safe">
        {isLoading ? (
          <div className="p-4 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-20 rounded-xl bg-zinc-100 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="p-4 space-y-6">
            {/* Location CTA */}
            {geo.status === "idle" && (
              <button
                type="button"
                onClick={requestLocation}
                className="w-full flex items-center gap-3 p-4 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 hover:border-blue-300 transition-colors"
              >
                <div className="shrink-0 size-10 rounded-full bg-blue-500 text-white flex items-center justify-center">
                  <Navigation className="size-5" />
                </div>
                <div className="flex-1 text-left">
                  <div className="font-semibold text-blue-900">Use My Location</div>
                  <div className="text-sm text-blue-600">Find stores near you</div>
                </div>
                <ChevronRight className="size-5 text-blue-400" />
              </button>
            )}

            {geo.status === "requesting" && (
              <div className="flex items-center gap-3 p-4 rounded-2xl bg-blue-50 border border-blue-200">
                <Loader2 className="size-5 text-blue-500 animate-spin" />
                <span className="text-blue-700">Requesting location...</span>
              </div>
            )}

            {geo.status === "denied" && (
              <div className="flex items-center gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200">
                <AlertCircle className="size-5 text-amber-500" />
                <div className="flex-1">
                  <div className="text-amber-800">Location access denied</div>
                  <div className="text-sm text-amber-600">Enable in your browser settings</div>
                </div>
              </div>
            )}

            {/* Nearby Stores */}
            {nearbyStores.length > 0 && !searchQuery && (
              <div>
                <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide mb-3">
                  Nearby
                </h2>
                <div className="space-y-2">
                  {nearbyStores.map((store) => (
                    <StoreCard
                      key={store.id}
                      store={store}
                      isSelected={store.id === selectedStoreId}
                      onSelect={() => handleSelectStore(store.id)}
                      formatDistance={formatDistance}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Recent Stores */}
            {recentStores.length > 0 && !searchQuery && geo.status !== "granted" && (
              <div>
                <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide mb-3">
                  Recent
                </h2>
                <div className="space-y-2">
                  {recentStores.map((store) => (
                    <StoreCard
                      key={store.id}
                      store={store}
                      isSelected={store.id === selectedStoreId}
                      onSelect={() => handleSelectStore(store.id)}
                      formatDistance={formatDistance}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Grouped by Chain */}
            {searchQuery && groupedByChain.length > 0 && (
              <div className="space-y-6">
                {groupedByChain.map(({ chainSlug, chainName, stores: chainStores }) => (
                  <div key={chainSlug}>
                    <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide mb-3">
                      {chainName}
                    </h2>
                    <div className="space-y-2">
                      {chainStores.map((store) => (
                        <StoreCard
                          key={store.id}
                          store={store}
                          isSelected={store.id === selectedStoreId}
                          onSelect={() => handleSelectStore(store.id)}
                          formatDistance={formatDistance}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* All stores (when no search) */}
            {!searchQuery && geo.status !== "granted" && recentStores.length === 0 && (
              <div>
                <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide mb-3">
                  All Stores
                </h2>
                <div className="space-y-2">
                  {stores.map((store) => (
                    <StoreCard
                      key={store.id}
                      store={store}
                      isSelected={store.id === selectedStoreId}
                      onSelect={() => handleSelectStore(store.id)}
                      formatDistance={formatDistance}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* No results */}
            {searchQuery && filteredStores.length === 0 && (
              <div className="text-center py-12">
                <Store className="size-12 text-zinc-300 mx-auto mb-3" />
                <p className="text-zinc-500">No stores found for &quot;{searchQuery}&quot;</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================
// STORE CARD
// ============================================

interface StoreCardProps {
  store: StoreInfo;
  isSelected: boolean;
  onSelect: () => void;
  formatDistance: (miles?: number) => string | null;
}

function StoreCard({ store, isSelected, onSelect, formatDistance }: StoreCardProps) {
  const distance = formatDistance(store.distance);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "w-full flex items-center gap-3 p-4 rounded-2xl transition-all text-left",
        isSelected
          ? "bg-emerald-50 border-2 border-emerald-500 shadow-sm"
          : "bg-white border border-zinc-200 hover:border-zinc-300 hover:shadow-sm"
      )}
    >
      {/* Store Icon */}
      <div className={cn(
        "shrink-0 size-12 rounded-xl flex items-center justify-center",
        isSelected ? "bg-emerald-500 text-white" : "bg-zinc-100"
      )}>
        <Store className={cn("size-6", isSelected ? "text-white" : "text-zinc-500")} />
      </div>

      {/* Store Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={cn(
            "font-semibold truncate",
            isSelected ? "text-emerald-900" : "text-zinc-900"
          )}>
            {store.name}
          </span>
          {isSelected && <Check className="size-4 text-emerald-500 shrink-0" />}
        </div>
        
        <div className="text-sm text-zinc-500 truncate">
          {store.address}
        </div>
        
        <div className="flex items-center gap-3 mt-0.5 text-xs text-zinc-400">
          <span>{store.city}, {store.state}</span>
          {distance && (
            <span className="flex items-center gap-1">
              <MapPin className="size-3" />
              {distance}
            </span>
          )}
          {store.isOpen !== undefined && (
            <span className={cn(
              "flex items-center gap-1",
              store.isOpen ? "text-green-600" : "text-red-500"
            )}>
              <Clock className="size-3" />
              {store.isOpen 
                ? store.closesAt ? `Closes ${store.closesAt}` : "Open"
                : store.opensAt ? `Opens ${store.opensAt}` : "Closed"
              }
            </span>
          )}
        </div>
      </div>

      <ChevronRight className={cn(
        "size-5 shrink-0",
        isSelected ? "text-emerald-500" : "text-zinc-300"
      )} />
    </button>
  );
}

// ============================================
// STORE PILL (Compact selector)
// ============================================

interface StorePillProps {
  storeName: string;
  onClick: () => void;
  className?: string;
}

/**
 * StorePill - Compact store indicator that opens modal
 */
export function StorePill({ storeName, onClick, className }: StorePillProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 px-3 py-1.5 rounded-full",
        "bg-zinc-100 hover:bg-zinc-200 active:bg-zinc-300 transition-colors",
        "text-sm font-medium text-zinc-700",
        className
      )}
    >
      <MapPin className="size-4 text-zinc-500" />
      <span className="truncate max-w-[150px]">{storeName}</span>
      <ChevronRight className="size-4 text-zinc-400" />
    </button>
  );
}
