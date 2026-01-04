"use client";

import { useMemo, useState } from "react";
import { SignedIn, SignedOut, SignInButton, useClerk } from "@clerk/nextjs";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import ScreenNamePicker from "@/components/profile/ScreenNamePicker";
import { ChevronRight, LogOut, Shield, Sparkles, Database, Loader2 } from "lucide-react";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const a = parts[0]?.[0] ?? "?";
  const b = parts[1]?.[0] ?? "";
  return (a + b).toUpperCase();
}

function fmtInt(n: number) {
  return Intl.NumberFormat().format(n);
}

function daysSince(ts: number) {
  const d = Math.floor((Date.now() - ts) / (24 * 60 * 60 * 1000));
  return Math.max(0, d);
}

export default function ProfileTab() {
  const { signOut } = useClerk();
  const me = useQuery(api.users.getMyProfile, {});
  
  // Demo mode mutations
  const ensureSeeded = useMutation(api.stores.ensureSeeded);
  const seedProducts = useMutation(api.products.seedProducts);
  const [seeding, setSeeding] = useState(false);
  const [seedResult, setSeedResult] = useState<string | null>(null);

  const profile = me?.profile;
  const stats = me?.stats;
  const user = me?.user;

  const screenName = profile?.screenName ?? "Loading…";
  const [pickerOpen, setPickerOpen] = useState(false);

  const accountAge = useMemo(
    () => (user?.createdAt ? `${daysSince(user.createdAt)}d` : "—"),
    [user],
  );

  const handleSeedDemoData = async () => {
    setSeeding(true);
    setSeedResult(null);
    try {
      // First ensure stores are seeded
      await ensureSeeded({});
      // Then seed products
      const result = await seedProducts({});
      setSeedResult(result.message ?? "Demo data seeded successfully!");
    } catch (error) {
      console.error("Failed to seed demo data:", error);
      setSeedResult("Failed to seed demo data. Check console for details.");
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="min-h-dvh px-4 py-6 bg-[#F4EFE6]">
      <div className="mx-auto w-full max-w-xl">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-lg font-semibold text-black">Me</div>
            <div className="text-xs text-black/60">Pseudonymous profile & progress</div>
          </div>
        </div>

        <SignedOut>
          <div className="mt-4 rounded-3xl border border-black/10 bg-white/60 p-5">
            <div className="text-sm font-semibold text-black">Sign in to build your profile</div>
            <div className="mt-1 text-xs leading-relaxed text-black/60">
              Your public identity is a screen name and avatar — no email/phone shown.
            </div>
            <div className="mt-4">
              <SignInButton mode="modal">
                <button className="w-full rounded-2xl bg-black px-4 py-3 text-sm font-semibold text-white">
                  Sign in
                </button>
              </SignInButton>
            </div>
          </div>
        </SignedOut>

        <SignedIn>
          <div className="mt-4 rounded-3xl border border-black/10 bg-white/70 p-5">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 shrink-0 rounded-2xl bg-black/10 flex items-center justify-center">
                <div className="text-lg font-bold text-black/70">{initials(screenName)}</div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-base font-semibold text-black">{screenName}</div>
                <div className="mt-0.5 text-xs text-black/60">Community identity</div>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="rounded-2xl border border-black/10 bg-white/80 px-3 py-2 text-xs font-semibold text-black/80 hover:bg-white"
              >
                Edit
              </button>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-black/10 bg-white/60 p-3">
                <div className="text-[11px] text-black/55">Points</div>
                <div className="text-sm font-semibold text-black">
                  {fmtInt(stats?.communityPoints ?? 0)}
                </div>
              </div>
              <div className="rounded-2xl border border-black/10 bg-white/60 p-3">
                <div className="text-[11px] text-black/55">Contribs</div>
                <div className="text-sm font-semibold text-black">
                  {fmtInt(stats?.contributionsCount ?? 0)}
                </div>
              </div>
              <div className="rounded-2xl border border-black/10 bg-white/60 p-3">
                <div className="text-[11px] text-black/55">Account age</div>
                <div className="text-sm font-semibold text-black">{accountAge}</div>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-3xl border border-black/10 bg-white/70 p-5">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-black">Achievements</div>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs font-semibold text-black/70 hover:text-black"
                onClick={() => alert("Achievements page next")}
              >
                View all <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex gap-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-14 w-14 rounded-full border border-black/10 bg-white/60 flex items-center justify-center"
                  title="Locked"
                >
                  <Sparkles className="h-6 w-6 text-black/30" />
                </div>
              ))}
            </div>

            <div className="mt-3 text-xs text-black/55">
              Coming soon: badges, streaks, and avatar cosmetics.
            </div>
          </div>

          <div className="mt-4 rounded-3xl border border-black/10 bg-white/70 overflow-hidden">
            <a href="/account" className="flex items-center justify-between px-5 py-4 hover:bg-black/[0.03]">
              <div className="flex items-center gap-3">
                <Shield className="h-5 w-5 text-black/60" />
                <div>
                  <div className="text-sm font-semibold text-black">Account & Security</div>
                  <div className="text-xs text-black/55">Email, phone, sign-in methods</div>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-black/40" />
            </a>

            <button
              type="button"
              onClick={() => void signOut({ redirectUrl: "/" })}
              className="w-full flex items-center justify-between px-5 py-4 border-t border-black/10 hover:bg-black/[0.03]"
            >
              <div className="flex items-center gap-3">
                <LogOut className="h-5 w-5 text-black/60" />
                <div className="text-sm font-semibold text-black">Sign out</div>
              </div>
              <ChevronRight className="h-5 w-5 text-black/40" />
            </button>
          </div>

          {/* Developer Tools / Demo Mode */}
          <div className="mt-4 rounded-3xl border border-black/10 bg-white/70 overflow-hidden">
            <div className="px-5 py-4">
              <div className="flex items-center gap-3 mb-3">
                <Database className="h-5 w-5 text-black/60" />
                <div>
                  <div className="text-sm font-semibold text-black">Demo Mode</div>
                  <div className="text-xs text-black/55">Populate sample grocery data for testing</div>
                </div>
              </div>
              
              <button
                type="button"
                onClick={handleSeedDemoData}
                disabled={seeding}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {seeding ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Seeding data...
                  </>
                ) : (
                  <>
                    <Database className="h-4 w-4" />
                    Seed Demo Data
                  </>
                )}
              </button>
              
              {seedResult && (
                <div className={`mt-3 text-xs text-center p-2 rounded-xl ${
                  seedResult.includes("Failed") 
                    ? "bg-red-50 text-red-600" 
                    : "bg-emerald-50 text-emerald-600"
                }`}>
                  {seedResult}
                </div>
              )}
              
              <p className="mt-3 text-[11px] text-black/50 text-center">
                Creates 30 sample products with prices at Publix, Whole Foods, Walmart, Target, and Kroger
              </p>
            </div>
          </div>
        </SignedIn>
      </div>

      <SignedIn>
        <ScreenNamePicker
          open={pickerOpen}
          current={profile?.screenName ?? ""}
          onClose={() => setPickerOpen(false)}
        />
      </SignedIn>
    </div>
  );
}
