"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { calculateDistance } from "@/lib/geo";
import dynamic from "next/dynamic";
import {
  Search,
  MapPin,
  ChevronRight,
  Store,
  ShoppingCart,
  List,
  Map,
  Navigation,
  ChevronDown,
  Loader2,
  Receipt,
  X,
} from "lucide-react";

// ============================================
// TYPES
// ============================================

export interface StoreOption {
  id: string;
  name: string;
  chainName?: string;
  address?: string;
  lat?: number;
  lng?: number;
}

interface StoreMapSelectProps {
  stores: StoreOption[];
  lastStoreId?: string | null;
  onSelectStore: (storeId: string) => void;
  /** Receipts kept on this phone. */
  unfinished?: UnfinishedReceipt[];
  className?: string;
}

export interface UnfinishedReceipt {
  id: string;
  title: string;
  detail: string;
  onOpen: () => void;
  onDiscard: () => void;
}

function UnfinishedReceipts({ receipts, className }: { receipts?: UnfinishedReceipt[]; className?: string }) {
  if (!receipts?.length) return null;
  return (
    <div className={cn("space-y-2", className)}>
      {receipts.map(({ id, title, detail, onOpen, onDiscard }) => (
        <div key={id} className="flex items-center rounded-xl border border-amber-300 bg-amber-50 text-amber-950">
          <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 p-3 text-left">
            <Receipt className="size-5 shrink-0" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{title}</span>
              <span className="block text-xs text-amber-900/70">{detail}</span>
            </span>
          </button>
          <button type="button" onClick={onDiscard} aria-label={`Throw away: ${title}`} className="flex size-11 shrink-0 items-center justify-center text-amber-900/60">
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

interface UserLocation {
  lat: number;
  lng: number;
}

type ViewMode = "map" | "list";
type SheetState = "collapsed" | "partial" | "expanded";

// ============================================
// UTILS
// ============================================

function formatDistance(miles: number): string {
  if (miles < 0.1) return "< 0.1 mi";
  if (miles < 10) return `${miles.toFixed(1)} mi`;
  return `${Math.round(miles)} mi`;
}

// ============================================
// LEAFLET MAP (dynamically imported - no SSR)
// ============================================

const LeafletMap = dynamic(
  () => import("./LeafletMapInner").then((mod) => mod.LeafletMapInner),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex items-center justify-center bg-zinc-100">
        <Loader2 className="size-8 text-[#6c47ff] animate-spin" />
      </div>
    ),
  }
);

// ============================================
// BOTTOM SHEET
// ============================================

interface BottomSheetProps {
  state: SheetState;
  onStateChange: (state: SheetState) => void;
  children: React.ReactNode;
  storeCount: number;
}

function BottomSheet({ state, onStateChange, children, storeCount }: BottomSheetProps) {
  const sheetRef = React.useRef<HTMLDivElement>(null);
  const dragStartY = React.useRef<number | null>(null);
  const dragStartState = React.useRef<SheetState>(state);

  const heights: Record<SheetState, string> = {
    collapsed: "56px",
    partial: "45vh",
    expanded: "75vh",
  };

  const handleDragStart = (e: React.TouchEvent | React.MouseEvent) => {
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    dragStartY.current = clientY;
    dragStartState.current = state;
  };

  const handleDragMove = (e: React.TouchEvent | React.MouseEvent) => {
    if (dragStartY.current === null) return;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    const delta = dragStartY.current - clientY;

    if (delta > 60) {
      if (dragStartState.current === "collapsed") onStateChange("partial");
      else if (dragStartState.current === "partial") onStateChange("expanded");
    } else if (delta < -60) {
      if (dragStartState.current === "expanded") onStateChange("partial");
      else if (dragStartState.current === "partial") onStateChange("collapsed");
    }
  };

  const handleDragEnd = () => {
    dragStartY.current = null;
  };

  const handleTap = () => {
    if (state === "collapsed") {
      onStateChange("partial");
    }
  };

  return (
    <div
      ref={sheetRef}
      className={cn(
        "fixed inset-x-0 bottom-0 z-[1000] bg-white rounded-t-3xl shadow-2xl",
        "transition-[height] duration-300 ease-out flex flex-col"
      )}
      style={{ height: heights[state] }}
    >
      <div
        className="flex flex-col items-center pt-3 pb-2 cursor-grab active:cursor-grabbing touch-none"
        onTouchStart={handleDragStart}
        onTouchMove={handleDragMove}
        onTouchEnd={handleDragEnd}
        onMouseDown={handleDragStart}
        onMouseMove={handleDragMove}
        onMouseUp={handleDragEnd}
        onMouseLeave={handleDragEnd}
        onClick={handleTap}
      >
        <div className="w-10 h-1 rounded-full bg-zinc-300 mb-2" />
        {state === "collapsed" && (
          <p className="text-xs text-zinc-500 font-medium">
            {storeCount} nearby stores • Tap to view
          </p>
        )}
      </div>

      {state !== "collapsed" && (
        <div className="flex-1 overflow-hidden flex flex-col">{children}</div>
      )}
    </div>
  );
}

// ============================================
// STORE CARD
// ============================================

interface StoreCardProps {
  store: StoreOption & { distance?: number };
  isNearest: boolean;
  isSelected: boolean;
  onSelect: () => void;
}

function StoreCard({ store, isNearest, isSelected, onSelect }: StoreCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "w-full flex items-center gap-3 p-3.5 rounded-2xl transition-all text-left",
        isSelected
          ? "bg-[#6c47ff] text-white shadow-lg shadow-[#6c47ff]/20"
          : isNearest
          ? "bg-emerald-50 border-2 border-emerald-500"
          : "bg-white/70 border border-black/10 hover:bg-white"
      )}
    >
      <div
        className={cn(
          "p-2.5 rounded-xl shrink-0",
          isSelected
            ? "bg-white/20"
            : isNearest
            ? "bg-emerald-500 text-white"
            : "bg-black/5"
        )}
      >
        <Store
          className={cn(
            "size-5",
            isSelected ? "text-white" : isNearest ? "text-white" : "text-black/60"
          )}
        />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p
            className={cn(
              "font-semibold truncate",
              isSelected ? "text-white" : "text-black"
            )}
          >
            {store.chainName || store.name}
          </p>
          {isNearest && !isSelected && (
            <span className="shrink-0 px-1.5 py-0.5 text-[10px] font-bold bg-emerald-500 text-white rounded-full">
              NEAREST
            </span>
          )}
        </div>
        <p
          className={cn(
            "text-sm truncate",
            isSelected ? "text-white/80" : "text-black/50"
          )}
        >
          {store.name}
        </p>
        {store.address && (
          <p
            className={cn(
              "text-xs mt-0.5 truncate",
              isSelected ? "text-white/60" : "text-black/40"
            )}
          >
            {store.address}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {store.distance !== undefined && (
          <span
            className={cn(
              "text-sm font-medium",
              isSelected ? "text-white/80" : "text-black/50"
            )}
          >
            {formatDistance(store.distance)}
          </span>
        )}
        <ChevronRight
          className={cn(
            "size-5",
            isSelected ? "text-white/60" : "text-black/30"
          )}
        />
      </div>
    </button>
  );
}

// ============================================
// MAIN COMPONENT
// ============================================

export function StoreMapSelect({
  stores,
  lastStoreId,
  onSelectStore,
  unfinished,
  className,
}: StoreMapSelectProps) {
  const [viewMode, setViewMode] = React.useState<ViewMode>("map");
  const [sheetState, setSheetState] = React.useState<SheetState>("collapsed");
  // They'd never see it under a closed sheet.
  const hasUnfinished = !!unfinished?.length;
  React.useEffect(() => {
    if (hasUnfinished) setSheetState((now) => (now === "collapsed" ? "partial" : now));
  }, [hasUnfinished]);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedPinId, setSelectedPinId] = React.useState<string | null>(null);

  const [userLocation, setUserLocation] = React.useState<UserLocation | null>(null);
  const [isLocating, setIsLocating] = React.useState(true);
  /**
   * Distinguished because the fix differs: a denial needs a settings change and
   * retrying is pointless, while a timeout or position error is worth retrying.
   */
  const [locationError, setLocationError] = React.useState<
    null | { kind: "denied" | "retryable" | "unsupported"; message: string }
  >(null);

  const [mapCenter, setMapCenter] = React.useState<[number, number]>([30.4383, -84.2807]);
  const [mapZoom, setMapZoom] = React.useState(14);

  // Get user location
  const requestLocation = React.useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError({
        kind: "unsupported",
        message: "This browser can't share your location.",
      });
      setIsLocating(false);
      return;
    }

    setIsLocating(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const loc = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setUserLocation(loc);
        setMapCenter([loc.lat, loc.lng]);
        setLocationError(null);
        setIsLocating(false);
      },
      (error) => {
        setLocationError(
          error.code === error.PERMISSION_DENIED
            ? {
                kind: "denied",
                message:
                  "Location is turned off for OpenAisle. Enable it in your browser settings to sort stores by distance.",
              }
            : {
                kind: "retryable",
                message:
                  error.code === error.TIMEOUT
                    ? "Finding your location took too long."
                    : "Couldn't determine your location.",
              }
        );
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  React.useEffect(() => {
    requestLocation();
  }, [requestLocation]);

  // Filter and sort stores
  const sortedStores = React.useMemo(() => {
    const withDistance = stores.map((store) => {
      let distance: number | undefined;
      if (userLocation && store.lat !== undefined && store.lng !== undefined) {
        distance = calculateDistance(
          userLocation.lat,
          userLocation.lng,
          store.lat,
          store.lng
        );
      }
      return { ...store, distance };
    });

    return withDistance.sort((a, b) => {
      if (a.distance !== undefined && b.distance !== undefined) {
        return a.distance - b.distance;
      }
      if (a.distance !== undefined) return -1;
      if (b.distance !== undefined) return 1;
      return (a.chainName || a.name).localeCompare(b.chainName || b.name);
    });
  }, [stores, userLocation]);

  const nearestStore = sortedStores[0];

  const filteredStores = React.useMemo(() => {
    if (!searchQuery.trim()) return sortedStores;
    const q = searchQuery.toLowerCase();
    return sortedStores.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.chainName?.toLowerCase().includes(q) ||
        s.address?.toLowerCase().includes(q)
    );
  }, [sortedStores, searchQuery]);

  const lastStore = React.useMemo(() => {
    if (!lastStoreId) return null;
    return stores.find((s) => s.id === lastStoreId) ?? null;
  }, [stores, lastStoreId]);

  const storesWithLocation = React.useMemo(() => {
    return sortedStores.filter((s) => s.lat !== undefined && s.lng !== undefined);
  }, [sortedStores]);

  const handlePinClick = (storeId: string) => {
    setSelectedPinId(storeId);
    setSheetState("partial");
  };

  const handleSelectStore = (storeId: string) => {
    onSelectStore(storeId);
  };

  const handleRecenter = () => {
    if (userLocation) {
      setMapCenter([userLocation.lat, userLocation.lng]);
      setMapZoom(14);
    }
  };

  // ============================================
  // LIST VIEW
  // ============================================
  if (viewMode === "list") {
    return (
      <div className={cn("h-full bg-[#F4EFE6] flex flex-col overflow-hidden", className)}>
        <div className="px-6 pt-12 pb-4 shrink-0">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-[#6c47ff]/10">
                <ShoppingCart className="size-6 text-[#6c47ff]" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-black">Start Shopping</h1>
                <p className="text-sm text-black/60">Select the store you&apos;re at</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className="p-2.5 rounded-xl bg-black/5 hover:bg-black/10 transition-colors"
              aria-label="Switch to map view"
            >
              <Map className="size-5 text-black/60" />
            </button>
          </div>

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

        <UnfinishedReceipts receipts={unfinished} className="px-6 mb-4" />
        {lastStore && !searchQuery && (
          <div className="px-6 mb-4">
            <button
              type="button"
              onClick={() => handleSelectStore(lastStore.id)}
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

        <div className="flex-1 overflow-y-auto px-6 pb-24">
          <div className="space-y-2">
            {filteredStores.map((store, index) => (
              <StoreCard
                key={store.id}
                store={store}
                isNearest={index === 0 && store.distance !== undefined}
                isSelected={false}
                onSelect={() => handleSelectStore(store.id)}
              />
            ))}
          </div>

          {filteredStores.length === 0 && (
            <div className="text-center py-12">
              <Store className="size-12 text-black/20 mx-auto mb-3" />
              <p className="text-black/50">No stores found</p>
              <p className="text-sm text-black/40 mt-1">Try a different search</p>
            </div>
          )}
        </div>

        <div className="fixed bottom-0 inset-x-0 p-4 bg-gradient-to-t from-[#F4EFE6] via-[#F4EFE6] to-transparent pointer-events-none">
          <p className="text-center text-xs text-black/40">
            Selecting a store helps keep prices accurate for your area
          </p>
        </div>
      </div>
    );
  }

  // ============================================
  // MAP VIEW
  // ============================================
  return (
    <div className={cn("h-full bg-[#F4EFE6] flex flex-col overflow-hidden", className)}>
      {/* Floating Search Bar */}
      <div className="absolute top-12 inset-x-4 z-[1000]">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-black/40" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search stores or address..."
            className="w-full pl-11 pr-12 py-3.5 rounded-2xl bg-white shadow-lg shadow-black/10 border border-black/5 text-sm text-black placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-[#6c47ff]/30"
          />
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-xl bg-black/5 hover:bg-black/10 transition-colors"
            aria-label="Switch to list view"
          >
            <List className="size-4 text-black/60" />
          </button>
        </div>
      </div>

      {/* Map Container */}
      <div
        className="flex-1 relative"
        style={{ marginBottom: sheetState === "collapsed" ? "56px" : sheetState === "partial" ? "45vh" : "75vh" }}
      >
        {isLocating ? (
          <div className="w-full h-full flex items-center justify-center bg-zinc-100">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="size-8 text-[#6c47ff] animate-spin" />
              <p className="text-sm text-black/60">Finding your location...</p>
            </div>
          </div>
        ) : (
          <LeafletMap
            center={mapCenter}
            zoom={mapZoom}
            stores={storesWithLocation}
            userLocation={userLocation}
            nearestStoreId={nearestStore?.id}
            selectedStoreId={selectedPinId}
            onPinClick={handlePinClick}
            onSelectStore={handleSelectStore}
          />
        )}

        {/* Re-center button */}
        {userLocation && !isLocating && (
          <button
            type="button"
            onClick={handleRecenter}
            className="absolute bottom-4 right-4 z-[1000] p-3 bg-white rounded-full shadow-lg hover:bg-zinc-50 transition-colors"
            aria-label="Center on my location"
          >
            <Navigation className="size-5 text-blue-500" />
          </button>
        )}

        {locationError && !isLocating && (
          <div
            role="status"
            className="absolute top-24 inset-x-4 z-[1000] p-3 bg-amber-50 border border-amber-200 rounded-xl"
          >
            <p className="text-xs text-amber-800 text-center">
              {locationError.message}
            </p>
            <p className="mt-0.5 text-[11px] text-amber-700 text-center">
              Showing all stores instead.
            </p>
            {locationError.kind === "retryable" && (
              <button
                type="button"
                onClick={requestLocation}
                className="mx-auto mt-2 block rounded-lg bg-amber-200/70 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-200 transition-colors"
              >
                Try again
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bottom Sheet */}
      <BottomSheet state={sheetState} onStateChange={setSheetState} storeCount={filteredStores.length}>
        <div className="px-4 pb-3 border-b border-zinc-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="size-4 text-[#6c47ff]" />
              <h2 className="font-semibold text-black">
                {searchQuery ? "Search Results" : "Nearby Stores"}
              </h2>
              <span className="text-xs text-black/40">
                {filteredStores.length} stores
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSheetState("collapsed")}
              className="p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 transition-colors"
              aria-label="Collapse"
            >
              <ChevronDown className="size-4 text-zinc-600" />
            </button>
          </div>
        </div>

        <UnfinishedReceipts receipts={unfinished} className="px-4 pt-3" />
        {lastStore && !searchQuery && (
          <div className="px-4 pt-3">
            <button
              type="button"
              onClick={() => handleSelectStore(lastStore.id)}
              className="w-full flex items-center gap-3 p-3 bg-[#6c47ff] rounded-xl text-white shadow-md shadow-[#6c47ff]/20 active:scale-[0.98] transition-transform"
            >
              <Store className="size-5 text-white/80" />
              <div className="flex-1 text-left">
                <p className="text-sm font-semibold">
                  Continue at {lastStore.chainName || lastStore.name}
                </p>
              </div>
              <ChevronRight className="size-4 text-white/60" />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-4 py-3">
          <div className="space-y-2">
            {filteredStores.map((store, index) => (
              <StoreCard
                key={store.id}
                store={store}
                isNearest={index === 0 && store.distance !== undefined}
                isSelected={selectedPinId === store.id}
                onSelect={() => handleSelectStore(store.id)}
              />
            ))}
          </div>

          {filteredStores.length === 0 && (
            <div className="text-center py-8">
              <Store className="size-10 text-black/20 mx-auto mb-2" />
              <p className="text-sm text-black/50">No stores found</p>
            </div>
          )}
        </div>
      </BottomSheet>
    </div>
  );
}
