"use client";

import { BrokenScreen } from "@/components/BrokenScreen";

/** For when even the page around the screen broke. */
export default function GlobalError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>
        <BrokenScreen {...props} />
      </body>
    </html>
  );
}
