"use client";

import { useEffect } from "react";
import { reportProblem } from "@/lib/reportProblem";

/** Whatever broke, there's a way on. Styled by hand: the site's own styles may be what's missing. */
export function BrokenScreen({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportProblem("crash", location.pathname, `${error.name}: ${error.message} ${error.digest ?? ""}`);
  }, [error]);
  const button = { height: 48, padding: "0 28px", border: 0, borderRadius: 24, fontSize: 16, fontWeight: 600 } as const;
  return (
    <main
      role="alert"
      style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: 24, textAlign: "center", background: "#F4EFE6", color: "#111", fontFamily: "system-ui, sans-serif" }}
    >
      <h1 style={{ fontSize: 24, fontWeight: 700 }}>This screen broke</h1>
      <p style={{ maxWidth: 300, color: "#555" }}>
        It&apos;s been noted so it can be fixed. A receipt you were working on is kept on this phone.
      </p>
      <button type="button" onClick={reset} style={{ ...button, background: "#6c47ff", color: "#fff", marginTop: 12 }}>
        Try again
      </button>
      {/* A full load, because the app itself may be stuck. */}
      <button type="button" onClick={() => location.assign("/")} style={{ ...button, background: "transparent", color: "#555" }}>
        Go to the start
      </button>
    </main>
  );
}
