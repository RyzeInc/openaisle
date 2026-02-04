"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  Search,
  MapPin,
  ChevronRight,
  Store,
  ShoppingCart,
  List,
  Map,
  Navigation,
  ChevronUp,
  ChevronDown,
  X,
  Loader2,
  Plus,
  Minus,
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
  className?: string;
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

function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  // Haversine formula for distance in miles
  const R = 3959; // Earth's radius in miles
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDistance(miles: number): string {
  if (miles < 0.1) return "< 0.1 mi";
  if (miles < 10) return `${miles.toFixed(1)} mi`;
  return `${Math.round(miles)} mi`;
}

// ============================================
// MAP PIN COMPONENT
// ============================================

interface MapPinProps {
  store: StoreOption;
  isSelected: boolean;
  isNearest: boolean;
  onClick: () => void;
  style: React.CSSProperties;
}

function MapPinMarker({ store, isSelected, isNearest, onClick, style }: MapPinProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={style}
      className={cn(
        "absolute z-10 transform -translate-x-1/2 -translate-y-full transition-all duration-200",
        "hover:z-20 hover:scale-110",
        isSelected && "z-30 scale-125"
      )}
      title={store.name}
    >
      {/* Pin shape */}
      <div
        className={cn(
          "relative flex items-center justify-center",
          "w-10 h-12 rounded-full rounded-br-none rotate-45",
          "shadow-lg",
          isSelected
            ? "bg-[#6c47ff] shadow-[#6c47ff]/40"
            : isNearest
            ? "bg-emerald-500 shadow-emerald-500/40"
            : "bg-white shadow-black/20 border border-black/10"
        )}
      >
        <div className="-rotate-45">
          <Store
            className={cn(
              "size-4",
              isSelected || isNearest ? "text-white" : "text-black/60"
            )}
          />
        </div>
      </div>
      {/* Chain label */}
      {(isSelected || isNearest) && (
        <div
          className={cn(
            "absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap",
            "px-2 py-0.5 rounded-full text-[10px] font-semibold",
            isSelected
              ? "bg-[#6c47ff] text-white"
              : "bg-emerald-500 text-white"
          )}
        >
          {store.chainName || store.name}
        </div>
      )}
    </button>
  );
}

// ============================================
// USER LOCATION MARKER
// ============================================

interface UserMarkerProps {
  style: React.CSSProperties;
}

function UserMarker({ style }: UserMarkerProps) {
  return (
    <div
      style={style}
      className="absolute z-40 transform -translate-x-1/2 -translate-y-1/2"
    >
      {/* Pulsing ring */}
      <div className="absolute inset-0 -m-3 bg-blue-500/20 rounded-full animate-ping" />
      {/* Blue dot */}
      <div className="relative w-4 h-4 bg-blue-500 rounded-full border-2 border-white shadow-lg" />
    </div>
  );
}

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
    collapsed: "56px", // Just the handle bar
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

    // Determine new state based on drag distance
    if (delta > 60) {
      // Dragged up significantly
      if (dragStartState.current === "collapsed") onStateChange("partial");
      else if (dragStartState.current === "partial") onStateChange("expanded");
    } else if (delta < -60) {
      // Dragged down significantly
      if (dragStartState.current === "expanded") onStateChange("partial");
      else if (dragStartState.current === "partial") onStateChange("collapsed");
    }
  };

  const handleDragEnd = () => {
    dragStartY.current = null;
  };

  const handleTap = () => {
    // Tap to expand from collapsed
    if (state === "collapsed") {
      onStateChange("partial");
    }
  };

  return (
    <div
      ref={sheetRef}
      className={cn(
        "fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-3xl shadow-2xl",
        "transition-[height] duration-300 ease-out flex flex-col"
      )}
      style={{ height: heights[state] }}
    >
      {/* Drag handle area - tappable when collapsed */}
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
        {/* Show store count hint when collapsed */}
        {state === "collapsed" && (
          <p className="text-xs text-zinc-500 font-medium">
            {storeCount} nearby stores • Tap to view
          </p>
        )}
      </div>

      {/* Content - only visible when not collapsed */}
      {state !== "collapsed" && (
        <div className="flex-1 overflow-hidden flex flex-col">{children}</div>
      )}
    </div>
  );
}

// ============================================
// STORE CARD IN BOTTOM SHEET
// ============================================

interface StoreCardProps {
  store: StoreOption;
  distance?: number;
  isNearest: boolean;
  isSelected: boolean;
  onSelect: () => void;
}

function StoreCard({ store, distance, isNearest, isSelected, onSelect }: StoreCardProps) {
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
      {/* Store Icon */}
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

      {/* Store Info */}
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

      {/* Distance + Arrow */}
      <div className="flex items-center gap-2 shrink-0">
        {distance !== undefined && (
          <span
            className={cn(
              "text-sm font-medium",
              isSelected ? "text-white/80" : "text-black/50"
            )}
          >
            {formatDistance(distance)}
          </span>
        )}
        <ChevronRight
          className={cn("size-5", isSelected ? "text-white/60" : "text-black/30")}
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
  className,
}: StoreMapSelectProps) {
  // View state
  const [viewMode, setViewMode] = React.useState<ViewMode>("map");
  const [sheetState, setSheetState] = React.useState<SheetState>("collapsed");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedPinId, setSelectedPinId] = React.useState<string | null>(null);

  // Location state
  const [userLocation, setUserLocation] = React.useState<UserLocation | null>(null);
  const [locationError, setLocationError] = React.useState<string | null>(null);
  const [isLocating, setIsLocating] = React.useState(true);

  // Map state - center and zoom with touch gesture support
  const [mapCenter, setMapCenter] = React.useState<UserLocation>({ lat: 30.4383, lng: -84.2807 }); // Tallahassee default
  const [mapZoom, setMapZoom] = React.useState(14); // Higher zoom = more focused on user
  const mapRef = React.useRef<HTMLDivElement>(null);

  // Touch gesture state
  const touchState = React.useRef<{
    isPanning: boolean;
    isPinching: boolean;
    lastTouchX: number;
    lastTouchY: number;
    lastPinchDistance: number;
    lastCenter: UserLocation;
  }>({
    isPanning: false,
    isPinching: false,
    lastTouchX: 0,
    lastTouchY: 0,
    lastPinchDistance: 0,
    lastCenter: { lat: 30.4383, lng: -84.2807 },
  });

  // Get user location on mount
  React.useEffect(() => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation not supported");
      setIsLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const loc = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setUserLocation(loc);
        setMapCenter(loc);
        setIsLocating(false);
      },
      (error) => {
        console.warn("Geolocation error:", error.message);
        setLocationError(error.message);
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  // Filter stores with location data
  const storesWithLocation = React.useMemo(() => {
    return stores.filter((s) => s.lat !== undefined && s.lng !== undefined);
  }, [stores]);

  // Calculate distances and sort by proximity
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

    // Sort: stores with distance first (by distance), then others
    return withDistance.sort((a, b) => {
      if (a.distance !== undefined && b.distance !== undefined) {
        return a.distance - b.distance;
      }
      if (a.distance !== undefined) return -1;
      if (b.distance !== undefined) return 1;
      return (a.chainName || a.name).localeCompare(b.chainName || b.name);
    });
  }, [stores, userLocation]);

  // Nearest store
  const nearestStore = sortedStores[0];

  // Filter by search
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

  // Last used store
  const lastStore = React.useMemo(() => {
    if (!lastStoreId) return null;
    return stores.find((s) => s.id === lastStoreId) ?? null;
  }, [stores, lastStoreId]);

  // Map bounds calculation - centered on mapCenter (which follows gestures)
  const mapBounds = React.useMemo(() => {
    // Use mapCenter which is updated by touch gestures
    const center = mapCenter;
    
    // Zoom level determines the visible range (lower zoom = wider area)
    // At zoom 14, show roughly 0.02 degrees (~1.4 miles) radius
    // At zoom 10, show roughly 0.2 degrees (~14 miles) radius
    const zoomFactor = 0.5 / Math.pow(2, mapZoom - 10);
    
    return {
      minLat: center.lat - zoomFactor,
      maxLat: center.lat + zoomFactor,
      minLng: center.lng - zoomFactor * 1.5, // Wider for landscape aspect
      maxLng: center.lng + zoomFactor * 1.5,
    };
  }, [mapCenter, mapZoom]);

  // Convert lat/lng to pixel position on map
  const getPixelPosition = React.useCallback((lat: number, lng: number) => {
    const { minLat, maxLat, minLng, maxLng } = mapBounds;
    const xPercent = ((lng - minLng) / (maxLng - minLng)) * 100;
    const yPercent = ((maxLat - lat) / (maxLat - minLat)) * 100;
    return { 
      left: `${xPercent}%`, 
      top: `${yPercent}%` 
    };
  }, [mapBounds]);

  // Handle pin click
  const handlePinClick = (storeId: string) => {
    setSelectedPinId(storeId);
    setSheetState("partial");
  };

  // Handle store selection (confirm)
  const handleSelectStore = (storeId: string) => {
    onSelectStore(storeId);
  };

  // Re-center on user location
  const handleRecenter = () => {
    if (userLocation) {
      setMapCenter(userLocation);
      setMapZoom(14); // Reset to default zoom
    }
  };

  // ============================================
  // TOUCH GESTURE HANDLERS FOR MAP
  // ============================================
  
  // Calculate pinch distance between two touch points
  const getPinchDistance = (touches: React.TouchList): number => {
    if (touches.length < 2) return 0;
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  };

  // Get center point of two touches
  const getPinchCenter = (touches: React.TouchList): { x: number; y: number } => {
    if (touches.length < 2) return { x: touches[0].clientX, y: touches[0].clientY };
    return {
      x: (touches[0].clientX + touches[1].clientX) / 2,
      y: (touches[0].clientY + touches[1].clientY) / 2,
    };
  };

  // Convert pixel delta to lat/lng delta based on current zoom
  const pixelToLatLng = React.useCallback((dx: number, dy: number) => {
    const mapEl = mapRef.current;
    if (!mapEl) return { dLat: 0, dLng: 0 };
    
    const rect = mapEl.getBoundingClientRect();
    const { minLat, maxLat, minLng, maxLng } = mapBounds;
    
    const dLng = (dx / rect.width) * (maxLng - minLng);
    const dLat = (dy / rect.height) * (maxLat - minLat);
    
    return { dLat, dLng };
  }, [mapBounds]);

  const handleTouchStart = React.useCallback((e: React.TouchEvent) => {
    const touches = e.touches;
    
    if (touches.length === 1) {
      // Single touch - pan
      touchState.current.isPanning = true;
      touchState.current.isPinching = false;
      touchState.current.lastTouchX = touches[0].clientX;
      touchState.current.lastTouchY = touches[0].clientY;
      touchState.current.lastCenter = mapCenter;
    } else if (touches.length === 2) {
      // Two fingers - pinch to zoom
      touchState.current.isPanning = false;
      touchState.current.isPinching = true;
      touchState.current.lastPinchDistance = getPinchDistance(touches);
      touchState.current.lastCenter = mapCenter;
    }
  }, [mapCenter]);

  const handleTouchMove = React.useCallback((e: React.TouchEvent) => {
    const touches = e.touches;
    
    if (touchState.current.isPanning && touches.length === 1) {
      // Pan the map
      const dx = touchState.current.lastTouchX - touches[0].clientX;
      const dy = touches[0].clientY - touchState.current.lastTouchY; // Inverted for natural feel
      
      const { dLat, dLng } = pixelToLatLng(dx, dy);
      
      setMapCenter(prev => ({
        lat: prev.lat + dLat,
        lng: prev.lng + dLng,
      }));
      
      touchState.current.lastTouchX = touches[0].clientX;
      touchState.current.lastTouchY = touches[0].clientY;
    } else if (touchState.current.isPinching && touches.length === 2) {
      // Pinch to zoom
      const currentDistance = getPinchDistance(touches);
      const scale = currentDistance / touchState.current.lastPinchDistance;
      
      if (scale !== 1 && !isNaN(scale) && isFinite(scale)) {
        // Zoom in when pinching out (scale > 1), zoom out when pinching in (scale < 1)
        const zoomDelta = Math.log2(scale) * 2; // Amplify for responsiveness
        setMapZoom(prev => Math.max(8, Math.min(18, prev + zoomDelta)));
        touchState.current.lastPinchDistance = currentDistance;
      }
    }
  }, [pixelToLatLng]);

  const handleTouchEnd = React.useCallback(() => {
    touchState.current.isPanning = false;
    touchState.current.isPinching = false;
  }, []);

  // ============================================
  // RENDER: LIST VIEW
  // ============================================
  if (viewMode === "list") {
    return (
      <div className={cn("h-full bg-[#F4EFE6] flex flex-col overflow-hidden", className)}>
        {/* Header */}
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
            {/* Map toggle */}
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className="p-2.5 rounded-xl bg-black/5 hover:bg-black/10 transition-colors"
              aria-label="Switch to map view"
            >
              <Map className="size-5 text-black/60" />
            </button>
          </div>

          {/* Search */}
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

        {/* Quick Start - Last Store */}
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

        {/* Store List */}
        <div className="flex-1 overflow-y-auto px-6 pb-24">
          <div className="space-y-2">
            {filteredStores.map((store, index) => (
              <StoreCard
                key={store.id}
                store={store}
                distance={store.distance}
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

        {/* Bottom hint */}
        <div className="fixed bottom-0 inset-x-0 p-4 bg-gradient-to-t from-[#F4EFE6] via-[#F4EFE6] to-transparent pointer-events-none">
          <p className="text-center text-xs text-black/40">
            Selecting a store helps keep prices accurate for your area
          </p>
        </div>
      </div>
    );
  }

  // ============================================
  // RENDER: MAP VIEW (Default)
  // ============================================
  return (
    <div className={cn("h-full bg-[#F4EFE6] flex flex-col overflow-hidden", className)}>
      {/* Floating Search Bar */}
      <div className="absolute top-12 inset-x-4 z-30">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-black/40" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search stores or address..."
            className="w-full pl-11 pr-12 py-3.5 rounded-2xl bg-white shadow-lg shadow-black/10 border border-black/5 text-sm text-black placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-[#6c47ff]/30"
          />
          {/* List view toggle */}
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

      {/* Map Container - touch-enabled pan and pinch-to-zoom */}
      <div
        ref={mapRef}
        className="flex-1 relative bg-gradient-to-b from-emerald-100/50 to-blue-100/30 overflow-hidden touch-none"
        style={{ marginBottom: sheetState === "collapsed" ? "56px" : sheetState === "partial" ? "45vh" : "75vh" }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
      >
        {/* Map background pattern */}
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div
            className="w-full h-full"
            style={{
              backgroundImage: `
                linear-gradient(rgba(0,0,0,0.03) 1px, transparent 1px),
                linear-gradient(90deg, rgba(0,0,0,0.03) 1px, transparent 1px)
              `,
              backgroundSize: `${40 * (mapZoom / 12)}px ${40 * (mapZoom / 12)}px`,
            }}
          />
        </div>

        {/* Loading state */}
        {isLocating && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/50 z-50">
            <div className="flex flex-col items-center gap-3 p-6 bg-white rounded-2xl shadow-lg">
              <Loader2 className="size-8 text-[#6c47ff] animate-spin" />
              <p className="text-sm text-black/60">Finding your location...</p>
            </div>
          </div>
        )}

        {/* Store pins */}
        {storesWithLocation.map((store) => {
          const isNearest = nearestStore?.id === store.id;
          const isSelected = selectedPinId === store.id;
          const position = getPixelPosition(store.lat!, store.lng!);

          return (
            <MapPinMarker
              key={store.id}
              store={store}
              isSelected={isSelected}
              isNearest={isNearest}
              onClick={() => handlePinClick(store.id)}
              style={position}
            />
          );
        })}

        {/* User location marker */}
        {userLocation && (
          <UserMarker style={getPixelPosition(userLocation.lat, userLocation.lng)} />
        )}

        {/* Map controls - zoom and recenter */}
        <div className="absolute bottom-4 right-4 z-20 flex flex-col gap-2">
          {/* Zoom controls */}
          <div className="flex flex-col bg-white rounded-xl shadow-lg overflow-hidden">
            <button
              type="button"
              onClick={() => setMapZoom(prev => Math.min(18, prev + 1))}
              className="p-2.5 hover:bg-zinc-50 transition-colors border-b border-zinc-100"
              aria-label="Zoom in"
            >
              <Plus className="size-5 text-zinc-600" />
            </button>
            <button
              type="button"
              onClick={() => setMapZoom(prev => Math.max(8, prev - 1))}
              className="p-2.5 hover:bg-zinc-50 transition-colors"
              aria-label="Zoom out"
            >
              <Minus className="size-5 text-zinc-600" />
            </button>
          </div>
          
          {/* Re-center button */}
          {userLocation && (
            <button
              type="button"
              onClick={handleRecenter}
              className="p-3 bg-white rounded-full shadow-lg hover:bg-zinc-50 transition-colors"
              aria-label="Center on my location"
            >
              <Navigation className="size-5 text-blue-500" />
            </button>
          )}
        </div>

        {/* Location error banner */}
        {locationError && !isLocating && (
          <div className="absolute top-24 inset-x-4 z-20 p-3 bg-amber-50 border border-amber-200 rounded-xl">
            <p className="text-xs text-amber-700 text-center">
              Location unavailable • Showing all stores
            </p>
          </div>
        )}
      </div>

      {/* Bottom Sheet */}
      <BottomSheet state={sheetState} onStateChange={setSheetState} storeCount={filteredStores.length}>
        {/* Header */}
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
            {/* Collapse button */}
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

        {/* Quick Start - Last Store */}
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

        {/* Store List */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          <div className="space-y-2">
            {filteredStores.map((store, index) => (
              <StoreCard
                key={store.id}
                store={store}
                distance={store.distance}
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
