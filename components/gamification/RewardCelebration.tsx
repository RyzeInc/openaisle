"use client";

import * as React from "react";

import { BadgeArt, type BadgeTier } from "@/components/gamification/BadgeArt";

export interface RewardCelebrationBadge {
  slug: string;
  name: string;
  description: string;
  tier: BadgeTier;
  points: number;
}

export interface RewardCelebrationProps {
  open: boolean;
  onClose: () => void;
  badge: RewardCelebrationBadge;
}

type ReceiptDash = {
  angle: string;
  color: string;
  delay: string;
  duration: string;
  left: string;
  sway: string;
  top: string;
  width: number;
};

const RECEIPT_DASHES: readonly ReceiptDash[] = [
  { left: "7%", top: "14%", width: 18, angle: "-24deg", sway: "8px", delay: "-1.6s", duration: "4.4s", color: "#D97706" },
  { left: "16%", top: "31%", width: 11, angle: "18deg", sway: "-5px", delay: "-3.1s", duration: "5.1s", color: "#059669" },
  { left: "9%", top: "57%", width: 15, angle: "38deg", sway: "6px", delay: "-0.8s", duration: "4.8s", color: "#E7A928" },
  { left: "20%", top: "77%", width: 9, angle: "-12deg", sway: "-8px", delay: "-2.3s", duration: "5.6s", color: "#3F8065" },
  { left: "30%", top: "9%", width: 13, angle: "30deg", sway: "7px", delay: "-4.2s", duration: "5.2s", color: "#F0B840" },
  { left: "68%", top: "10%", width: 14, angle: "-34deg", sway: "-7px", delay: "-2.8s", duration: "4.7s", color: "#3F8065" },
  { left: "81%", top: "26%", width: 10, angle: "26deg", sway: "5px", delay: "-1.2s", duration: "5.4s", color: "#D97706" },
  { left: "91%", top: "49%", width: 17, angle: "-16deg", sway: "-6px", delay: "-3.8s", duration: "5s", color: "#E7A928" },
  { left: "84%", top: "72%", width: 12, angle: "42deg", sway: "8px", delay: "-2s", duration: "5.8s", color: "#059669" },
  { left: "70%", top: "87%", width: 9, angle: "-28deg", sway: "-5px", delay: "-4.6s", duration: "5.3s", color: "#D97706" },
];

const TIER_LABEL_STYLES: Record<BadgeTier, string> = {
  bronze: "border-[#C98052]/40 bg-[#C98052]/10 text-[#8A4B2E]",
  silver: "border-[#8B969A]/40 bg-[#8B969A]/10 text-[#526064]",
  gold: "border-[#D59B17]/45 bg-[#F2C75C]/15 text-[#8A5B00]",
  platinum: "border-[#368D78]/40 bg-[#67BDA5]/12 text-[#256956]",
};

const CELEBRATION_CSS = `
  @keyframes oa-reward-backdrop-in {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  @keyframes oa-reward-card-in {
    from {
      opacity: 0;
      transform: translate3d(0, 18px, 0) scale(0.965);
    }
    to {
      opacity: 1;
      transform: translate3d(0, 0, 0) scale(1);
    }
  }

  @keyframes oa-reward-badge-in {
    0% { opacity: 0; transform: scale(0.74) rotate(-5deg); }
    72% { opacity: 1; transform: scale(1.045) rotate(1deg); }
    100% { opacity: 1; transform: scale(1) rotate(0deg); }
  }

  @keyframes oa-reward-dash-drift {
    0% {
      opacity: 0;
      transform: translate3d(0, -7px, 0) rotate(var(--oa-dash-angle));
    }
    22%, 68% { opacity: 0.62; }
    100% {
      opacity: 0;
      transform: translate3d(var(--oa-dash-sway), 18px, 0)
        rotate(calc(var(--oa-dash-angle) + 14deg));
    }
  }

  .oa-reward-backdrop {
    animation: oa-reward-backdrop-in 220ms ease-out both;
  }

  .oa-reward-card {
    animation: oa-reward-card-in 420ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }

  .oa-reward-badge {
    animation: oa-reward-badge-in 620ms 90ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  .oa-reward-dash {
    animation: oa-reward-dash-drift var(--oa-dash-duration) ease-in-out
      var(--oa-dash-delay) infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    .oa-reward-backdrop,
    .oa-reward-card,
    .oa-reward-badge,
    .oa-reward-dash {
      animation: none;
    }

    .oa-reward-dash {
      opacity: 0.42;
      transform: rotate(var(--oa-dash-angle));
    }
  }
`;

function formatTier(tier: BadgeTier) {
  return `${tier.charAt(0).toUpperCase()}${tier.slice(1)} tier`;
}

function getFocusableElements(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => !element.hasAttribute("hidden"));
}

export function RewardCelebration({
  open,
  onClose,
  badge,
}: RewardCelebrationProps) {
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);
  const onCloseRef = React.useRef(onClose);
  const titleId = React.useId();
  const descriptionId = React.useId();

  React.useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  React.useEffect(() => {
    if (!open) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    const focusFrame = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusableElements = getFocusableElements(dialogRef.current);
      if (focusableElements.length === 0) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      const activeElement = document.activeElement;

      if (event.shiftKey) {
        if (
          activeElement === firstElement ||
          !dialogRef.current.contains(activeElement)
        ) {
          event.preventDefault();
          lastElement.focus();
        }
      } else if (
        activeElement === lastElement ||
        !dialogRef.current.contains(activeElement)
      ) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  const tierLabel = formatTier(badge.tier);
  const pointsLabel = `+${badge.points.toLocaleString("en-US")} points`;

  return (
    <div
      className="oa-reward-backdrop fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-[#17150F]/70 p-4 backdrop-blur-[3px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <style>{CELEBRATION_CSS}</style>

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className="oa-reward-card relative my-auto w-full max-w-[26rem] overflow-hidden rounded-[2rem] border border-[#E4D5B9] bg-[#FBF6EC] text-[#201D17] shadow-[0_30px_80px_rgba(26,22,13,0.38)] outline-none"
      >
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Close reward celebration"
          className="absolute right-4 top-4 z-20 grid size-11 place-items-center rounded-full border border-[#D9CCB5] bg-[#FFFDF8]/90 text-[#3A352B] shadow-sm transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#147A5B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF6EC]"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {RECEIPT_DASHES.map((dash, index) => (
            <span
              key={`${dash.left}-${dash.top}`}
              className="oa-reward-dash absolute block h-[3px] rounded-full"
              style={
                {
                  "--oa-dash-angle": dash.angle,
                  "--oa-dash-delay": dash.delay,
                  "--oa-dash-duration": dash.duration,
                  "--oa-dash-sway": dash.sway,
                  backgroundColor: dash.color,
                  left: dash.left,
                  top: dash.top,
                  width: dash.width,
                  animationIterationCount: index % 3 === 0 ? 2 : 1,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        <div className="relative px-6 pb-7 pt-6 sm:px-8 sm:pb-8">
          <div className="mr-14 flex items-center gap-3 font-mono text-[10px] font-bold uppercase tracking-[0.19em] text-[#766B59]">
            <span>OpenAisle reward</span>
            <span
              aria-hidden="true"
              className="h-px flex-1 border-t border-dashed border-[#B9A98E]"
            />
          </div>

          <div className="relative mx-auto mt-5 grid size-[12.25rem] place-items-center sm:mt-6">
            <div
              aria-hidden="true"
              className="absolute inset-3 rounded-full bg-[radial-gradient(circle_at_45%_38%,#FFFBEF_0%,#F4DFA7_58%,#D99F2B_100%)] opacity-55 blur-[1px]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-full border border-dashed border-[#CDAE71]/65"
            />
            <div className="oa-reward-badge relative drop-shadow-[0_14px_13px_rgba(77,56,18,0.24)]">
              <BadgeArt
                slug={badge.slug}
                state="celebration"
                size={160}
                title={`${badge.name}, ${tierLabel}`}
                tier={badge.tier}
              />
            </div>
          </div>

          <div className="mt-3 text-center">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#16745A]">
              Achievement unlocked
            </p>
            <h2
              id={titleId}
              className="mt-2 text-balance text-[1.75rem] font-black leading-[1.08] tracking-[-0.035em] text-[#201D17]"
            >
              {badge.name}
            </h2>
            <p
              id={descriptionId}
              className="mx-auto mt-3 max-w-[20rem] text-pretty text-[0.95rem] leading-6 text-[#655D50]"
            >
              {badge.description}
            </p>
          </div>

          <div className="mt-6 flex items-center justify-center gap-2">
            <span
              className={`rounded-full border px-3 py-1.5 text-xs font-bold ${TIER_LABEL_STYLES[badge.tier]}`}
            >
              {tierLabel}
            </span>
            <span className="rounded-full border border-[#147A5B]/25 bg-[#147A5B]/10 px-3 py-1.5 text-xs font-black text-[#126247]">
              {pointsLabel}
            </span>
          </div>

          <div className="mt-6 border-t border-dashed border-[#CDBEA5] pt-5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-12 w-full rounded-2xl bg-[#176C52] px-5 py-3 text-sm font-extrabold text-[#FFFDF7] shadow-[0_6px_0_#0E4938] transition-[transform,box-shadow,background-color] hover:bg-[#125D46] active:translate-y-1 active:shadow-[0_2px_0_#0E4938] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176C52] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF6EC]"
            >
              Keep contributing
            </button>
            <p className="mt-4 text-center font-mono text-[9px] uppercase tracking-[0.16em] text-[#8A7F6E]">
              Contribution verified · reward added
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
