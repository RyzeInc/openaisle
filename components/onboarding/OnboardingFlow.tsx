"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowLeft } from "lucide-react";
import {
  IllustrationScan,
  IllustrationRecord,
  IllustrationCompare,
} from "@/components/landing/illustrations";

interface OnboardingFlowProps {
  onComplete: () => void;
}

/**
 * First-run walkthrough.
 *
 * Deliberately retells the same three beats, in the same order and voice, as
 * the "How it works" section of the marketing site, reusing its artwork. A new
 * user has usually just read that page; repeating it here makes the app feel
 * like the same product rather than a different one behind a login.
 */
const STEPS = [
  {
    n: "01",
    art: IllustrationScan,
    title: "Point your camera at the tag",
    body: "OpenAisle reads the barcode on your phone, then reads the printed price from a photo of the shelf label. We keep saved tag photos to improve the reader.",
    note: "Works on shelf tags and receipts.",
  },
  {
    n: "02",
    art: IllustrationRecord,
    title: "It becomes a record anyone can check",
    body: "Every scan is filed against a product at a specific store, with a timestamp. As others scan the same shelf, agreeing readings raise its confidence.",
    note: "The date on each price shows how fresh it is.",
  },
  {
    n: "03",
    art: IllustrationCompare,
    title: "Compare your whole basket",
    body: "Add what you actually buy, and OpenAisle totals that basket at each nearby store — using prices real shoppers recorded, not estimates.",
    note: "The record starts near empty. Your store is worth the most right now.",
  },
] as const;

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const nextRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const step = STEPS[currentStep];
  const Art = step.art;
  const isLastStep = currentStep === STEPS.length - 1;

  // Escape skips — a full-screen takeover always needs a way out.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onComplete();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onComplete]);

  // Land focus on the primary action, and return to the top of each new step.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
    nextRef.current?.focus({ preventScroll: true });
  }, [currentStep]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to OpenAisle"
      className="fixed inset-0 z-[70] flex flex-col bg-[var(--oa-shell)]"
    >
      {/* The shelf tag's amber rail — the same mark the receipt carries. */}
      <div aria-hidden className="h-1.5 shrink-0 bg-[var(--oa-amber)]" />

      <header
        className="shrink-0 px-6 pb-4"
        style={{ paddingTop: "calc(1.25rem + env(safe-area-inset-top))" }}
      >
        <div className="flex items-center justify-between">
          <span className="tag-label text-black/45">Welcome</span>
          <button
            type="button"
            onClick={onComplete}
            className="-mr-2 rounded-lg px-2 py-1 text-sm font-medium text-black/50 transition-colors hover:bg-black/5 hover:text-black"
          >
            Skip
          </button>
        </div>

        {/* Progress. aria-hidden because the step is announced in the copy. */}
        <div aria-hidden className="mt-3 flex gap-1.5">
          {STEPS.map((s, i) => (
            <div
              key={s.n}
              className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                i <= currentStep ? "bg-[var(--oa-violet)]" : "bg-black/10"
              }`}
            />
          ))}
        </div>
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6">
        {/*
          Keyed on the step so React remounts it, replaying the entrance.
          motion-reduce drops the movement but keeps the content.
        */}
        <div
          key={step.n}
          className="mx-auto flex min-h-full max-w-md flex-col justify-center gap-6 pb-6 duration-300 animate-in fade-in slide-in-from-right-4 motion-reduce:animate-none"
        >
          {/* Capped so the artwork never crowds the copy off a short screen;
              the SVG letterboxes rather than distorting. */}
          <Art className="max-h-[34vh] w-full" />

          <div>
            <div className="flex items-baseline gap-3">
              <span className="price-figure text-2xl text-[var(--oa-violet)]/30">
                {step.n}
              </span>
              <h2 className="text-2xl font-bold leading-tight tracking-[-0.02em] text-[var(--oa-ink)]">
                {step.title}
              </h2>
            </div>

            <p className="mt-3 text-[15px] leading-relaxed text-black/65">
              {step.body}
            </p>

            <p className="tag-label mt-4 text-black/40">{step.note}</p>
          </div>
        </div>
      </div>

      <footer
        className="shrink-0 px-6 pt-2"
        style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto flex max-w-md gap-3">
          {currentStep > 0 && (
            <button
              type="button"
              onClick={() => setCurrentStep((s) => s - 1)}
              aria-label="Previous step"
              className="flex size-12 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white/70 text-black/70 transition-colors hover:bg-white"
            >
              <ArrowLeft className="size-5" />
            </button>
          )}

          <button
            ref={nextRef}
            type="button"
            onClick={() => (isLastStep ? onComplete() : setCurrentStep((s) => s + 1))}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--oa-ink)] px-6 text-sm font-semibold text-white transition-transform active:scale-[0.98]"
          >
            {isLastStep ? "Start scanning" : "Next"}
            <ArrowRight className="size-4" />
          </button>
        </div>
      </footer>
    </div>
  );
}
