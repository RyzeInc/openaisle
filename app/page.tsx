"use client";

import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";

export default function HomePage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>OpenAisle</h1>

      <SignedOut>
        <p>You are signed out.</p>
        <SignInButton />
      </SignedOut>

      <SignedIn>
        <p>You are signed in.</p>
        <UserButton />
      </SignedIn>
    </main>
  );
}
