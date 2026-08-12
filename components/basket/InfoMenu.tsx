"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Info, BarChart3, HelpCircle, Settings, X } from "lucide-react";

interface InfoMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onAnalytics?: () => void;
  onHowTo?: () => void;
  onSettings?: () => void;
  className?: string;
}

/**
 * InfoMenu - Popup menu with options (analytics, how-to, etc.)
 * Triggered by the (i) info button in basket header
 */
export function InfoMenu({
  isOpen,
  onClose,
  onAnalytics,
  onHowTo,
  onSettings,
  className,
}: InfoMenuProps) {
  const menuRef = React.useRef<HTMLDivElement>(null);

  // Close on outside click
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen, onClose]);

  // Close on escape
  React.useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    
    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      return () => document.removeEventListener("keydown", handleEscape);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/20 z-40"
        onClick={onClose}
      />
      
      {/* Menu */}
      <div 
        ref={menuRef}
        className={cn(
          "absolute right-0 top-full mt-2 w-56 bg-white rounded-2xl shadow-xl border border-zinc-100 overflow-hidden z-50",
          "animate-in fade-in slide-in-from-top-2 duration-150",
          className
        )}
      >
        <div className="p-1">
          <MenuItem
            icon={<BarChart3 className="size-5" />}
            label="Price Analytics"
            description="View price trends & savings"
            onClick={() => {
              onAnalytics?.();
              onClose();
            }}
          />
          
          <MenuItem
            icon={<HelpCircle className="size-5" />}
            label="How It Works"
            description="Learn about price verification"
            onClick={() => {
              onHowTo?.();
              onClose();
            }}
          />
          
          {/*
            Only offered when the host actually handles it — an always-visible
            item with no handler behind it just reads as a broken button.
          */}
          {onSettings && (
            <>
              <div className="h-px bg-zinc-100 my-1" />

              <MenuItem
                icon={<Settings className="size-5" />}
                label="Basket Settings"
                description="Preferences & notifications"
                onClick={() => {
                  onSettings();
                  onClose();
                }}
              />
            </>
          )}
        </div>
      </div>
    </>
  );
}

interface MenuItemProps {
  icon: React.ReactNode;
  label: string;
  description?: string;
  onClick?: () => void;
}

function MenuItem({ icon, label, description, onClick }: MenuItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-start gap-3 p-3 rounded-xl hover:bg-zinc-50 transition-colors text-left"
    >
      <div className="text-zinc-500 mt-0.5">{icon}</div>
      <div className="flex-1">
        <div className="font-medium text-zinc-900">{label}</div>
        {description && (
          <div className="text-xs text-zinc-500 mt-0.5">{description}</div>
        )}
      </div>
    </button>
  );
}

/**
 * InfoButton - Circular info button that triggers the menu
 */
interface InfoButtonProps {
  onClick: () => void;
  className?: string;
}

export function InfoButton({ onClick, className }: InfoButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "size-10 rounded-full border-2 border-emerald-500 text-emerald-500",
        "flex items-center justify-center",
        "hover:bg-emerald-50 active:scale-95 transition-all",
        className
      )}
      aria-label="Info menu"
    >
      <Info className="size-5" strokeWidth={2.5} />
    </button>
  );
}
