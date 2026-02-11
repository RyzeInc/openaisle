"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Camera, ImagePlus, RotateCcw, Check, ScanBarcode, Flashlight, FlashlightOff, X, Scan } from "lucide-react";
import { DocumentDetector, type DocumentBounds, type DetectionResult } from "@/lib/receipt/documentDetection";

interface ReceiptCaptureProps {
  onCapture: (imageDataUrl: string) => void;
  onSwitchToBarcode: () => void;
  /** Store info for the store chip */
  storeName: string;
  chainName?: string;
  /** Called when user taps store chip X to end trip */
  onEndTrip: () => void;
  /** Torch controls */
  torchAvailable?: boolean;
  torchOn?: boolean;
  onToggleTorch?: () => void;
  className?: string;
}

/**
 * ReceiptCapture - Camera interface for capturing receipt images
 * Mirrors the barcode scanner UI/UX with same control positions
 * Features Apple-style auto document detection and capture
 */
export function ReceiptCapture({ 
  onCapture, 
  onSwitchToBarcode,
  storeName,
  chainName,
  onEndTrip,
  torchAvailable = false,
  torchOn = false,
  onToggleTorch,
  className,
}: ReceiptCaptureProps) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = React.useRef<HTMLCanvasElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const detectorRef = React.useRef<DocumentDetector | null>(null);
  const animationFrameRef = React.useRef<number>(0);
  
  const [stream, setStream] = React.useState<MediaStream | null>(null);
  const [capturedImage, setCapturedImage] = React.useState<string | null>(null);
  const [rotation, setRotation] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  
  // Document detection state
  const [autoMode, setAutoMode] = React.useState(true);
  const [detection, setDetection] = React.useState<DetectionResult | null>(null);
  const [isCapturing, setIsCapturing] = React.useState(false);
  
  // Initialize detector
  React.useEffect(() => {
    detectorRef.current = new DocumentDetector();
    return () => {
      detectorRef.current = null;
    };
  }, []);
  
  // Start camera
  const startCamera = React.useCallback(async () => {
    try {
      setError(null);
      
      // Stop existing stream
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment",
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      
      setStream(newStream);
      
      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
      }
    } catch (err) {
      console.error("[ReceiptCapture] Camera error:", err);
      setError("Could not access camera. Please check permissions.");
    }
  }, [stream]);
  
  // Initialize camera on mount
  React.useEffect(() => {
    startCamera();
    
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  
  // Draw document bounds overlay
  const drawBoundsOverlay = React.useCallback((bounds: DocumentBounds | null, stabilityProgress: number) => {
    const canvas = overlayCanvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    
    // Match canvas to video display size
    const rect = video.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
    
    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    if (!bounds) return;
    
    // Scale bounds to display size
    const scaleX = rect.width / video.videoWidth;
    const scaleY = rect.height / video.videoHeight;
    
    const scaledBounds = {
      topLeft: { x: bounds.topLeft.x * scaleX, y: bounds.topLeft.y * scaleY },
      topRight: { x: bounds.topRight.x * scaleX, y: bounds.topRight.y * scaleY },
      bottomRight: { x: bounds.bottomRight.x * scaleX, y: bounds.bottomRight.y * scaleY },
      bottomLeft: { x: bounds.bottomLeft.x * scaleX, y: bounds.bottomLeft.y * scaleY },
    };
    
    // Draw semi-transparent overlay outside bounds
    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Clear the document area (cut out)
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.moveTo(scaledBounds.topLeft.x, scaledBounds.topLeft.y);
    ctx.lineTo(scaledBounds.topRight.x, scaledBounds.topRight.y);
    ctx.lineTo(scaledBounds.bottomRight.x, scaledBounds.bottomRight.y);
    ctx.lineTo(scaledBounds.bottomLeft.x, scaledBounds.bottomLeft.y);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    
    // Draw bounds outline - use white/green like barcode scanner
    const color = stabilityProgress >= 1 
      ? "rgba(74, 222, 128, 1)" // green-400 when stable (matches barcode scanner)
      : `rgba(255, 255, 255, ${0.4 + stabilityProgress * 0.4})`; // White, brightening
    
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    
    ctx.beginPath();
    ctx.moveTo(scaledBounds.topLeft.x, scaledBounds.topLeft.y);
    ctx.lineTo(scaledBounds.topRight.x, scaledBounds.topRight.y);
    ctx.lineTo(scaledBounds.bottomRight.x, scaledBounds.bottomRight.y);
    ctx.lineTo(scaledBounds.bottomLeft.x, scaledBounds.bottomLeft.y);
    ctx.closePath();
    ctx.stroke();
    
    // Draw corner handles
    const handleSize = 20;
    ctx.fillStyle = color;
    
    const corners = [
      scaledBounds.topLeft,
      scaledBounds.topRight,
      scaledBounds.bottomRight,
      scaledBounds.bottomLeft,
    ];
    
    corners.forEach((corner) => {
      ctx.beginPath();
      ctx.arc(corner.x, corner.y, handleSize / 2, 0, Math.PI * 2);
      ctx.fill();
    });
    
  }, []);
  
  // Detection loop
  React.useEffect(() => {
    if (!autoMode || capturedImage || error || isCapturing) {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      return;
    }
    
    const detectFrame = () => {
      const video = videoRef.current;
      const detector = detectorRef.current;
      
      if (!video || !detector || video.readyState < 2) {
        animationFrameRef.current = requestAnimationFrame(detectFrame);
        return;
      }
      
      try {
        const result = detector.detectDocument(video);
        setDetection(result);
        
        // Draw overlay
        drawBoundsOverlay(result.bounds, detector.getStabilityProgress());
        
        // Auto-capture when stable
        if (result.isStable && !isCapturing) {
          setIsCapturing(true);
          // Small delay for visual feedback
          setTimeout(() => {
            captureWithBounds(result.bounds);
          }, 200);
        }
      } catch (err) {
        console.error("[ReceiptCapture] Detection error:", err);
      }
      
      animationFrameRef.current = requestAnimationFrame(detectFrame);
    };
    
    animationFrameRef.current = requestAnimationFrame(detectFrame);
    
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [autoMode, capturedImage, error, isCapturing, drawBoundsOverlay]);
  
  // Capture with detected bounds (crop to document)
  const captureWithBounds = (bounds: DocumentBounds | null) => {
    if (!videoRef.current || !canvasRef.current) {
      setIsCapturing(false);
      return;
    }
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setIsCapturing(false);
      return;
    }
    
    if (bounds) {
      // Calculate bounding box of the quadrilateral
      const minX = Math.min(bounds.topLeft.x, bounds.bottomLeft.x);
      const maxX = Math.max(bounds.topRight.x, bounds.bottomRight.x);
      const minY = Math.min(bounds.topLeft.y, bounds.topRight.y);
      const maxY = Math.max(bounds.bottomLeft.y, bounds.bottomRight.y);
      
      const width = maxX - minX;
      const height = maxY - minY;
      
      // Add small padding
      const pad = Math.min(width, height) * 0.02;
      
      canvas.width = Math.round(width + pad * 2);
      canvas.height = Math.round(height + pad * 2);
      
      ctx.drawImage(
        video,
        Math.max(0, minX - pad),
        Math.max(0, minY - pad),
        width + pad * 2,
        height + pad * 2,
        0,
        0,
        canvas.width,
        canvas.height
      );
    } else {
      // Full frame capture
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0);
    }
    
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    setCapturedImage(dataUrl);
    setRotation(0);
    setIsCapturing(false);
    
    // Clear overlay
    const overlayCanvas = overlayCanvasRef.current;
    if (overlayCanvas) {
      const overlayCtx = overlayCanvas.getContext("2d");
      overlayCtx?.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    }
  };
  
  // Manual capture photo
  const capturePhoto = () => {
    if (detection?.bounds) {
      captureWithBounds(detection.bounds);
    } else {
      captureWithBounds(null);
    }
  };
  
  // Handle file selection
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setCapturedImage(dataUrl);
      setRotation(0);
    };
    reader.readAsDataURL(file);
  };
  
  // Rotate captured image
  const rotateImage = () => {
    if (!capturedImage || !canvasRef.current) return;
    
    const newRotation = (rotation + 90) % 360;
    setRotation(newRotation);
    
    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current!;
      const ctx = canvas.getContext("2d")!;
      
      if (newRotation === 90 || newRotation === 270) {
        canvas.width = img.height;
        canvas.height = img.width;
      } else {
        canvas.width = img.width;
        canvas.height = img.height;
      }
      
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((newRotation * Math.PI) / 180);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
      
      setCapturedImage(canvas.toDataURL("image/jpeg", 0.9));
    };
    img.src = capturedImage;
  };
  
  // Confirm and submit
  const confirmCapture = () => {
    if (capturedImage) {
      onCapture(capturedImage);
    }
  };
  
  // Retake photo
  const retake = () => {
    setCapturedImage(null);
    setRotation(0);
    setIsCapturing(false);
    detectorRef.current?.reset();
  };
  
  // Get status message
  const getStatusMessage = () => {
    if (capturedImage) return "Review your capture";
    if (isCapturing) return "Capturing...";
    if (!autoMode) return "Position receipt and tap to capture";
    if (detection?.detected) {
      if (detection.isStable) return "Hold steady...";
      const progress = Math.round((detectorRef.current?.getStabilityProgress() || 0) * 100);
      return `Document detected • ${progress}%`;
    }
    return "Position receipt in frame";
  };
  
  return (
    <div className={cn("relative h-full w-full bg-black overflow-hidden", className)}>
      {/* Hidden canvas for image processing */}
      <canvas ref={canvasRef} className="hidden" />
      
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelect}
        className="hidden"
      />
      
      {/* Fullscreen camera/preview */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={cn(
          "absolute inset-0 w-full h-full object-cover",
          (capturedImage || error) && "hidden"
        )}
      />
      
      {/* Document detection overlay */}
      {!capturedImage && !error && (
        <canvas
          ref={overlayCanvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />
      )}
      
      {/* Captured image preview */}
      {capturedImage && (
        <div className="absolute inset-0 flex items-center justify-center">
          <img
            src={capturedImage}
            alt="Captured receipt"
            className="max-w-full max-h-full object-contain"
          />
        </div>
      )}
      
      {/* Error state */}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-4">
          <div className="size-20 rounded-full bg-white/10 flex items-center justify-center">
            <Camera className="size-10 text-white/40" />
          </div>
          <p className="text-center text-white/70 text-sm">{error}</p>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-5 py-2.5 rounded-xl bg-white/10 text-white text-sm font-medium backdrop-blur-sm border border-white/20 hover:bg-white/20 transition-colors"
          >
            Select from Gallery
          </button>
        </div>
      )}
      
      {/* Top overlay - mirrors barcode scanner layout EXACTLY */}
      <div className="absolute top-0 inset-x-0 flex items-start justify-between px-4 py-3 pointer-events-none">
        {/* Left side - Store chip (same as barcode scanner) */}
        <div className="flex flex-col gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onEndTrip}
            className="bg-black/60 backdrop-blur-sm rounded-xl px-3 py-2 flex items-center gap-2 hover:bg-black/70 transition-colors"
          >
            <span className="text-sm font-semibold">{chainName || storeName || "Store"}</span>
            <X className="size-3.5 text-white/60" />
          </button>
        </div>

        {/* Right side - control buttons (mirror barcode scanner) */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {/* Barcode scanner toggle (replaces Receipt button in barcode mode) */}
          <button
            type="button"
            onClick={onSwitchToBarcode}
            className="p-2 rounded-xl bg-black/50 backdrop-blur-sm border border-white/20 hover:bg-white/10 transition-colors"
            aria-label="Switch to barcode scanner"
            title="Switch to barcode scanner"
          >
            <ScanBarcode className="size-5 text-white/70" />
          </button>

          {/* Auto mode toggle */}
          {!capturedImage && (
            <button
              type="button"
              onClick={() => {
                setAutoMode(!autoMode);
                detectorRef.current?.reset();
              }}
              className={cn(
                "p-2 rounded-xl backdrop-blur-sm border transition-colors",
                autoMode 
                  ? "bg-green-500/20 border-green-400/50 hover:bg-green-500/30" 
                  : "bg-black/50 border-white/20 hover:bg-white/10"
              )}
              aria-label={autoMode ? "Disable auto-capture" : "Enable auto-capture"}
              title={autoMode ? "Auto mode ON" : "Auto mode OFF"}
            >
              <Scan className={cn("size-5", autoMode ? "text-green-400" : "text-white/70")} />
            </button>
          )}

          {/* Gallery button */}
          {!capturedImage && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2 rounded-xl bg-black/50 backdrop-blur-sm border border-white/20 hover:bg-white/10 transition-colors"
              aria-label="Select from gallery"
              title="Select from gallery"
            >
              <ImagePlus className="size-5 text-white/70" />
            </button>
          )}
          
          {/* Rotate button (when image captured) */}
          {capturedImage && (
            <button
              type="button"
              onClick={rotateImage}
              className="p-2 rounded-xl bg-black/50 backdrop-blur-sm border border-white/20 hover:bg-white/10 transition-colors"
              aria-label="Rotate image"
              title="Rotate image"
            >
              <RotateCcw className="size-5 text-white/70" />
            </button>
          )}

          {/* Torch button - EXACT same styling as barcode scanner */}
          {torchAvailable && (
            <button
              type="button"
              onClick={onToggleTorch}
              className="p-2 rounded-xl bg-black/70 backdrop-blur-sm border border-white/30 hover:bg-white/10 transition-colors"
              aria-label="Toggle flashlight"
            >
              {torchOn ? <Flashlight className="size-5 text-yellow-400" /> : <FlashlightOff className="size-5" />}
            </button>
          )}
        </div>
      </div>

      {/* Status message - matches barcode scanner style EXACTLY */}
      <div className="absolute inset-x-0 top-24 px-4 flex flex-col items-center pointer-events-none">
        <span className="text-xs uppercase tracking-wider text-white/90 bg-black/60 backdrop-blur-sm px-4 py-1.5 rounded-full mb-3 font-medium">
          Receipt Scan{autoMode && !capturedImage ? " • Auto" : ""}
        </span>
        <p className="text-sm text-white/80 text-center bg-black/50 backdrop-blur-sm px-4 py-2 rounded-2xl max-w-xs">
          {getStatusMessage()}
        </p>
      </div>

      {/* Stability progress indicator */}
      {autoMode && detection?.detected && !detection.isStable && !capturedImage && (
        <div className="absolute inset-x-0 bottom-36 flex justify-center pointer-events-none">
          <div className="w-32 h-1.5 bg-white/20 rounded-full overflow-hidden">
            <div 
              className="h-full bg-green-400 transition-all duration-150 ease-out rounded-full"
              style={{ width: `${(detectorRef.current?.getStabilityProgress() || 0) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Central framing guide (only when no document detected in auto mode, or manual mode) */}
      {!capturedImage && !error && (!autoMode || !detection?.detected) && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-[80%] max-w-[320px] aspect-[3/4] relative rounded-2xl border-2 border-green-400">
            {/* Corner accents like barcode scanner */}
          </div>
        </div>
      )}

      {/* Bottom controls */}
      <div className="absolute bottom-0 inset-x-0 p-6 pb-10 flex items-center justify-center">
        {capturedImage ? (
          <div className="flex items-center gap-8">
            <button
              onClick={retake}
              className="flex flex-col items-center gap-2"
            >
              <div className="p-3 rounded-xl bg-black/50 backdrop-blur-sm border border-white/20 hover:bg-white/10 transition-colors">
                <RotateCcw className="size-6 text-white" />
              </div>
              <span className="text-xs text-white/70">Retake</span>
            </button>
            
            <button
              onClick={confirmCapture}
              className="flex flex-col items-center gap-2"
            >
              <div className="p-5 rounded-full bg-white hover:bg-white/90 transition-colors shadow-lg active:scale-95">
                <Check className="size-8 text-black" />
              </div>
              <span className="text-xs text-white/70">Use Photo</span>
            </button>
          </div>
        ) : !error && (
          <button
            onClick={capturePhoto}
            disabled={isCapturing}
            className="group"
          >
            <div className={cn(
              "size-20 rounded-full border-4 border-white flex items-center justify-center transition-all",
              isCapturing 
                ? "bg-green-500/30" 
                : "bg-white/10 group-hover:bg-white/20 group-active:scale-95"
            )}>
              <div className={cn(
                "size-14 rounded-full transition-colors",
                isCapturing ? "bg-green-400" : "bg-white group-active:bg-white/80"
              )} />
            </div>
          </button>
        )}
      </div>
    </div>
  );
}
