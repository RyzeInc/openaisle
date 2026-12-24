"use client";

import { RotateCcw } from "lucide-react";

import {
  AVATAR_COLOR_LABELS,
  AVATAR_COLOR_SLOTS,
  AVATAR_EQUIPMENT_SLOTS,
  AVATAR_SLOT_LABELS,
  resolveAvatarCustomization,
  type AvatarColorSlot,
  type AvatarCustomizationInput,
  type AvatarEquipmentSlot,
} from "@/lib/avatarCustomization";

export interface AvatarStudioItem {
  slug: string;
  name: string;
  type: string;
  unlocked: boolean;
}

export interface AvatarStudioProps {
  customization?: AvatarCustomizationInput | null;
  items: readonly AvatarStudioItem[];
  pendingControl: string | null;
  onPartChange: (slot: AvatarEquipmentSlot, slug: string) => void;
  onColorChange: (slot: AvatarColorSlot, value: string) => void;
  onReset: () => void;
}

function titleCaseSlug(slug: string) {
  return slug
    .replace(/^(bg|bottom|top|hair|face|eyes|hat|left_hand|right_hand)_/, "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export default function AvatarStudio({
  customization,
  items,
  pendingControl,
  onPartChange,
  onColorChange,
  onReset,
}: AvatarStudioProps) {
  const resolved = resolveAvatarCustomization(customization);

  return (
    <section className="rounded-3xl border border-black/10 bg-white/65 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-black">Avatar studio</h3>
          <p className="mt-1 text-xs leading-relaxed text-black/55">
            Every part and color is stored independently. New vector art can be added without changing your saved look.
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          disabled={pendingControl !== null}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-black/10 bg-white px-2.5 py-2 text-[11px] font-semibold text-black/65 disabled:opacity-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {AVATAR_EQUIPMENT_SLOTS.map((slot) => {
          const selected = resolved.parts[slot];
          const available = items.filter(
            (item) => item.type === slot && (item.unlocked || item.slug === selected),
          );
          const choices = available.some((item) => item.slug === selected)
            ? available
            : [{ slug: selected, name: titleCaseSlug(selected), type: slot, unlocked: true }, ...available];

          return (
            <label key={slot} className="min-w-0 text-[11px] font-semibold text-black/60">
              {AVATAR_SLOT_LABELS[slot]}
              <select
                value={selected}
                onChange={(event) => onPartChange(slot, event.target.value)}
                disabled={pendingControl !== null || choices.length === 0}
                className="mt-1 block w-full rounded-xl border border-black/10 bg-[#FCFAF5] px-2.5 py-2 text-xs font-medium text-black outline-none focus:border-emerald-600 disabled:opacity-55"
              >
                {choices.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      </div>

      <div className="mt-5 border-t border-black/10 pt-4">
        <div className="text-xs font-semibold text-black/70">Colors</div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {AVATAR_COLOR_SLOTS.map((slot) => (
            <label key={slot} className="flex items-center gap-2 rounded-xl border border-black/10 bg-[#FCFAF5] p-2">
              <input
                type="color"
                value={resolved.colors[slot]}
                onChange={(event) => onColorChange(slot, event.target.value)}
                disabled={pendingControl !== null}
                aria-label={`${AVATAR_COLOR_LABELS[slot]} color`}
                className="h-8 w-8 shrink-0 cursor-pointer rounded-lg border-0 bg-transparent p-0 disabled:cursor-not-allowed"
              />
              <span className="min-w-0">
                <span className="block truncate text-[11px] font-semibold text-black/65">
                  {AVATAR_COLOR_LABELS[slot]}
                </span>
                <span className="block font-mono text-[9px] uppercase text-black/40">
                  {resolved.colors[slot]}
                </span>
              </span>
            </label>
          ))}
        </div>
      </div>
    </section>
  );
}
