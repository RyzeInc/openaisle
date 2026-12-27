"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "maplibre-gl/dist/maplibre-gl.css";
import "@maplibre/maplibre-gl-leaflet";
import type { StyleSpecification } from "maplibre-gl";
import mapStyle from "@/lib/map/style.json";

interface StoreOption {
  id: string;
  name: string;
  chainName?: string;
  address?: string;
  lat?: number;
  lng?: number;
  distance?: number;
}

interface UserLocation {
  lat: number;
  lng: number;
}

interface LeafletMapInnerProps {
  center: [number, number];
  zoom: number;
  stores: StoreOption[];
  userLocation: UserLocation | null;
  nearestStoreId: string | undefined;
  selectedStoreId: string | null;
  onPinClick: (storeId: string) => void;
  onSelectStore: (storeId: string) => void;
}

// Custom store marker icon
function createStoreIcon(isSelected: boolean, isNearest: boolean): L.DivIcon {
  const bgColor = isSelected
    ? "#6c47ff"
    : isNearest
    ? "#10b981"
    : "#ffffff";
  const borderColor = isSelected || isNearest ? "transparent" : "#00000020";
  const iconColor = isSelected || isNearest ? "#ffffff" : "#00000099";

  return L.divIcon({
    className: "custom-store-marker",
    html: `
      <div style="
        width: 36px;
        height: 36px;
        background: ${bgColor};
        border: 2px solid ${borderColor};
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 12px rgba(0,0,0,0.2);
        ${isSelected ? "transform: rotate(-45deg) scale(1.2);" : ""}
      ">
        <svg 
          xmlns="http://www.w3.org/2000/svg" 
          width="16" 
          height="16" 
          viewBox="0 0 24 24" 
          fill="none" 
          stroke="${iconColor}" 
          stroke-width="2" 
          stroke-linecap="round" 
          stroke-linejoin="round"
          style="transform: rotate(45deg);"
        >
          <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/>
          <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>
          <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/>
          <path d="M2 7h20"/>
          <path d="M22 7v3a2 2 0 0 1-2 2v0a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12v0a2 2 0 0 1-2-2V7"/>
        </svg>
      </div>
    `,
    iconSize: [36, 42],
    iconAnchor: [18, 42],
    popupAnchor: [0, -42],
  });
}

// User location marker
function createUserIcon(): L.DivIcon {
  return L.divIcon({
    className: "user-location-marker",
    html: `
      <div style="position: relative;">
        <div style="
          position: absolute;
          width: 40px;
          height: 40px;
          top: -12px;
          left: -12px;
          background: rgba(59, 130, 246, 0.2);
          border-radius: 50%;
          animation: pulse 2s infinite;
        "></div>
        <div style="
          width: 16px;
          height: 16px;
          background: #3b82f6;
          border: 3px solid white;
          border-radius: 50%;
          box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        "></div>
      </div>
      <style>
        @keyframes pulse {
          0% { transform: scale(1); opacity: 1; }
          100% { transform: scale(2); opacity: 0; }
        }
      </style>
    `,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

/** Built from elements, not an HTML string: store names and addresses come from outside. */
function createStorePopup(store: StoreOption, onSelect: () => void): HTMLElement {
  const popup = document.createElement("div");
  popup.style.cssText = "padding: 8px; min-width: 150px;";

  const addLine = (text: string, style: string) => {
    const line = document.createElement("p");
    line.textContent = text;
    line.style.cssText = style;
    popup.append(line);
  };
  addLine(store.chainName || store.name, "font-weight: 600; margin: 0 0 4px 0;");
  addLine(store.name, "font-size: 12px; color: #666; margin: 0 0 8px 0;");
  if (store.address) {
    addLine(store.address, "font-size: 11px; color: #999; margin: 0 0 8px 0;");
  }

  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Select Store";
  button.style.cssText =
    "width: 100%; padding: 8px 12px; background: #6c47ff; color: white; border: none; border-radius: 8px; font-size: 13px; font-weight: 500; cursor: pointer;";
  button.addEventListener("click", onSelect);
  popup.append(button);

  return popup;
}

export function LeafletMapInner({
  center,
  zoom,
  stores,
  userLocation,
  nearestStoreId,
  selectedStoreId,
  onPinClick,
  onSelectStore,
}: LeafletMapInnerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const userMarkerRef = useRef<L.Marker | null>(null);

  // Initialize map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: center,
      zoom: zoom,
      zoomControl: false,
      // Without a tile layer, Leaflet has no zoom limit of its own
      maxZoom: 19,
    });
    // The search bar covers the top, so zoom sits bottom right like Google Maps
    L.control.zoom({ position: "bottomright" }).addTo(map);
    // Keep the credit, drop the "Leaflet" prefix that would crowd a small map
    map.attributionControl.setPrefix(false);
    // Bottom right is taken by the re-center button
    map.attributionControl.setPosition("bottomleft");

    // Map data from VersaTiles, which needs no key or account and asks for no
    // credit of its own. The colors and icons are ours.
    try {
      L.maplibreGL({
        style: { ...(mapStyle as unknown as StyleSpecification), sprite: `${window.location.origin}/map/icons` },
        // Added below, where it can be hidden after a while.
        attributionControl: false,
      }).addTo(map);
      map.attributionControl.addAttribution(
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      );
    } catch (error) {
      // No WebGL: the pins and the store list still work on a plain background.
      console.warn("Couldn't draw the background map", error);
    }

    // The credit shows as the map opens, then gets out of the way: when the map is
    // touched, or after five seconds, the shortest OpenStreetMap allows. It's fine as long as it can still be found: Profile > Map and data credits.
    const hideCredit = () =>
      map.attributionControl.getContainer()?.classList.add("oa-credit-done");
    const creditTimer = window.setTimeout(hideCredit, 5000);
    map.once("dragstart zoomstart click", hideCredit);

    // The store list takes space from the map as it opens and gives it back as it
    // closes. Leaflet only watches the window, so tell it, without moving the map
    const resize = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    resize.observe(mapContainerRef.current);

    mapRef.current = map;

    return () => {
      resize.disconnect();
      window.clearTimeout(creditTimer);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update map center/zoom when props change
  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setView(center, zoom);
  }, [center, zoom]);

  // Update store markers
  useEffect(() => {
    if (!mapRef.current) return;

    const map = mapRef.current;
    const currentMarkers = markersRef.current;

    // Remove old markers
    currentMarkers.forEach((marker) => {
      map.removeLayer(marker);
    });
    currentMarkers.clear();

    // Add new markers
    stores.forEach((store) => {
      if (store.lat === undefined || store.lng === undefined) return;

      const isSelected = selectedStoreId === store.id;
      const isNearest = nearestStoreId === store.id;

      const marker = L.marker([store.lat, store.lng], {
        icon: createStoreIcon(isSelected, isNearest),
      });

      marker.bindPopup(createStorePopup(store, () => onSelectStore(store.id)), {
        closeButton: false,
        className: "store-popup",
        // The map pans so the popup opens below what covers the top: the search
        // bar, plus the location notice when there's no location
        autoPanPaddingTopLeft: [16, userLocation ? 110 : 200],
        // Leaves the pin showing under its popup
        autoPanPaddingBottomRight: [16, 50],
      });

      marker.on("click", () => {
        onPinClick(store.id);
      });

      marker.addTo(map);
      currentMarkers.set(store.id, marker);
    });
  }, [stores, selectedStoreId, nearestStoreId, userLocation, onPinClick, onSelectStore]);

  // Update user location marker
  useEffect(() => {
    if (!mapRef.current) return;

    const map = mapRef.current;

    // Remove old user marker
    if (userMarkerRef.current) {
      map.removeLayer(userMarkerRef.current);
      userMarkerRef.current = null;
    }

    // Add new user marker
    if (userLocation) {
      const marker = L.marker([userLocation.lat, userLocation.lng], {
        icon: createUserIcon(),
        zIndexOffset: 1000,
      });
      marker.addTo(map);
      userMarkerRef.current = marker;
    }
  }, [userLocation]);

  // Open popup for selected store
  useEffect(() => {
    if (!selectedStoreId) return;
    const marker = markersRef.current.get(selectedStoreId);
    if (marker) {
      // The list has only just opened, and the popup's pan has to allow for it
      mapRef.current?.invalidateSize({ pan: false });
      marker.openPopup();
    }
  }, [selectedStoreId]);

  return (
    <>
      <style>{`
        .leaflet-container {
          background: #f5f5f0;
          container-type: size;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }
        
        .leaflet-control-attribution {
          font-size: 9px !important;
          background: rgba(255, 255, 255, 0.8) !important;
          transition: opacity 0.4s, visibility 0.4s;
        }

        .leaflet-control-attribution.oa-credit-done {
          opacity: 0;
          visibility: hidden;
        }
        
        /* Style zoom controls */
        .leaflet-control-zoom {
          background: rgba(255, 255, 255, 0.95) !important;
          border: none !important;
          border-radius: 12px !important;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1) !important;
          overflow: hidden;
        }
        
        .leaflet-control-zoom a {
          width: 36px !important;
          height: 36px !important;
          line-height: 36px !important;
          font-size: 18px !important;
          color: #666 !important;
          background-color: transparent !important;
          border: none !important;
        }
        
        .leaflet-control-zoom a:first-child {
          border-bottom: 1px solid #e0e0e0 !important;
        }
        
        .leaflet-control-zoom a:hover {
          background-color: #f9f9f9 !important;
          color: #333 !important;
        }
        
        /* Sit above the re-center button, and line up with it */
        .leaflet-bottom.leaflet-right .leaflet-control-zoom {
          margin: 0 20px 70px 0;
        }

        /* When the store list leaves only a strip of map, there's no room */
        @container (max-height: 280px) {
          .leaflet-control-zoom {
            display: none;
          }
        }

        /* Remove default leaflet styles */
        .leaflet-control-container {
          font-size: 14px;
        }
      `}</style>
      <div
        ref={mapContainerRef}
        className="w-full h-full"
        style={{ background: "#f5f5f0" }}
      />
    </>
  );
}
