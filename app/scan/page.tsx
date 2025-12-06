// app/scan/page.tsx
import React from "react";

export default function ScanPage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-black text-white">
      <div className="w-full max-w-sm px-4">
        <h1 className="text-2xl font-semibold mb-4 text-center">
          OpenAisle Scanner (v0)
        </h1>

        <p className="text-sm text-center mb-6">
          This is the placeholder for the barcode + price tag scanning flow.
        </p>

        <div className="border border-dashed border-gray-600 rounded-xl p-6 mb-6 text-center">
          <p className="text-xs text-gray-400">
            Camera preview will live here in the next step.
          </p>
        </div>

        <button
          type="button"
          className="w-full py-3 rounded-xl bg-white text-black font-medium"
        >
          Continue (stub)
        </button>
      </div>
    </main>
  );
}
