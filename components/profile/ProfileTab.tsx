"use client";

import { useMemo, useState, useEffect } from "react";
import { SignedIn, SignedOut, SignInButton, useClerk, useAuth } from "@clerk/nextjs";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import ScreenNamePicker from "@/components/profile/ScreenNamePicker";
import { 
  ChevronRight, 
  LogOut, 
  Shield, 
  Sparkles, 
  Database, 
  Loader2,
  Flame,
  Trophy,
  Target,
  Users,
  Star,
  Zap,
  Award,
  Crown,
  Palette,
  Frame
} from "lucide-react";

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

// Badge icon mapping
function getBadgeIcon(iconId: string, unlocked: boolean) {
  const className = `h-6 w-6 ${unlocked ? "text-amber-500" : "text-black/30"}`;
  switch (iconId) {
    case "scan_badge":
      return <Target className={className} />;
    case "pioneer_badge":
      return <Zap className={className} />;
    case "hunter_badge":
      return <Trophy className={className} />;
    case "master_badge":
      return <Crown className={className} />;
    case "streak_3":
    case "streak_7":
    case "streak_30":
      return <Flame className={className} />;
    case "community_badge":
      return <Users className={className} />;
    case "helpful_badge":
      return <Star className={className} />;
    case "early_badge":
      return <Award className={className} />;
    case "stores_badge":
      return <Target className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

// Tier colors
function getTierColor(tier: string) {
  switch (tier) {
    case "bronze":
      return "border-amber-600/40 bg-amber-50";
    case "silver":
      return "border-gray-400 bg-gray-50";
    case "gold":
      return "border-yellow-400 bg-yellow-50";
    case "platinum":
      return "border-purple-400 bg-purple-50";
    case "common":
      return "border-gray-300 bg-gray-50";
    case "rare":
      return "border-blue-400 bg-blue-50";
    case "epic":
      return "border-purple-400 bg-purple-50";
    case "legendary":
      return "border-amber-400 bg-amber-50";
    default:
      return "border-black/10 bg-white/60";
  }
}

// Cosmetic type icon
function getCosmeticIcon(type: string) {
  const className = "h-5 w-5";
  switch (type) {
    case "frame":
      return <Frame className={className} />;
    case "background":
      return <Palette className={className} />;
    case "accessory":
      return <Crown className={className} />;
    case "effect":
      return <Sparkles className={className} />;
    default:
      return <Star className={className} />;
  }
}

export default function ProfileTab() {
  const { signOut } = useClerk();
  const { isSignedIn } = useAuth();
  const me = useQuery(api.users.getMyProfile, {});
  
  // Achievements queries - only run when signed in
  const badgesData = useQuery(
    api.achievements.getMyBadges, 
    isSignedIn ? {} : "skip"
  );
  const streaksData = useQuery(
    api.achievements.getMyStreaks, 
    isSignedIn ? {} : "skip"
  );
  const cosmeticsData = useQuery(
    api.achievements.getMyCosmetics, 
    isSignedIn ? {} : "skip"
  );
  const contributionStats = useQuery(
    api.achievements.getContributionStats, 
    isSignedIn ? {} : "skip"
  );
  
  // Demo mode mutations
  const ensureSeeded = useMutation(api.stores.ensureSeeded);
  const seedProducts = useMutation(api.products.seedProducts);
  const seedAchievements = useMutation(api.achievements.seedAllAchievements);
  const [seeding, setSeeding] = useState(false);
  const [seedResult, setSeedResult] = useState<string | null>(null);
  
  // Achievements tab state
  const [achievementsTab, setAchievementsTab] = useState<"badges" | "streaks" | "cosmetics">("badges");

  const profile = me?.profile;
  const stats = me?.stats;
  const user = me?.user;

  const screenName = profile?.screenName ?? "Loading…";
  const [pickerOpen, setPickerOpen] = useState(false);

  const accountAge = useMemo(
    () => (user?.createdAt ? `${daysSince(user.createdAt)}d` : "—"),
    [user],
  );
  
  // Auto-seed achievements data on first load if empty
  const [achievementsSeeded, setAchievementsSeeded] = useState(false);
  useEffect(() => {
    // If signed in and badges data loaded but empty, seed the achievements
    if (isSignedIn && badgesData && badgesData.badges.length === 0 && !achievementsSeeded) {
      setAchievementsSeeded(true);
      seedAchievements({}).catch(console.error);
    }
  }, [isSignedIn, badgesData, achievementsSeeded, seedAchievements]);

  const handleSeedDemoData = async () => {
    setSeeding(true);
    setSeedResult(null);
    try {
      // First ensure stores are seeded
      await ensureSeeded({});
      // Seed achievements data
      await seedAchievements({});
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
  
  // Get daily scan streak
  const dailyScanStreak = streaksData?.find(s => s.streakType === "daily_scan");
  
  // Get unlocked badges (up to 5 for display)
  const unlockedBadges = badgesData?.badges?.filter(b => b.unlocked) ?? [];
  const lockedBadges = badgesData?.badges?.filter(b => !b.unlocked) ?? [];
  
  // Get cosmetics by type
  const frameCosmetics = cosmeticsData?.cosmetics?.filter(c => c.type === "frame") ?? [];
  const backgroundCosmetics = cosmeticsData?.cosmetics?.filter(c => c.type === "background") ?? [];
  const accessoryCosmetics = cosmeticsData?.cosmetics?.filter(c => c.type === "accessory") ?? [];
  const effectCosmetics = cosmeticsData?.cosmetics?.filter(c => c.type === "effect") ?? [];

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
                onClick={() => alert("Full achievements page coming soon!")}
              >
                View all <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            
            {/* Achievements tabs */}
            <div className="mt-3 flex gap-2">
              {(["badges", "streaks", "cosmetics"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setAchievementsTab(tab)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                    achievementsTab === tab
                      ? "bg-black text-white"
                      : "bg-black/5 text-black/70 hover:bg-black/10"
                  }`}
                >
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </div>

            {/* Badges section */}
            {achievementsTab === "badges" && (
              <div className="mt-4">
                {/* Unlocked badges */}
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {unlockedBadges.length > 0 ? (
                    unlockedBadges.slice(0, 5).map((badge) => (
                      <div
                        key={badge._id}
                        className={`h-14 w-14 shrink-0 rounded-full border-2 ${getTierColor(badge.tier)} flex items-center justify-center`}
                        title={`${badge.name}: ${badge.description}`}
                      >
                        {getBadgeIcon(badge.iconId, true)}
                      </div>
                    ))
                  ) : (
                    // Show locked placeholder badges
                    Array.from({ length: 5 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-14 w-14 shrink-0 rounded-full border border-black/10 bg-white/60 flex items-center justify-center"
                        title="Locked - Start scanning to earn badges!"
                      >
                        <Sparkles className="h-6 w-6 text-black/30" />
                      </div>
                    ))
                  )}
                  {/* Show next locked badge as preview */}
                  {unlockedBadges.length > 0 && unlockedBadges.length < 5 && lockedBadges.slice(0, 5 - unlockedBadges.length).map((badge) => (
                    <div
                      key={badge._id}
                      className="h-14 w-14 shrink-0 rounded-full border border-dashed border-black/20 bg-white/40 flex items-center justify-center opacity-50"
                      title={`Locked: ${badge.name}`}
                    >
                      {getBadgeIcon(badge.iconId, false)}
                    </div>
                  ))}
                </div>
                
                <div className="mt-3 text-xs text-black/55">
                  {unlockedBadges.length > 0 
                    ? `${unlockedBadges.length} badge${unlockedBadges.length !== 1 ? "s" : ""} earned • ${lockedBadges.length} more to unlock`
                    : "Scan prices to earn your first badge!"
                  }
                </div>
              </div>
            )}
            
            {/* Streaks section */}
            {achievementsTab === "streaks" && (
              <div className="mt-4">
                <div className="flex items-center gap-4 p-4 rounded-2xl bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200">
                  <div className="h-12 w-12 rounded-full bg-gradient-to-br from-orange-400 to-amber-500 flex items-center justify-center">
                    <Flame className="h-6 w-6 text-white" />
                  </div>
                  <div className="flex-1">
                    <div className="text-2xl font-bold text-orange-600">
                      {dailyScanStreak?.currentStreak ?? 0}
                    </div>
                    <div className="text-xs text-orange-600/70">Day streak</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold text-black/70">
                      {dailyScanStreak?.longestStreak ?? 0}
                    </div>
                    <div className="text-[11px] text-black/50">Best</div>
                  </div>
                </div>
                
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <div className={`p-2 rounded-xl text-center ${(dailyScanStreak?.currentStreak ?? 0) >= 3 ? "bg-amber-100 border border-amber-300" : "bg-black/5"}`}>
                    <div className="text-xs font-medium">3 days</div>
                    <div className="text-[10px] text-black/50">{(dailyScanStreak?.currentStreak ?? 0) >= 3 ? "✓" : "🔒"}</div>
                  </div>
                  <div className={`p-2 rounded-xl text-center ${(dailyScanStreak?.currentStreak ?? 0) >= 7 ? "bg-amber-100 border border-amber-300" : "bg-black/5"}`}>
                    <div className="text-xs font-medium">7 days</div>
                    <div className="text-[10px] text-black/50">{(dailyScanStreak?.currentStreak ?? 0) >= 7 ? "✓" : "🔒"}</div>
                  </div>
                  <div className={`p-2 rounded-xl text-center ${(dailyScanStreak?.currentStreak ?? 0) >= 30 ? "bg-amber-100 border border-amber-300" : "bg-black/5"}`}>
                    <div className="text-xs font-medium">30 days</div>
                    <div className="text-[10px] text-black/50">{(dailyScanStreak?.currentStreak ?? 0) >= 30 ? "✓" : "🔒"}</div>
                  </div>
                </div>
                
                <div className="mt-3 text-xs text-black/55">
                  Scan prices daily to build your streak and unlock rewards!
                </div>
              </div>
            )}
            
            {/* Cosmetics section */}
            {achievementsTab === "cosmetics" && (
              <div className="mt-4 space-y-3">
                {/* Frames */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Frame className="h-4 w-4 text-black/60" />
                    <span className="text-xs font-medium text-black/70">Frames</span>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {frameCosmetics.map((cosmetic) => (
                      <div
                        key={cosmetic._id}
                        className={`h-10 w-10 shrink-0 rounded-lg border ${
                          cosmetic.unlocked 
                            ? getTierColor(cosmetic.tier) 
                            : "border-black/10 bg-black/5 opacity-40"
                        } flex items-center justify-center`}
                        title={cosmetic.unlocked ? cosmetic.name : `Locked: ${cosmetic.name}`}
                      >
                        <Frame className={`h-4 w-4 ${cosmetic.unlocked ? "text-black/70" : "text-black/30"}`} />
                      </div>
                    ))}
                  </div>
                </div>
                
                {/* Backgrounds */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Palette className="h-4 w-4 text-black/60" />
                    <span className="text-xs font-medium text-black/70">Backgrounds</span>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {backgroundCosmetics.map((cosmetic) => (
                      <div
                        key={cosmetic._id}
                        className={`h-10 w-10 shrink-0 rounded-lg border ${
                          cosmetic.unlocked 
                            ? getTierColor(cosmetic.tier) 
                            : "border-black/10 bg-black/5 opacity-40"
                        } flex items-center justify-center`}
                        title={cosmetic.unlocked ? cosmetic.name : `Locked: ${cosmetic.name}`}
                      >
                        <Palette className={`h-4 w-4 ${cosmetic.unlocked ? "text-black/70" : "text-black/30"}`} />
                      </div>
                    ))}
                  </div>
                </div>
                
                {/* Effects & Accessories */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="h-4 w-4 text-black/60" />
                    <span className="text-xs font-medium text-black/70">Effects & Accessories</span>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {[...accessoryCosmetics, ...effectCosmetics].map((cosmetic) => (
                      <div
                        key={cosmetic._id}
                        className={`h-10 w-10 shrink-0 rounded-lg border ${
                          cosmetic.unlocked 
                            ? getTierColor(cosmetic.tier) 
                            : "border-black/10 bg-black/5 opacity-40"
                        } flex items-center justify-center`}
                        title={cosmetic.unlocked ? cosmetic.name : `Locked: ${cosmetic.name}`}
                      >
                        {cosmetic.type === "accessory" 
                          ? <Crown className={`h-4 w-4 ${cosmetic.unlocked ? "text-black/70" : "text-black/30"}`} />
                          : <Sparkles className={`h-4 w-4 ${cosmetic.unlocked ? "text-black/70" : "text-black/30"}`} />
                        }
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="mt-2 text-xs text-black/55">
                  Earn badges and build streaks to unlock cosmetics for your avatar!
                </div>
              </div>
            )}
          </div>
          
          {/* Contribution Stats */}
          {contributionStats && (
            <div className="mt-4 rounded-3xl border border-black/10 bg-white/70 p-5">
              <div className="text-sm font-semibold text-black mb-3">Your Contributions</div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-emerald-600" />
                    <span className="text-[11px] text-emerald-700">Price Scans</span>
                  </div>
                  <div className="text-lg font-bold text-emerald-700 mt-1">
                    {fmtInt(contributionStats.priceScans)}
                  </div>
                </div>
                <div className="rounded-2xl border border-blue-200 bg-blue-50 p-3">
                  <div className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-blue-600" />
                    <span className="text-[11px] text-blue-700">New Products</span>
                  </div>
                  <div className="text-lg font-bold text-blue-700 mt-1">
                    {fmtInt(contributionStats.newProducts)}
                  </div>
                </div>
                <div className="rounded-2xl border border-purple-200 bg-purple-50 p-3">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-purple-600" />
                    <span className="text-[11px] text-purple-700">Posts</span>
                  </div>
                  <div className="text-lg font-bold text-purple-700 mt-1">
                    {fmtInt(contributionStats.communityPosts)}
                  </div>
                </div>
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-amber-600" />
                    <span className="text-[11px] text-amber-700">Total Points</span>
                  </div>
                  <div className="text-lg font-bold text-amber-700 mt-1">
                    {fmtInt(contributionStats.totalPoints)}
                  </div>
                </div>
              </div>
            </div>
          )}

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
