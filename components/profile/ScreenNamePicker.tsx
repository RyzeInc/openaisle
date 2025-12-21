"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { X, Shuffle } from "lucide-react";

export default function ScreenNamePicker({
  open,
  current,
  onClose,
  onChanged,
}: {
  open: boolean;
  current: string;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const suggest = useMutation(api.users.suggestScreenNames);
  const setName = useMutation(api.users.setMyScreenName);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [variantStart, setVariantStart] = useState<number | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  const visible = useMemo(() => (open ? "opacity-100" : "opacity-0 pointer-events-none"), [open]);

  async function refresh(initial = false) {
    setError(null);
    setLoading(true);
    try {
      const res = await suggest({
        count: 8,
        variantStart: initial ? undefined : variantStart ?? undefined,
      });
      setSuggestions(res.suggestions);
      setVariantStart(res.nextVariantStart);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    void refresh(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function choose(name: string) {
    setError(null);
    setSaving(name);
    try {
      await setName({ screenName: name });
      onChanged?.();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className={`fixed inset-0 z-[100] transition-opacity duration-150 ${visible}`}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      <div
        className={[
          "absolute left-1/2 top-1/2 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2",
          "rounded-3xl border border-black/10 bg-[#F4EFE6] shadow-xl",
        ].join(" ")}
      >
        <div className="flex items-center justify-between px-5 py-4">
          <div>
            <div className="text-base font-semibold text-black">Pick a screen name</div>
            <div className="text-xs text-black/60">Pseudonymous, persistent, change-limited.</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-black/70 hover:bg-black/5"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-5 pb-5">
          <div className="rounded-2xl border border-black/10 bg-white/60 px-4 py-3">
            <div className="text-xs text-black/60">Current</div>
            <div className="text-sm font-semibold text-black">{current}</div>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <div className="text-xs font-medium text-black/70">Suggestions</div>
            <button
              type="button"
              onClick={() => refresh(false)}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-black/10 bg-white/70 px-3 py-2 text-xs font-semibold text-black/80 hover:bg-white disabled:opacity-60"
            >
              <Shuffle className="h-4 w-4" />
              Shuffle
            </button>
          </div>

          {error && (
            <div className="mt-3 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="mt-3 grid grid-cols-1 gap-2">
            {loading && suggestions.length === 0 && (
              <div className="rounded-2xl border border-black/10 bg-white/50 px-4 py-3 text-sm text-black/60">
                Generating…
              </div>
            )}

            {suggestions.map((name) => {
              const busy = saving === name;
              return (
                <button
                  key={name}
                  type="button"
                  disabled={busy}
                  onClick={() => choose(name)}
                  className={[
                    "flex items-center justify-between rounded-2xl border px-4 py-3 text-left",
                    "border-black/10 bg-white/70 hover:bg-white",
                    "disabled:opacity-60",
                  ].join(" ")}
                >
                  <div className="text-sm font-semibold text-black">{name}</div>
                  <div className="text-xs text-black/50">{busy ? "Saving…" : "Choose"}</div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 text-[11px] leading-relaxed text-black/55">
            Names are limited to reduce impersonation and ban-evasion. You can change your name
            occasionally.
          </div>
        </div>
      </div>
    </div>
  );
}
