/**
 * Manual Add Location Form
 * 
 * Inline form for manually creating store locations.
 * All fields visible at once for fast data entry.
 * Includes address-to-coordinates lookup via OpenStreetMap Nominatim.
 */

"use client";

import React, { useState } from "react";
import { 
  MapPin, 
  Loader2,
  AlertCircle,
  CheckCircle,
  Search,
  Navigation,
} from "lucide-react";

interface LocationData {
  chainName: string;
  storeName: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  lat?: number;
  lng?: number;
}

interface AddLocationFormProps {
  onAdd: (location: LocationData) => Promise<void>;
  isLoading?: boolean;
}

export function AddLocationForm({ onAdd, isLoading = false }: AddLocationFormProps) {
  const [data, setData] = useState<LocationData>({
    chainName: "",
    storeName: "",
    street: "",
    city: "",
    state: "",
    zipCode: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isLookingUp, setIsLookingUp] = useState(false);

  const updateData = (key: keyof LocationData, value: string | number | undefined) => {
    setData(prev => ({ ...prev, [key]: value }));
    setError(null);
    setSuccess(false);
  };

  // Geocode address using OpenStreetMap Nominatim (free, no API key needed)
  const lookupCoordinates = async () => {
    const address = [data.street, data.city, data.state, data.zipCode].filter(Boolean).join(", ");
    
    if (!address.trim()) {
      setError("Enter an address first to look up coordinates");
      return;
    }

    setIsLookingUp(true);
    setError(null);

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`,
        {
          headers: {
            "User-Agent": "OpenAisle/1.0",
          },
        }
      );

      if (!response.ok) {
        throw new Error("Geocoding service unavailable");
      }

      const results = await response.json();

      if (results.length === 0) {
        setError("Address not found. Try a more specific address or enter coordinates manually.");
        return;
      }

      const { lat, lon } = results[0];
      setData(prev => ({
        ...prev,
        lat: parseFloat(lat),
        lng: parseFloat(lon),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to look up coordinates");
    } finally {
      setIsLookingUp(false);
    }
  };

  const validate = (): boolean => {
    if (!data.chainName.trim()) {
      setError("Chain name is required");
      return false;
    }
    if (!data.storeName.trim()) {
      setError("Store name is required");
      return false;
    }
    if (!data.street.trim()) {
      setError("Street address is required");
      return false;
    }
    if (!data.city.trim()) {
      setError("City is required");
      return false;
    }
    if (!data.state.trim()) {
      setError("State is required");
      return false;
    }
    if (!data.zipCode.trim()) {
      setError("ZIP code is required");
      return false;
    }
    if (data.lat === undefined || data.lat === null) {
      setError("Latitude is required");
      return false;
    }
    if (data.lng === undefined || data.lng === null) {
      setError("Longitude is required");
      return false;
    }
    if (data.lat < -90 || data.lat > 90) {
      setError("Latitude must be between -90 and 90");
      return false;
    }
    if (data.lng < -180 || data.lng > 180) {
      setError("Longitude must be between -180 and 180");
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    
    try {
      await onAdd(data);
      // Reset form on success
      setData({
        chainName: "",
        storeName: "",
        street: "",
        city: "",
        state: "",
        zipCode: "",
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add location");
    }
  };

  const inputClass = "w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/20";
  const labelClass = "block text-xs font-medium text-zinc-400 mb-1";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Store Info Row */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="loc-chain-name" className={labelClass}>Chain Name *</label>
          <input
            id="loc-chain-name"
            type="text"
            value={data.chainName}
            onChange={(e) => updateData("chainName", e.target.value)}
            placeholder="e.g., Publix"
            className={inputClass}
            disabled={isLoading}
          />
        </div>
        <div>
          <label htmlFor="loc-store-name" className={labelClass}>Store Name *</label>
          <input
            id="loc-store-name"
            type="text"
            value={data.storeName}
            onChange={(e) => updateData("storeName", e.target.value)}
            placeholder="e.g., Downtown Miami"
            className={inputClass}
            disabled={isLoading}
          />
        </div>
      </div>

      {/* Address Row */}
      <div>
        <label htmlFor="loc-street" className={labelClass}>Street Address *</label>
        <input
          id="loc-street"
          type="text"
          value={data.street}
          onChange={(e) => updateData("street", e.target.value)}
          placeholder="e.g., 123 Main Street"
          className={inputClass}
          disabled={isLoading}
        />
      </div>

      {/* City/State/Zip Row */}
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label htmlFor="loc-city" className={labelClass}>City *</label>
          <input
            id="loc-city"
            type="text"
            value={data.city}
            onChange={(e) => updateData("city", e.target.value)}
            placeholder="Miami"
            className={inputClass}
            disabled={isLoading}
          />
        </div>
        <div>
          <label htmlFor="loc-state" className={labelClass}>State *</label>
          <input
            id="loc-state"
            type="text"
            value={data.state}
            onChange={(e) => updateData("state", e.target.value.toUpperCase())}
            placeholder="FL"
            maxLength={2}
            className={inputClass}
            disabled={isLoading}
          />
        </div>
        <div>
          <label htmlFor="loc-zip" className={labelClass}>ZIP *</label>
          <input
            id="loc-zip"
            type="text"
            value={data.zipCode}
            onChange={(e) => updateData("zipCode", e.target.value)}
            placeholder="33101"
            className={inputClass}
            disabled={isLoading}
          />
        </div>
      </div>

      {/* Coordinates Section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          {/* A span, not a label: it heads a pair of inputs, so it can't
              legitimately point at just one of them. */}
          <span className={labelClass}>Coordinates *</span>
          <button
            type="button"
            onClick={lookupCoordinates}
            disabled={isLoading || isLookingUp}
            className="flex items-center gap-1.5 text-xs text-orange-400 hover:text-orange-300 disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors"
          >
            {isLookingUp ? (
              <>
                <Loader2 className="size-3 animate-spin" />
                Looking up...
              </>
            ) : (
              <>
                <Search className="size-3" />
                Look up from address
              </>
            )}
          </button>
        </div>
        
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="loc-lat" className="sr-only">Latitude</label>
            <input
              id="loc-lat"
              type="number"
              value={data.lat ?? ""}
              onChange={(e) => updateData("lat", e.target.value ? parseFloat(e.target.value) : undefined)}
              placeholder="Latitude (e.g., 25.7617)"
              step="0.00001"
              className={inputClass}
              disabled={isLoading}
            />
          </div>
          <div>
            <label htmlFor="loc-lng" className="sr-only">Longitude</label>
            <input
              id="loc-lng"
              type="number"
              value={data.lng ?? ""}
              onChange={(e) => updateData("lng", e.target.value ? parseFloat(e.target.value) : undefined)}
              placeholder="Longitude (e.g., -80.1918)"
              step="0.00001"
              className={inputClass}
              disabled={isLoading}
            />
          </div>
        </div>
        
        {/* Coordinates help */}
        {data.lat && data.lng ? (
          <div className="flex items-center gap-2 text-xs text-green-400">
            <Navigation className="size-3" />
            <span>
              Coordinates set: {data.lat.toFixed(5)}, {data.lng.toFixed(5)}
            </span>
            <a
              href={`https://www.google.com/maps?q=${data.lat},${data.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-orange-400 hover:text-orange-300 underline"
            >
              Verify on map
            </a>
          </div>
        ) : (
          <p className="text-xs text-zinc-500">
            Fill in the address above and click “Look up from address”, or enter coordinates manually.
          </p>
        )}
      </div>

      {/* Error/Success Messages */}
      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
          <AlertCircle className="size-4 text-red-400 flex-shrink-0" />
          <p className="text-xs text-red-300">{error}</p>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 p-3 bg-green-500/10 border border-green-500/30 rounded-lg">
          <CheckCircle className="size-4 text-green-400 flex-shrink-0" />
          <p className="text-xs text-green-300">Location added successfully!</p>
        </div>
      )}

      {/* Submit Button */}
      <button
        type="submit"
        disabled={isLoading}
        className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 disabled:from-zinc-600 disabled:to-zinc-700 text-white py-2.5 rounded-xl font-medium text-sm transition-all disabled:cursor-not-allowed"
      >
        {isLoading ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Adding...
          </>
        ) : (
          <>
            <MapPin className="size-4" />
            Add Location
          </>
        )}
      </button>
    </form>
  );
}
