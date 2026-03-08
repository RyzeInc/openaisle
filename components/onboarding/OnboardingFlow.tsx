"use client";

import React, { useState } from "react";
import { ChevronRight, MapPin, Camera, Package } from "lucide-react";
import Link from "next/link";

interface OnboardingFlowProps {
  onComplete: () => void;
}

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const [currentStep, setCurrentStep] = useState(0);

  const steps = [
    {
      title: "What is OpenAisle?",
      subtitle: "Real prices from real shoppers",
      description: "OpenAisle helps you find the best grocery prices in your area by crowdsourcing real-time shelf prices from your community.",
      icon: <MapPin className="w-16 h-16 text-blue-500" />,
      details: [
        "See actual prices at nearby stores",
        "Find better deals instantly",
        "Help your community save money",
      ],
    },
    {
      title: "How it Works",
      subtitle: "Three simple steps",
      description: "Scan barcodes or receipts, we verify the prices, and you get the best deals instantly.",
      icon: <Camera className="w-16 h-16 text-emerald-500" />,
      details: [
        "📸 Scan a barcode or receipt",
        "💰 Enter the shelf price",
        "✓ Contribute to the community",
      ],
    },
    {
      title: "Start Scanning",
      subtitle: "Ready to save?",
      description: "You're all set! Open your camera and start scanning barcodes to find the best prices.",
      icon: <Package className="w-16 h-16 text-purple-500" />,
      details: [
        "Tap 'Scan' at the bottom",
        "Choose your store",
        "Start saving money today",
      ],
    },
  ];

  const step = steps[currentStep];
  const isLastStep = currentStep === steps.length - 1;

  return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col overflow-hidden">
      {/* Header with progress */}
      <div className="px-6 pt-6 pb-4">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-2xl font-bold text-gray-900">OpenAisle</h1>
          <button
            onClick={onComplete}
            className="text-gray-500 hover:text-gray-700 text-sm font-medium"
          >
            Skip
          </button>
        </div>

        {/* Progress bar */}
        <div className="flex gap-2">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors ${
                i <= currentStep ? "bg-blue-500" : "bg-gray-200"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-auto px-6 pb-8">
        <div className="flex flex-col items-center justify-center min-h-full gap-8">
          {/* Icon */}
          <div className="flex items-center justify-center w-24 h-24 bg-gray-50 rounded-2xl">
            {step.icon}
          </div>

          {/* Title */}
          <div className="text-center">
            <h2 className="text-3xl font-bold text-gray-900 mb-2">{step.title}</h2>
            <p className="text-lg text-gray-600">{step.subtitle}</p>
          </div>

          {/* Description */}
          <p className="text-center text-gray-600 text-base leading-relaxed max-w-sm">
            {step.description}
          </p>

          {/* Details */}
          <div className="w-full space-y-3 bg-gray-50 rounded-2xl p-6">
            {step.details.map((detail, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-white flex items-center justify-center flex-shrink-0 mt-0.5">
                  <div className="w-2 h-2 rounded-full bg-gray-400" />
                </div>
                <span className="text-gray-700 font-medium">{detail}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Navigation buttons */}
      <div className="px-6 pb-8 flex gap-3">
        {currentStep > 0 && (
          <button
            onClick={() => setCurrentStep(currentStep - 1)}
            className="flex-1 px-6 py-3 bg-gray-100 text-gray-900 rounded-xl font-semibold hover:bg-gray-200 transition-colors"
          >
            Back
          </button>
        )}
        <button
          onClick={() => {
            if (isLastStep) {
              onComplete();
            } else {
              setCurrentStep(currentStep + 1);
            }
          }}
          className="flex-1 px-6 py-3 bg-blue-500 text-white rounded-xl font-semibold hover:bg-blue-600 transition-colors flex items-center justify-center gap-2"
        >
          {isLastStep ? "Get Started" : "Next"}
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
