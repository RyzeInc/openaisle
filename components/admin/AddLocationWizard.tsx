/**
 * Manual Add Location Wizard
 * 
 * Multi-step form for manually creating store locations.
 * Step 1: Basic info (chain, store name)
 * Step 2: Address details
 * Step 3: Coordinates (optional)
 * Step 4: Review & confirm
 */

"use client";

import React, { useState } from "react";
import { 
  MapPin, 
  Building2, 
  Navigation, 
  CheckCircle,
  X,
  ChevronRight,
  ChevronLeft,
  AlertCircle,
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

interface AddLocationWizardProps {
  onAdd: (location: LocationData) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

export function AddLocationWizard({ onAdd, onCancel, isLoading = false }: AddLocationWizardProps) {
  const [step, setStep] = useState(1);
  const [data, setData] = useState<LocationData>({
    chainName: "",
    storeName: "",
    street: "",
    city: "",
    state: "",
    zipCode: "",
  });
  const [error, setError] = useState<string | null>(null);

  const updateData = (key: keyof LocationData, value: any) => {
    setData(prev => ({ ...prev, [key]: value }));
    setError(null);
  };

  const validateStep = (stepNum: number): boolean => {
    switch (stepNum) {
      case 1:
        if (!data.chainName.trim()) {
          setError("Chain name is required");
          return false;
        }
        if (!data.storeName.trim()) {
          setError("Store name is required");
          return false;
        }
        return true;
      case 2:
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
        return true;
      case 3:
        // Coordinates are required for location functionality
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
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleSubmit = async () => {
    if (!validateStep(4)) return;
    
    try {
      await onAdd(data);
      // Reset on success - parent will close wizard
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add location");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-zinc-950 border border-white/10 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-zinc-950 border-b border-white/10 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-orange-500/20 flex items-center justify-center">
              <MapPin className="size-5 text-orange-400" />
            </div>
            <div>
              <h2 className="font-bold text-white">Add Location</h2>
              <p className="text-xs text-zinc-500">Step {step} of 4</p>
            </div>
          </div>
          <button
            onClick={onCancel}
            disabled={isLoading}
            className="p-2 hover:bg-white/10 rounded-lg transition-colors disabled:opacity-50"
          >
            <X className="size-5 text-zinc-400" />
          </button>
        </div>

        {/* Progress bar */}
        <div className="h-1 bg-white/5">
          <div 
            className="h-full bg-gradient-to-r from-orange-500 to-orange-600 transition-all duration-300"
            style={{ width: `${(step / 4) * 100}%` }}
          />
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Error message */}
          {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg flex items-gap-2">
              <AlertCircle className="size-5 text-red-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-300">{error}</p>
            </div>
          )}

          {/* Step 1: Basic Info */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Chain Name *
                </label>
                <input
                  type="text"
                  value={data.chainName}
                  onChange={(e) => updateData("chainName", e.target.value)}
                  placeholder="e.g., Publix, Walmart, Whole Foods"
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/20"
                />
                <p className="mt-1 text-xs text-zinc-500">The grocery store chain or name</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Store Display Name *
                </label>
                <input
                  type="text"
                  value={data.storeName}
                  onChange={(e) => updateData("storeName", e.target.value)}
                  placeholder="e.g., Publix #123, Walmart Supercenter"
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/20"
                />
                <p className="mt-1 text-xs text-zinc-500">Unique identifier for this specific store location</p>
              </div>
            </div>
          )}

          {/* Step 2: Address */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Street Address *
                </label>
                <input
                  type="text"
                  value={data.street}
                  onChange={(e) => updateData("street", e.target.value)}
                  placeholder="e.g., 123 Main Street"
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-300 mb-2">
                    City *
                  </label>
                  <input
                    type="text"
                    value={data.city}
                    onChange={(e) => updateData("city", e.target.value)}
                    placeholder="e.g., Miami"
                    className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/20"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-zinc-300 mb-2">
                    State *
                  </label>
                  <input
                    type="text"
                    value={data.state}
                    onChange={(e) => updateData("state", e.target.value.toUpperCase())}
                    placeholder="e.g., FL"
                    maxLength={2}
                    className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/20 uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  ZIP Code *
                </label>
                <input
                  type="text"
                  value={data.zipCode}
                  onChange={(e) => updateData("zipCode", e.target.value)}
                  placeholder="e.g., 33139"
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/20"
                />
              </div>
            </div>
          )}

          {/* Step 3: Coordinates */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="p-4 bg-white/5 rounded-lg border border-white/10">
                <p className="text-xs text-zinc-400 mb-3">
                  <span className="text-orange-400 font-medium">Required:</span> Add precise GPS coordinates. Right-click a location on Google Maps and select the coordinates to copy them.
                </p>
                <a 
                  href="https://www.google.com/maps" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs text-orange-400 hover:text-orange-300"
                >
                  Find coordinates on Google Maps →
                </a>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-300 mb-2">
                    Latitude
                  </label>
                  <input
                    type="number"
                    value={data.lat ?? ""}
                    onChange={(e) => updateData("lat", e.target.value ? parseFloat(e.target.value) : undefined)}
                    placeholder="e.g., 25.7617"
                    step="0.00001"
                    min="-90"
                    max="90"
                    className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/20"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-zinc-300 mb-2">
                    Longitude
                  </label>
                  <input
                    type="number"
                    value={data.lng ?? ""}
                    onChange={(e) => updateData("lng", e.target.value ? parseFloat(e.target.value) : undefined)}
                    placeholder="e.g., -80.1918"
                    step="0.00001"
                    min="-180"
                    max="180"
                    className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/20"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Review */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="p-4 bg-white/5 rounded-lg border border-white/10 space-y-3">
                <div>
                  <p className="text-xs text-zinc-500 uppercase tracking-wide">Chain</p>
                  <p className="text-white font-medium">{data.chainName}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500 uppercase tracking-wide">Store Name</p>
                  <p className="text-white font-medium">{data.storeName}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500 uppercase tracking-wide">Address</p>
                  <p className="text-white font-medium">
                    {data.street}, {data.city}, {data.state} {data.zipCode}
                  </p>
                </div>
                {(data.lat || data.lng) && (
                  <div>
                    <p className="text-xs text-zinc-500 uppercase tracking-wide">Coordinates</p>
                    <p className="text-white font-medium font-mono text-sm">
                      {data.lat?.toFixed(6)}, {data.lng?.toFixed(6)}
                    </p>
                  </div>
                )}
              </div>

              <div className="p-3 bg-green-500/10 border border-green-500/30 rounded-lg flex items-start gap-2">
                <CheckCircle className="size-5 text-green-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-green-300">Ready to add location. Click “Confirm” below to proceed.</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer - Navigation */}
        <div className="sticky bottom-0 bg-zinc-950 border-t border-white/10 px-6 py-4 flex items-center justify-between gap-3">
          <button
            onClick={handleBack}
            disabled={step === 1 || isLoading}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="size-4" />
            Back
          </button>

          <div className="flex gap-2 flex-1">
            <button
              onClick={onCancel}
              disabled={isLoading}
              className="flex-1 px-4 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white transition-colors disabled:opacity-50"
            >
              Cancel
            </button>

            {step < 4 ? (
              <button
                onClick={handleNext}
                disabled={isLoading}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-white font-medium transition-all disabled:opacity-50"
              >
                Next
                <ChevronRight className="size-4" />
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={isLoading}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 text-white font-medium transition-all disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Adding...
                  </>
                ) : (
                  <>
                    <CheckCircle className="size-4" />
                    Confirm
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
