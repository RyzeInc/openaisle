"use client";

import * as React from "react";
import { reportProblem } from "@/lib/reportProblem";
import { TimeoutError, withTimeout } from "@/lib/withTimeout";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { preparePhoto, readPackage, storePhoto } from "@/lib/productPhoto";
import { 
  ArrowLeft, 
  Camera, 
  Upload, 
  X, 
  Loader2, 
  AlertCircle,
  Check
} from "lucide-react";

// ============================================
// TYPES
// ============================================

export interface ManualProductEntryProps {
  barcode: string;
  onSubmit: (product: {
    id: string;
    upc: string;
    name: string;
    brand?: string;
    sizeText?: string;
    imageUrl?: string;
    source: "database";
  }) => void;
  onCancel: () => void;
  /** Details read off the shelf tag or package. May arrive after opening. */
  suggestion?: { name?: string; brand?: string; sizeText?: string } | null;
  /** A photo already taken of the package. */
  initialPhoto?: File | null;
  ownerKey?: string;
  className?: string;
}

// ============================================
// COMPONENT
// ============================================

export function ManualProductEntry({
  barcode,
  onSubmit,
  onCancel,
  suggestion,
  initialPhoto,
  ownerKey,
  className,
}: ManualProductEntryProps) {
  // Form state
  const [name, setName] = React.useState("");
  const [brand, setBrand] = React.useState("");
  const [sizeText, setSizeText] = React.useState("");

  const [photo, setPhoto] = React.useState<string | null>(null);
  const [isReadingPhoto, setIsReadingPhoto] = React.useState(false);

  // Fill in what's still blank; never overwrite something typed.
  const fillBlanks = React.useCallback((read: { name?: string; brand?: string; sizeText?: string } | null | undefined) => {
    if (!read) return;
    setName((v) => v || read.name || "");
    setBrand((v) => v || read.brand || "");
    setSizeText((v) => v || read.sizeText || "");
  }, []);
  React.useEffect(() => fillBlanks(suggestion), [fillBlanks, suggestion]);

  // Submission state
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitted, setSubmitted] = React.useState(false);
  
  // File input ref
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  
  // Convex mutations
  const generateUploadUrl = useMutation(api.products.generateUploadUrl);
  const submitManualProduct = useMutation(api.products.submitManualProduct);
  
  const addPhoto = React.useCallback(async (file: File) => {
    setError(null);
    setIsReadingPhoto(true);
    try {
      const prepared = await preparePhoto(file);
      setPhoto(prepared);
      fillBlanks(await readPackage(prepared));
    } catch {
      setError("Couldn't open that photo. Try another one.");
    } finally {
      setIsReadingPhoto(false);
    }
  }, [fillBlanks]);

  React.useEffect(() => {
    if (initialPhoto) void addPhoto(initialPhoto);
  }, [addPhoto, initialPhoto]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void addPhoto(file);
  };
  
  // Remove image
  const handleRemoveImage = () => {
    setPhoto(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };
  
  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate required fields
    if (!name.trim()) {
      setError("Product name is required");
      return;
    }
    
    setIsSubmitting(true);
    setError(null);
    
    try {
      let imageStorageId: string | undefined;
      
      // The name matters more: without signal, go on without the photo.
      if (photo) {
        imageStorageId = await withTimeout(generateUploadUrl(), 10_000)
          .then((url) => storePhoto(photo, url))
          .catch((err) => {
            reportProblem("upload-failed", "new product photo", err);
            return undefined;
          });
      }

      const result = await withTimeout(submitManualProduct({
        upc: barcode,
        name: name.trim(),
        brand: brand.trim() || undefined,
        sizeText: sizeText.trim() || undefined,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        imageStorageId: imageStorageId as any,
        submittedBy: ownerKey,
      }), 15_000);
      
      setSubmitted(true);
      
      // Call onSubmit with the product data
      onSubmit({
        id: result.productId,
        upc: barcode,
        // Someone may have added it in the meantime.
        name: result.existing?.name ?? name.trim(),
        brand: result.existing ? result.existing.brand : brand.trim() || undefined,
        sizeText: result.existing ? result.existing.sizeText : sizeText.trim() || undefined,
        imageUrl: photo || undefined,
        source: "database",
      });
      
    } catch (err) {
      console.error("Manual product submission error:", err);
      reportProblem("save-failed", "new product", err);
      setError(err instanceof TimeoutError ? "No signal, so it isn't saved yet. What you typed is still here. Try again." : "Couldn't save it. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  };
  
  // Success state
  if (submitted) {
    return (
      <div className={cn(
        "min-h-screen bg-[#F4EFE6] px-4 py-6 flex flex-col items-center justify-center",
        className
      )}>
        <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center shadow-sm">
          <div className="size-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
            <Check className="size-8 text-green-600" />
          </div>
          <h2 className="text-xl font-semibold text-black mb-2">
            Product added
          </h2>
          <p className="text-sm text-black/60 mb-6">
            Thanks! The next scan will know it.
          </p>
          <p className="text-xs text-black/40">
            On to the price…
          </p>
        </div>
      </div>
    );
  }
  
  return (
    <div className={cn(
      "min-h-screen bg-[#F4EFE6] px-4 py-6 flex flex-col",
      className
    )}>
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <button
          type="button"
          onClick={onCancel}
          className="p-2 -ml-2 rounded-xl hover:bg-black/5 transition-colors"
          aria-label="Go back"
        >
          <ArrowLeft className="size-5 text-black/70" />
        </button>
        <div>
          <h1 className="text-lg font-semibold text-black">Add New Product</h1>
          <p className="text-xs text-black/50">
            UPC: {barcode}
          </p>
        </div>
      </div>
      
      {/* Info Banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 mb-6">
        <div className="flex gap-3">
          <AlertCircle className="size-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-blue-800">
            <p className="font-medium mb-1">New to OpenAisle</p>
            <p className="text-blue-600">
              Name it once and it&apos;s known from then on. A photo of the front fills in most of this.
            </p>
          </div>
        </div>
      </div>
      
      {/* Form */}
      <form onSubmit={handleSubmit} className="flex-1 flex flex-col">
        <div className="space-y-4 flex-1">
          {/* Product Name */}
          <div>
            <label className="block text-sm font-medium text-black/70 mb-1.5">
              Product Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Cheerios Honey Nut Cereal"
              className={cn(
                "w-full px-4 py-3 rounded-xl bg-white border text-black",
                "placeholder:text-black/40",
                "focus:outline-none focus:ring-2 focus:ring-black/20",
                "transition-shadow"
              )}
              required
              autoFocus
            />
          </div>
          
          {/* Brand */}
          <div>
            <label className="block text-sm font-medium text-black/70 mb-1.5">
              Brand
            </label>
            <input
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="e.g., General Mills"
              className={cn(
                "w-full px-4 py-3 rounded-xl bg-white border text-black",
                "placeholder:text-black/40",
                "focus:outline-none focus:ring-2 focus:ring-black/20",
                "transition-shadow"
              )}
            />
          </div>
          
          {/* Size */}
          <div>
            <label className="block text-sm font-medium text-black/70 mb-1.5">
              Size / Quantity
            </label>
            <input
              type="text"
              value={sizeText}
              onChange={(e) => setSizeText(e.target.value)}
              placeholder="e.g., 10.8 oz, 12 pack, 1 gallon"
              className={cn(
                "w-full px-4 py-3 rounded-xl bg-white border text-black",
                "placeholder:text-black/40",
                "focus:outline-none focus:ring-2 focus:ring-black/20",
                "transition-shadow"
              )}
            />
          </div>
          
          {/* Product Image */}
          <div>
            <label className="block text-sm font-medium text-black/70 mb-1.5">
              Product Photo
            </label>
            
            {photo ? (
              <div className="relative">
                <Image
                  src={photo}
                  alt="Product preview"
                  width={400}
                  height={300}
                  className="w-full h-48 object-contain bg-white rounded-2xl border"
                />
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="absolute top-2 right-2 p-2 rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors"
                  aria-label="Remove image"
                >
                  <X className="size-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "w-full h-32 rounded-2xl border-2 border-dashed border-black/20",
                  "bg-white hover:bg-black/[0.02] transition-colors",
                  "flex flex-col items-center justify-center gap-2"
                )}
              >
                <div className="size-10 rounded-full bg-black/5 flex items-center justify-center">
                  <Camera className="size-5 text-black/50" />
                </div>
                <span className="text-sm text-black/50">
                  Add a photo and we&apos;ll read the name off it
                </span>
              </button>
            )}
            
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="hidden"
            />
          </div>
        </div>
        
        {isReadingPhoto && (
          <p role="status" className="mt-4 flex items-center gap-2 text-sm text-black/60">
            <Loader2 className="size-4 animate-spin" /> Reading the name off your photo…
          </p>
        )}

        {/* Error message */}
        {error && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-xl">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}
        
        {/* Submit buttons */}
        <div className="mt-6 space-y-3">
          <Button
            type="submit"
            disabled={isSubmitting || !name.trim()}
            className={cn(
              "w-full h-14 rounded-2xl text-base font-medium",
              "bg-black text-white hover:bg-black/90",
              "disabled:bg-black/30 disabled:cursor-not-allowed"
            )}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-5 mr-2 animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                <Upload className="size-5 mr-2" />
                Submit for Review
              </>
            )}
          </Button>
          
          <button
            type="button"
            onClick={onCancel}
            className={cn(
              "w-full h-12 rounded-2xl text-base font-medium",
              "bg-transparent text-black/70 hover:bg-black/5",
              "transition-colors"
            )}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
