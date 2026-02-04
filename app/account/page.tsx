"use client";

import { UserProfile } from "@clerk/nextjs";

export default function AccountPage() {
  return (
    <div className="app-shell bg-[#F4EFE6] overflow-auto">
      <div className="px-4 py-6">
        <div className="mx-auto w-full max-w-2xl">
          <div className="text-lg font-semibold text-black">Account & Security</div>
          <div className="mt-1 text-xs text-black/60">
            Manage sign-in methods. This stays separate from your public screen name.
          </div>

          <div className="mt-5 rounded-3xl border border-black/10 bg-white/70 p-2">
            <UserProfile
              appearance={{
                elements: {
                  card: "shadow-none bg-transparent border-0",
                  navbar: "bg-transparent",
                },
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
