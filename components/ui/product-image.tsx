"use client";

import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Camera, ImageOff, Loader2, Package } from "lucide-react";

// ============================================
// PRODUCT IMAGE
// ============================================

interface ProductImageProps {
  src?: string | null;
  alt: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "full";
  aspectRatio?: "square" | "portrait" | "landscape";
  priority?: boolean;
  className?: string;
  onLoad?: () => void;
  onError?: () => void;
}

const sizeMap = {
  xs: { container: "size-10", image: 40 },
  sm: { container: "size-14", image: 56 },
  md: { container: "size-20", image: 80 },
  lg: { container: "size-28", image: 112 },
  xl: { container: "size-40", image: 160 },
  full: { container: "w-full", image: 400 },
};

const aspectRatioMap = {
  square: "aspect-square",
  portrait: "aspect-[3/4]",
  landscape: "aspect-[4/3]",
};

/**
 * ProductImage - Optimized product image with loading states
 * 
 * Features:
 * - Lazy loading via Next.js Image
 * - Blur placeholder
 * - Error fallback
 * - Loading skeleton
 */
export function ProductImage({
  src,
  alt,
  size = "md",
  aspectRatio = "square",
  priority = false,
  className,
  onLoad,
  onError,
}: ProductImageProps) {
  const [status, setStatus] = React.useState<"loading" | "loaded" | "error">(
    src ? "loading" : "error"
  );

  const handleLoad = React.useCallback(() => {
    setStatus("loaded");
    onLoad?.();
  }, [onLoad]);

  const handleError = React.useCallback(() => {
    setStatus("error");
    onError?.();
  }, [onError]);

  // Reset status when src changes
  React.useEffect(() => {
    setStatus(src ? "loading" : "error");
  }, [src]);

  const sizeConfig = sizeMap[size];

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl bg-zinc-100 flex items-center justify-center",
        sizeConfig.container,
        aspectRatioMap[aspectRatio],
        className
      )}
    >
      {/* Loading skeleton */}
      {status === "loading" && (
        <div className="absolute inset-0 bg-zinc-200 animate-pulse" />
      )}

      {/* Error fallback */}
      {status === "error" && (
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-100">
          <Package className="size-1/3 text-zinc-300 max-w-[40px]" />
        </div>
      )}

      {/* Actual image */}
      {src && status !== "error" && (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={`${sizeConfig.image}px`}
          className={cn(
            "object-contain transition-opacity duration-300",
            status === "loaded" ? "opacity-100" : "opacity-0"
          )}
          priority={priority}
          onLoad={handleLoad}
          onError={handleError}
        />
      )}
    </div>
  );
}

interface AddablePhotoProps extends Pick<ProductImageProps, "src" | "alt" | "size" | "className"> {
  /** Gets the photo the shopper took or chose. Leave out for a plain image. */
  onAdd?: (file: File) => void;
  adding?: boolean;
}

/**
 * A product's photo. When there isn't one, the empty box is the button to add
 * it: the phone offers its camera or its photo library.
 */
export function AddablePhoto({ src, alt, size = "md", className, onAdd, adding }: AddablePhotoProps) {
  if (src || !onAdd) return <ProductImage src={src} alt={alt} size={size} className={className} />;
  return (
    <label
      // Often inside a row that opens when tapped.
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "relative flex shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-black/25 bg-black/5 text-black/60",
        "focus-within:ring-2 focus-within:ring-[#6c47ff] active:bg-black/10",
        sizeMap[size].container,
        className,
      )}
    >
      {adding ? <Loader2 className="size-5 animate-spin" /> : <Camera className="size-5" />}
      <span aria-hidden className="text-[11px] font-medium leading-none">{adding ? "Adding" : "Add photo"}</span>
      <input
        type="file"
        accept="image/*"
        aria-label={`Add a photo of ${alt || "this product"}`}
        disabled={adding}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // So the same photo can be tried again.
          if (file) onAdd(file);
        }}
        className="sr-only"
      />
    </label>
  );
}

// ============================================
// PRODUCT IMAGE GALLERY
// ============================================

interface ProductImageGalleryProps {
  images: Array<{
    src: string;
    alt: string;
  }>;
  className?: string;
}

/**
 * ProductImageGallery - Swipeable image gallery for product detail
 */
export function ProductImageGallery({
  images,
  className,
}: ProductImageGalleryProps) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [isScrolling, setIsScrolling] = React.useState(false);

  // Update active index on scroll
  const handleScroll = React.useCallback(() => {
    if (!containerRef.current || isScrolling) return;
    
    const scrollLeft = containerRef.current.scrollLeft;
    const width = containerRef.current.clientWidth;
    const newIndex = Math.round(scrollLeft / width);
    
    if (newIndex !== activeIndex && newIndex >= 0 && newIndex < images.length) {
      setActiveIndex(newIndex);
    }
  }, [activeIndex, images.length, isScrolling]);

  // Scroll to image when dot is clicked
  const scrollToIndex = React.useCallback((index: number) => {
    if (!containerRef.current) return;
    
    setIsScrolling(true);
    containerRef.current.scrollTo({
      left: index * containerRef.current.clientWidth,
      behavior: "smooth",
    });
    
    setTimeout(() => {
      setIsScrolling(false);
      setActiveIndex(index);
    }, 300);
  }, []);

  if (images.length === 0) {
    return (
      <div className={cn("aspect-square bg-zinc-100 rounded-2xl flex items-center justify-center", className)}>
        <ImageOff className="size-16 text-zinc-300" />
      </div>
    );
  }

  return (
    <div className={cn("relative", className)}>
      {/* Image container */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {images.map((image, index) => (
          <div
            key={index}
            className="shrink-0 w-full aspect-square snap-center"
          >
            <ProductImage
              src={image.src}
              alt={image.alt}
              size="full"
              priority={index === 0}
              className="rounded-none"
            />
          </div>
        ))}
      </div>

      {/* Pagination dots */}
      {images.length > 1 && (
        <div className="absolute bottom-4 left-0 right-0 flex items-center justify-center gap-1.5">
          {images.map((_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => scrollToIndex(index)}
              className={cn(
                "size-2 rounded-full transition-all",
                index === activeIndex
                  ? "bg-emerald-500 w-4"
                  : "bg-zinc-300 hover:bg-zinc-400"
              )}
              aria-label={`Go to image ${index + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================
// PRODUCT THUMBNAIL
// ============================================

interface ProductThumbnailProps {
  src?: string | null;
  alt: string;
  isActive?: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * ProductThumbnail - Small clickable product image
 */
export function ProductThumbnail({
  src,
  alt,
  isActive = false,
  onClick,
  className,
}: ProductThumbnailProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative shrink-0 size-16 rounded-lg overflow-hidden transition-all",
        isActive
          ? "ring-2 ring-emerald-500 ring-offset-2"
          : "hover:ring-2 hover:ring-zinc-300 hover:ring-offset-1",
        className
      )}
    >
      <ProductImage
        src={src}
        alt={alt}
        size="sm"
        className="w-full h-full rounded-lg"
      />
    </button>
  );
}

// ============================================
// LAZY IMAGE GRID
// ============================================

interface LazyImageGridProps {
  images: Array<{
    src: string;
    alt: string;
    id: string;
  }>;
  columns?: 2 | 3 | 4;
  onImageClick?: (id: string) => void;
  className?: string;
}

/**
 * LazyImageGrid - Grid of lazy-loaded images
 */
export function LazyImageGrid({
  images,
  columns = 3,
  onImageClick,
  className,
}: LazyImageGridProps) {
  const gridCols = {
    2: "grid-cols-2",
    3: "grid-cols-3",
    4: "grid-cols-4",
  };

  return (
    <div className={cn("grid gap-2", gridCols[columns], className)}>
      {images.map((image) => (
        <button
          key={image.id}
          type="button"
          onClick={() => onImageClick?.(image.id)}
          className="relative aspect-square rounded-xl overflow-hidden hover:ring-2 hover:ring-emerald-500 hover:ring-offset-2 transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
        >
          <ProductImage
            src={image.src}
            alt={image.alt}
            size="full"
            className="rounded-xl"
          />
        </button>
      ))}
    </div>
  );
}
