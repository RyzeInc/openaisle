"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { AlertCircle, Camera, FileText, Search, Sparkles, CheckCircle } from "lucide-react";
import type { ProcessingStep } from "@/lib/receipt/types";

interface ReceiptProcessingProps {
  step: ProcessingStep;
  progress: number;
  onCancel?: () => void;
  /** Set when the photo couldn't be read. Says why. */
  error?: string;
  onRetry?: () => void;
  onRetake?: () => void;
  className?: string;
}

const STEP_INFO: Record<ProcessingStep, { label: string; icon: React.ReactNode }> = {
  uploading: { label: "Preparing image", icon: <Camera className="size-5" /> },
  ocr: { label: "Reading text", icon: <FileText className="size-5" /> },
  parsing: { label: "AI analyzing", icon: <Sparkles className="size-5" /> },
  matching: { label: "Finding products", icon: <Search className="size-5" /> },
  finalizing: { label: "Almost done", icon: <CheckCircle className="size-5" /> },
};

const STEP_ORDER: ProcessingStep[] = ["uploading", "ocr", "parsing", "matching", "finalizing"];

/**
 * ReceiptProcessing - Scanner-style loading UI
 */
export function ReceiptProcessing({ step, progress, onCancel, error, onRetry, onRetake, className }: ReceiptProcessingProps) {
  const currentStepIndex = STEP_ORDER.indexOf(step);
  const stepInfo = STEP_INFO[step];

  if (error) {
    return (
      <div role="alert" className={cn("flex h-full w-full flex-col items-center justify-center bg-black px-6 text-center text-white", className)}>
        <AlertCircle className="size-12 text-amber-400" />
        <h2 className="mt-4 text-xl font-semibold">We couldn&apos;t read it</h2>
        <p className="mt-2 max-w-xs text-white/70">{error} Your photo is kept on this phone.</p>
        <div className="mt-8 w-full max-w-xs space-y-3">
          <button type="button" onClick={onRetry} className="h-12 w-full rounded-full bg-white font-semibold text-black">Try again</button>
          <button type="button" onClick={onRetake} className="h-12 w-full rounded-full bg-white/15 font-semibold">Take another photo</button>
          <button type="button" onClick={onCancel} className="h-12 w-full rounded-full font-semibold text-white/70">Finish it later</button>
        </div>
      </div>
    );
  }
  
  return (
    <div className={cn("relative h-full w-full bg-black flex flex-col", className)}>
      {/* Scanning animation overlay */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Scan line animation */}
        <div 
          className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-white/60 to-transparent animate-scan"
          style={{ top: `${30 + (progress * 0.4)}%` }}
        />
        {/* Grid pattern */}
        <div className="absolute inset-0 opacity-[0.03]" style={{
          backgroundImage: `
            linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)
          `,
          backgroundSize: '40px 40px',
        }} />
      </div>
      
      {/* Main content */}
      <div className="flex-1 flex flex-col items-center justify-center px-6">
        {/* Progress ring */}
        <div className="relative mb-8">
          <svg className="size-28 -rotate-90">
            <circle
              cx="56" cy="56" r="50"
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="3"
            />
            <circle
              cx="56" cy="56" r="50"
              fill="none"
              stroke="white"
              strokeWidth="3"
              strokeLinecap="round"
              className="transition-all duration-300"
              strokeDasharray={314}
              strokeDashoffset={314 - (314 * progress) / 100}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-2xl font-semibold text-white">
              {Math.round(progress)}%
            </span>
          </div>
        </div>
        
        {/* Current step */}
        <div className="flex items-center gap-3 text-white mb-2">
          <div className="text-white/60">{stepInfo.icon}</div>
          <span className="text-lg font-medium">{stepInfo.label}</span>
        </div>
        
        {/* Step dots */}
        <div className="flex items-center gap-2 mt-6">
          {STEP_ORDER.map((s, index) => (
            <div
              key={s}
              className={cn(
                "size-2 rounded-full transition-all duration-300",
                index < currentStepIndex && "bg-white",
                index === currentStepIndex && "bg-white scale-150",
                index > currentStepIndex && "bg-white/30"
              )}
            />
          ))}
        </div>
      </div>
      
      {/* Bottom hint */}
      <div className="p-6 pb-10">
        <p className="text-center text-sm text-white/40">
          Extracting prices from your receipt...
        </p>
        {onCancel && (
          <button type="button" onClick={onCancel} className="mx-auto mt-4 block h-12 rounded-full bg-white/10 px-8 text-sm font-semibold text-white">
            Cancel
          </button>
        )}
      </div>
      
      {/* CSS for scan animation */}
      <style jsx>{`
        @keyframes scan {
          0%, 100% { opacity: 0; }
          50% { opacity: 1; }
        }
        .animate-scan {
          animation: scan 2s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}
