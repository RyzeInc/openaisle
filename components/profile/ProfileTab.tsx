"use client";

import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";

export default function ProfileTab() {
  return (
    <div className="min-h-dvh px-4 py-6">
      <h1 className="text-lg font-semibold text-white">Profile</h1>

      <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4">
        <SignedIn>
          <div className="flex items-center justify-between">
            <div className="text-sm text-white/80">
              Account
            </div>
            <UserButton afterSignOutUrl="/" />
          </div>
        </SignedIn>

        <SignedOut>
          <div className="text-sm text-white/80">
            You’re signed out.
          </div>
          <div className="mt-3">
            <SignInButton mode="modal">
              <button className="rounded-xl bg-white/10 px-4 py-2 text-sm text-white">
                Sign in
              </button>
            </SignInButton>
          </div>
        </SignedOut>
      </div>

      <div className="mt-6 text-sm text-white/50">
        (Profile settings go here later)
      </div>
    </div>
  );
}
