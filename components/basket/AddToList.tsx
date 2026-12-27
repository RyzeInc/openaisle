"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { SUGGESTIONS, wantedKey } from "@/lib/basket/wanted";

/** Type "eggs, milk" or paste a whole list. No brand or store needed. */
export function AddToList({ onAdd, have }: { onAdd: (text: string) => Promise<boolean>; have: string[] }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const add = async (what: string) => {
    if (!what.trim() || busy) return false;
    setBusy(true);
    try {
      return await onAdd(what);
    } finally {
      setBusy(false);
    }
  };
  const submit = async () => {
    if (await add(text)) setText("");
  };

  const already = new Set(have.map(wantedKey));
  const suggestions = have.length < 12 ? SUGGESTIONS.filter((name) => !already.has(wantedKey(name))) : [];

  return (
    <div className="px-4 pt-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="flex items-end gap-2"
      >
        {/* 16px text, or iPhones zoom in when it's tapped. */}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submit();
            }
          }}
          rows={Math.min(8, text.split("\n").length)}
          enterKeyHint="done"
          aria-label="Add to your list"
          placeholder="Eggs, milk, bread…"
          className="min-h-12 flex-1 resize-none rounded-2xl border border-zinc-300 bg-white px-4 py-3 text-base leading-6 placeholder:text-zinc-500 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
        />
        <button
          type="submit"
          disabled={!text.trim() || busy}
          className="h-12 shrink-0 rounded-2xl bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
        >
          Add
        </button>
      </form>

      {suggestions.length > 0 && (
        <div role="group" aria-label="Common items" className="scrollbar-hide -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-1">
          {suggestions.map((name) => (
            <button
              key={name}
              type="button"
              disabled={busy}
              onClick={() => void add(name)}
              className="flex h-11 shrink-0 items-center gap-1 rounded-full border border-zinc-200 px-3.5 text-sm text-zinc-700 hover:bg-zinc-50 disabled:opacity-60"
            >
              <Plus className="size-3.5 text-emerald-600" aria-hidden />
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
