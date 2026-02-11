"use client";

import Image from "next/image";
import { useState, useEffect } from "react";
import { getPlaceholderImage } from "@/lib/imageOptimization";

interface OptimizedImageProps
  extends Omit<React.ComponentProps<typeof Image>, "src" | "onError"> {
  src?: string | null;
  fallbackSrc?: string;
  timeoutMs?: number;
  onError?: (error: Error) => void;
}

/**
 * Image component with timeout handling and fallback
 * Automatically shows placeholder if upstream server times out
 */
export function OptimizedImage({
  src,
  fallbackSrc,
  timeoutMs = 3000,
  onError,
  ...props
}: OptimizedImageProps) {
  const [imageSrc, setImageSrc] = useState<string | null>(src || null);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    if (!src) {
      setImageSrc(fallbackSrc || getPlaceholderImage());
      setLoading(false);
      return;
    }

    // Set up a timeout for the image to load
    let timeoutId: NodeJS.Timeout | null = null;
    let isMounted = true;

    // If we're using Next.js Image Optimization, it should handle this
    // But we add a client-side timeout as backup
    timeoutId = setTimeout(() => {
      if (isMounted && loading) {
        console.warn(`Image load timeout for ${src}, using fallback`);
        setImageSrc(fallbackSrc || getPlaceholderImage());
        setLoading(false);
        setHasError(true);
      }
    }, timeoutMs);

    return () => {
      isMounted = false;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [src, fallbackSrc, timeoutMs, loading]);

  const handleError = (error: any) => {
    setHasError(true);
    setImageSrc(fallbackSrc || getPlaceholderImage());
    setLoading(false);

    if (onError) {
      onError(new Error(`Failed to load image: ${src}`));
    }
  };

  const handleLoadingComplete = () => {
    setLoading(false);
  };

  if (!imageSrc) {
    return null;
  }

  return (
    <Image
      {...props}
      src={imageSrc}
      onError={handleError}
      onLoadingComplete={handleLoadingComplete}
    />
  );
}

interface ImageWithFallbackProps extends OptimizedImageProps {
  // Additional props specific to fallback handling
}

/**
 * Simpler image component for cases where only fallback is needed
 */
export function ImageWithFallback({
  src,
  fallbackSrc,
  ...props
}: ImageWithFallbackProps) {
  const [imgSrc, setImgSrc] = useState(src || fallbackSrc);

  return (
    <Image
      {...props}
      src={imgSrc || getPlaceholderImage()}
      onError={() => {
        if (src !== fallbackSrc) {
          setImgSrc(fallbackSrc || getPlaceholderImage());
        }
      }}
    />
  );
}
