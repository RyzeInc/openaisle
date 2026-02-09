'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { 
  X, 
  RotateCcw, 
  Loader2, 
  Check, 
  ChevronDown, 
  ChevronUp,
  ImageIcon,
  Flashlight,
  FlashlightOff,
  Camera,
  Edit2,
  Trash2,
} from 'lucide-react';
import { 
  recordReceiptTrainingData, 
  createReceiptTrainingRecord,
  type ExtractedReceiptData 
} from '@/lib/training/recordReceiptTraining';

// ============== Types ==============

interface ExtractedLineItem {
  description: string;
  quantity: number;
  unitPrice: number; // in cents
  totalPrice: number; // in cents
  category?: string;
  barcode?: string;
  // Matched product data
  matchedProduct?: {
    upc: string;
    name: string;
    brand?: string;
    imageUrl?: string;
    confidence: number;
  };
}

interface ExtractedTotals {
  subtotal: number;
  tax?: number;
  discount?: number;
  total: number;
}

interface ExtractedStoreInfo {
  name?: string;
  address?: string;
  date?: string;
  time?: string;
  receiptNumber?: string;
}

interface ProcessedReceiptData {
  success: boolean;
  products: ExtractedLineItem[];
  totals?: ExtractedTotals;
  storeInfo?: ExtractedStoreInfo;
  confidence: number;
  extractedData?: ExtractedReceiptData;
  error?: string;
  rawText?: string;
}

type ReceiptPhase = 'scanning' | 'processing' | 'confirm';

interface ReceiptScanModeProps {
  storeId: string;
  storeName: string;
  onBack: () => void;
  onReceiptSaved?: (data: ProcessedReceiptData) => void;
}

// ============== Component ==============

export const ReceiptScanMode: React.FC<ReceiptScanModeProps> = ({
  storeId,
  storeName,
  onBack,
  onReceiptSaved,
}) => {
  // Phase state
  const [phase, setPhase] = useState<ReceiptPhase>('scanning');
  
  // Camera state
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoTrackRef = useRef<MediaStreamTrack | null>(null);
  
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  
  // Processing state
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [processedData, setProcessedData] = useState<ProcessedReceiptData | null>(null);
  const [processingError, setProcessingError] = useState<string | null>(null);
  
  // Confirmation state - editable items
  const [editableItems, setEditableItems] = useState<ExtractedLineItem[]>([]);
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set());
  const [isSaving, setIsSaving] = useState(false);

  // ============== Camera Management ==============
  
  const initializeCamera = useCallback(async () => {
    try {
      setCameraError(null);
      
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      const videoTrack = stream.getVideoTracks()[0];
      videoTrackRef.current = videoTrack;

      // Check torch capability
      const capabilities = videoTrack.getCapabilities?.();
      if (capabilities && 'torch' in capabilities) {
        setTorchAvailable(true);
      }
    } catch (err) {
      console.error('Camera initialization error:', err);
      setCameraError('Failed to access camera. Please check permissions.');
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (videoRef.current?.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
      tracks.forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    videoTrackRef.current = null;
    setTorchOn(false);
  }, []);

  const toggleTorch = useCallback(async () => {
    if (!videoTrackRef.current) return;
    try {
      const newState = !torchOn;
      await videoTrackRef.current.applyConstraints({
        // @ts-expect-error torch is valid but not in TypeScript types
        advanced: [{ torch: newState }],
      });
      setTorchOn(newState);
    } catch (err) {
      console.error('Torch toggle failed:', err);
    }
  }, [torchOn]);

  // Initialize camera on mount
  useEffect(() => {
    if (phase === 'scanning') {
      initializeCamera();
    }
    return () => {
      stopCamera();
    };
  }, [phase, initializeCamera, stopCamera]);

  // ============== Image Capture ==============

  const capturePhoto = useCallback(async () => {
    if (!canvasRef.current || !videoRef.current) return;

    try {
      setIsCapturing(true);
      const ctx = canvasRef.current.getContext('2d');
      if (!ctx) return;

      // Use full video resolution
      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;
      ctx.drawImage(videoRef.current, 0, 0);

      const imageData = canvasRef.current.toDataURL('image/jpeg', 0.9);
      setCapturedImage(imageData);
      
      // Stop camera and move to processing
      stopCamera();
      setPhase('processing');
      
      // Process the receipt
      await processReceipt(imageData);
    } catch (err) {
      console.error('Capture error:', err);
      setCameraError('Failed to capture photo. Please try again.');
    } finally {
      setIsCapturing(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopCamera]);

  const handleFileUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setIsCapturing(true);
      const reader = new FileReader();
      
      reader.onload = async (e) => {
        const imageData = e.target?.result as string;
        setCapturedImage(imageData);
        stopCamera();
        setPhase('processing');
        await processReceipt(imageData);
      };
      
      reader.readAsDataURL(file);
    } catch (err) {
      console.error('File upload error:', err);
      setCameraError('Failed to process file. Please try again.');
    } finally {
      setIsCapturing(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopCamera]);

  // ============== Receipt Processing ==============

  const processReceipt = async (imageData: string) => {
    try {
      setProcessingError(null);
      
      const response = await fetch('/api/receipt/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: imageData,
          storeId,
          source: 'camera',
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to process receipt');
      }

      const result: ProcessedReceiptData = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || 'Receipt processing failed');
      }

      setProcessedData(result);
      setEditableItems(result.products || []);
      setPhase('confirm');
    } catch (err) {
      console.error('Receipt processing error:', err);
      setProcessingError(err instanceof Error ? err.message : 'Failed to process receipt');
    }
  };

  // ============== Confirmation Actions ==============

  const retryCapture = useCallback(() => {
    setCapturedImage(null);
    setProcessedData(null);
    setProcessingError(null);
    setEditableItems([]);
    setPhase('scanning');
  }, []);

  const toggleItemExpanded = (index: number) => {
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const removeItem = (index: number) => {
    setEditableItems((prev) => prev.filter((_, i) => i !== index));
  };

  const saveReceipt = async () => {
    if (!processedData || !capturedImage) return;

    try {
      setIsSaving(true);

      // Record training data
      const trainingRecord = createReceiptTrainingRecord({
        image: capturedImage,
        extractedData: {
          lineItems: editableItems.map((item) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            totalPrice: item.totalPrice,
            category: item.category,
            barcode: item.matchedProduct?.upc || item.barcode,
          })),
          subtotal: processedData.totals?.subtotal || 0,
          tax: processedData.totals?.tax,
          discount: processedData.totals?.discount,
          total: processedData.totals?.total || 0,
          confidence: processedData.confidence,
          extractionModel: 'claude-3.5-sonnet',
          storeName: processedData.storeInfo?.name,
          storeAddress: processedData.storeInfo?.address,
          receiptDate: processedData.storeInfo?.date,
          receiptTime: processedData.storeInfo?.time,
          receiptNumber: processedData.storeInfo?.receiptNumber,
        },
        storeId,
      });

      await recordReceiptTrainingData(trainingRecord);

      // Callback with saved data
      if (onReceiptSaved) {
        onReceiptSaved({
          ...processedData,
          products: editableItems,
        });
      }

      // Go back to barcode scanning
      onBack();
    } catch (err) {
      console.error('Failed to save receipt:', err);
      setProcessingError('Failed to save receipt. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  // ============== Render Helpers ==============

  const formatPrice = (cents: number) => {
    return `$${(cents / 100).toFixed(2)}`;
  };

  // ============== Render ==============

  return (
    <main className="h-screen w-screen overflow-hidden bg-black text-white relative">
      {/* Hidden elements */}
      <canvas ref={canvasRef} className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* ========== SCANNING PHASE ========== */}
      {phase === 'scanning' && (
        <>
          {/* Fullscreen camera */}
          <video
            ref={videoRef}
            className="absolute inset-0 w-full h-full object-cover bg-black"
            autoPlay
            muted
            playsInline
          />

          {/* Camera error overlay */}
          {cameraError && (
            <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-20 p-6">
              <div className="bg-red-500/20 backdrop-blur-lg rounded-2xl p-6 max-w-sm text-center">
                <p className="text-white mb-4">{cameraError}</p>
                <button
                  type="button"
                  onClick={initializeCamera}
                  className="px-4 py-2 bg-white/20 rounded-xl hover:bg-white/30 transition-colors"
                >
                  Try Again
                </button>
              </div>
            </div>
          )}

          {/* Top overlay */}
          <div className="absolute top-0 inset-x-0 flex items-start justify-between px-4 py-3 pointer-events-none">
            <div className="flex flex-col gap-2 pointer-events-auto">
              {/* Store chip with back option */}
              <button
                type="button"
                onClick={onBack}
                className="bg-black/60 backdrop-blur-sm rounded-xl px-3 py-2 flex items-center gap-2 hover:bg-black/70 transition-colors"
              >
                <span className="text-sm font-semibold">{storeName}</span>
                <X className="size-3.5 text-white/60" />
              </button>
            </div>

            <div className="flex items-center gap-2 pointer-events-auto">
              {/* Gallery/upload button */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2 rounded-xl bg-black/50 backdrop-blur-sm border border-white/20 hover:bg-white/10 transition-colors"
                aria-label="Upload receipt image"
              >
                <ImageIcon className="size-5 text-white/70" />
              </button>

              {/* Torch button */}
              {torchAvailable && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  className="p-2 rounded-xl bg-black/70 backdrop-blur-sm border border-white/30 hover:bg-white/10 transition-colors"
                  aria-label="Toggle flashlight"
                >
                  {torchOn ? (
                    <Flashlight className="size-5 text-yellow-400" />
                  ) : (
                    <FlashlightOff className="size-5" />
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Frame label */}
          <div className="absolute inset-x-0 top-24 px-4 flex flex-col items-center pointer-events-none">
            <span className="text-xs uppercase tracking-wider text-white/90 bg-black/60 backdrop-blur-sm px-4 py-1.5 rounded-full mb-3 font-medium">
              RECEIPT
            </span>
            <p className="text-sm text-white/80 text-center bg-black/50 backdrop-blur-sm px-4 py-2 rounded-2xl max-w-xs">
              Position receipt within the frame and hold steady
            </p>
          </div>

          {/* Receipt framing guide */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-[85%] h-[70%] max-w-md border-2 border-white/40 rounded-2xl relative">
              {/* Corner accents */}
              <div className="absolute -top-1 -left-1 w-8 h-8 border-t-4 border-l-4 border-green-400 rounded-tl-xl" />
              <div className="absolute -top-1 -right-1 w-8 h-8 border-t-4 border-r-4 border-green-400 rounded-tr-xl" />
              <div className="absolute -bottom-1 -left-1 w-8 h-8 border-b-4 border-l-4 border-green-400 rounded-bl-xl" />
              <div className="absolute -bottom-1 -right-1 w-8 h-8 border-b-4 border-r-4 border-green-400 rounded-br-xl" />
            </div>
          </div>

          {/* Capture button */}
          <div className="absolute bottom-8 inset-x-0 flex justify-center pointer-events-none">
            <button
              type="button"
              onClick={capturePhoto}
              disabled={isCapturing || !!cameraError}
              className={`pointer-events-auto w-20 h-20 rounded-full border-4 border-white flex items-center justify-center transition-all ${
                isCapturing
                  ? 'bg-blue-500/80 scale-95'
                  : 'bg-white/20 hover:bg-white/30 active:scale-95 active:bg-blue-500/60'
              }`}
              aria-label="Capture receipt"
            >
              {isCapturing ? (
                <Loader2 className="size-8 text-white animate-spin" />
              ) : (
                <Camera className="size-8 text-white" />
              )}
            </button>
          </div>
        </>
      )}

      {/* ========== PROCESSING PHASE ========== */}
      {phase === 'processing' && (
        <div className="absolute inset-0 bg-black flex flex-col items-center justify-center">
          {/* Show captured image in background */}
          {capturedImage && (
            <div className="absolute inset-0 opacity-30">
              <Image
                src={capturedImage}
                alt="Captured receipt"
                fill
                className="object-contain"
              />
            </div>
          )}

          {/* Processing overlay */}
          <div className="relative z-10 bg-white/10 backdrop-blur-lg rounded-3xl p-8 flex flex-col items-center gap-4 max-w-sm mx-4">
            {processingError ? (
              <>
                <div className="w-16 h-16 rounded-full bg-red-500/20 flex items-center justify-center">
                  <X className="size-8 text-red-400" />
                </div>
                <div className="text-center">
                  <p className="text-white font-medium">Processing Failed</p>
                  <p className="text-white/60 text-sm mt-1">{processingError}</p>
                </div>
                <div className="flex gap-3 mt-2">
                  <button
                    type="button"
                    onClick={retryCapture}
                    className="px-4 py-2 bg-white/20 rounded-xl hover:bg-white/30 transition-colors flex items-center gap-2"
                  >
                    <RotateCcw className="size-4" />
                    Retry
                  </button>
                  <button
                    type="button"
                    onClick={onBack}
                    className="px-4 py-2 bg-white/10 rounded-xl hover:bg-white/20 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </>
            ) : (
              <>
                <Loader2 className="size-12 text-white animate-spin" />
                <div className="text-center">
                  <p className="text-white font-medium">Processing Receipt...</p>
                  <p className="text-white/60 text-sm mt-1">
                    Extracting products and prices
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ========== CONFIRMATION PHASE ========== */}
      {phase === 'confirm' && processedData && (
        <div className="absolute inset-0 bg-zinc-900 flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <button
              type="button"
              onClick={retryCapture}
              className="p-2 rounded-lg hover:bg-white/10 transition-colors"
            >
              <RotateCcw className="size-5 text-white/70" />
            </button>
            <h1 className="text-lg font-semibold">Review Receipt</h1>
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-lg hover:bg-white/10 transition-colors"
            >
              <X className="size-5 text-white/70" />
            </button>
          </div>

          {/* Store info banner */}
          {processedData.storeInfo && (
            <div className="px-4 py-2 bg-white/5 border-b border-white/10">
              <p className="text-sm text-white/60">
                {processedData.storeInfo.name || storeName}
                {processedData.storeInfo.date && ` • ${processedData.storeInfo.date}`}
              </p>
            </div>
          )}

          {/* Scrollable items list */}
          <div className="flex-1 overflow-y-auto">
            <div className="px-4 py-3">
              <p className="text-xs text-white/50 uppercase tracking-wider mb-3">
                {editableItems.length} Items Found
              </p>
              
              {editableItems.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-white/50">No items detected</p>
                  <button
                    type="button"
                    onClick={retryCapture}
                    className="mt-4 px-4 py-2 bg-white/10 rounded-xl hover:bg-white/20 transition-colors"
                  >
                    Try Again
                  </button>
                </div>
              ) : (
                editableItems.map((item, index) => (
                  <div
                    key={index}
                    className="bg-white/5 rounded-xl mb-2 overflow-hidden"
                  >
                    {/* Item summary row */}
                    <div
                      className="flex items-center gap-3 p-3 cursor-pointer"
                      onClick={() => toggleItemExpanded(index)}
                    >
                      {/* Product image or placeholder */}
                      <div className="w-12 h-12 rounded-lg bg-white/10 flex items-center justify-center overflow-hidden flex-shrink-0">
                        {item.matchedProduct?.imageUrl ? (
                          <Image
                            src={item.matchedProduct.imageUrl}
                            alt={item.description}
                            width={48}
                            height={48}
                            className="object-cover"
                          />
                        ) : (
                          <span className="text-2xl">🛒</span>
                        )}
                      </div>

                      {/* Item details */}
                      <div className="flex-1 min-w-0">
                        <p className="text-white font-medium truncate">
                          {item.matchedProduct?.name || item.description}
                        </p>
                        <p className="text-white/50 text-sm">
                          {item.quantity > 1 && `${item.quantity}× `}
                          {formatPrice(item.unitPrice)}
                        </p>
                      </div>

                      {/* Total price */}
                      <div className="text-right flex items-center gap-2">
                        <span className="text-white font-semibold">
                          {formatPrice(item.totalPrice)}
                        </span>
                        {expandedItems.has(index) ? (
                          <ChevronUp className="size-4 text-white/50" />
                        ) : (
                          <ChevronDown className="size-4 text-white/50" />
                        )}
                      </div>
                    </div>

                    {/* Expanded details */}
                    {expandedItems.has(index) && (
                      <div className="px-3 pb-3 pt-0 border-t border-white/10">
                        {/* Match confidence */}
                        {item.matchedProduct && (
                          <div className="flex items-center gap-2 mt-2 mb-3">
                            <div className="h-1.5 flex-1 bg-white/10 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-green-500 rounded-full"
                                style={{
                                  width: `${(item.matchedProduct.confidence * 100).toFixed(0)}%`,
                                }}
                              />
                            </div>
                            <span className="text-xs text-white/50">
                              {(item.matchedProduct.confidence * 100).toFixed(0)}% match
                            </span>
                          </div>
                        )}

                        {/* Category if available */}
                        {item.category && (
                          <p className="text-xs text-white/40 mb-2">
                            Category: {item.category}
                          </p>
                        )}

                        {/* Edit/Delete actions */}
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="flex-1 py-2 px-3 bg-white/10 rounded-lg text-sm flex items-center justify-center gap-2 hover:bg-white/20 transition-colors"
                            onClick={(e) => {
                              e.stopPropagation();
                              // TODO: Open edit modal
                            }}
                          >
                            <Edit2 className="size-4" />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="py-2 px-3 bg-red-500/20 rounded-lg text-red-400 hover:bg-red-500/30 transition-colors"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeItem(index);
                            }}
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Totals section */}
          {processedData.totals && (
            <div className="px-4 py-3 border-t border-white/10 bg-white/5">
              <div className="flex justify-between text-sm text-white/60 mb-1">
                <span>Subtotal</span>
                <span>{formatPrice(processedData.totals.subtotal)}</span>
              </div>
              {processedData.totals.tax !== undefined && processedData.totals.tax > 0 && (
                <div className="flex justify-between text-sm text-white/60 mb-1">
                  <span>Tax</span>
                  <span>{formatPrice(processedData.totals.tax)}</span>
                </div>
              )}
              {processedData.totals.discount !== undefined && processedData.totals.discount > 0 && (
                <div className="flex justify-between text-sm text-green-400 mb-1">
                  <span>Discount</span>
                  <span>-{formatPrice(processedData.totals.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-semibold text-white mt-2 pt-2 border-t border-white/10">
                <span>Total</span>
                <span>{formatPrice(processedData.totals.total)}</span>
              </div>
            </div>
          )}

          {/* Save button */}
          <div className="p-4 border-t border-white/10">
            <button
              type="button"
              onClick={saveReceipt}
              disabled={isSaving || editableItems.length === 0}
              className={`w-full py-4 rounded-2xl font-semibold text-lg flex items-center justify-center gap-2 transition-all ${
                isSaving || editableItems.length === 0
                  ? 'bg-white/10 text-white/50'
                  : 'bg-green-600 text-white hover:bg-green-500 active:scale-[0.98]'
              }`}
            >
              {isSaving ? (
                <>
                  <Loader2 className="size-5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Check className="size-5" />
                  Save {editableItems.length} Items
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </main>
  );
};

export default ReceiptScanMode;
