"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { SignedIn, SignedOut, SignInButton, useClerk, useAuth } from "@clerk/nextjs";
import { useQuery, useMutation } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { Avatar, CosmeticPreview, isCosmeticSlug } from "@/components/gamification/Avatar";
import { BadgeArt, type BadgeTier } from "@/components/gamification/BadgeArt";
import { RewardCelebration } from "@/components/gamification/RewardCelebration";
import AvatarStudio from "@/components/profile/AvatarStudio";
import ScreenNamePicker from "@/components/profile/ScreenNamePicker";
import {
  isAvatarEquipmentSlot,
  type AvatarColorSlot,
  type AvatarEquipmentSlot,
} from "@/lib/avatarCustomization";
import { 
  ChevronRight, 
  LogOut, 
  Shield, 
  Sparkles,
  Trophy,
  Target,
  Users,
  Zap,
  Crown,
  Palette,
  Frame,
  Check,
  LockKeyhole,
  BarChart3,
} from "lucide-react";

function fmtInt(n: number) {
  return Intl.NumberFormat().format(n);
}

function daysSince(ts: number) {
  const d = Math.floor((Date.now() - ts) / (24 * 60 * 60 * 1000));
  return Math.max(0, d);
}

type AchievementTab = "badges" | "streaks" | "cosmetics";
type CosmeticType =
  | "frame"
  | "accessory"
  | "effect"
  | AvatarEquipmentSlot;

interface ProfileCosmetic {
  _id: Id<"avatarCosmetics">;
  slug: string;
  name: string;
  description: string;
  type: CosmeticType;
  tier: "common" | "rare" | "epic" | "legendary";
  unlockMethod: "badge" | "streak" | "points" | "default";
  unlockRequirement?: string;
  unlocked: boolean;
  equipped: boolean;
}

interface ProfileBadge {
  slug: string;
  name: string;
  description: string;
  category: "contribution" | "streak" | "community" | "milestone";
  tier: BadgeTier;
  pointsAwarded: number;
  unlockThreshold?: number;
  unlocked: boolean;
  unlockedAt?: number;
}

const STREAK_MILESTONES = [
  { slug: "streak_starter", days: 3, tier: "bronze" },
  { slug: "week_warrior", days: 7, tier: "silver" },
  { slug: "streak_champion", days: 30, tier: "gold" },
] as const;

const EMPTY_BADGE_SLUGS = [
  "first_scan",
  "price_pioneer",
  "price_hunter",
  "price_master",
  "helpful_neighbor",
] as const;

function cosmeticRequirement(cosmetic: ProfileCosmetic) {
  if (cosmetic.unlockMethod === "default") return "Available from the start";
  if (cosmetic.unlockMethod === "points") {
    return `${cosmetic.unlockRequirement ?? "0"} points`;
  }
  if (cosmetic.unlockMethod === "streak") {
    return `${cosmetic.unlockRequirement ?? "0"}-day streak`;
  }
  return `Earn ${cosmetic.unlockRequirement?.replaceAll("_", " ") ?? "its badge"}`;
}

function CosmeticShelf({
  label,
  icon,
  cosmetics,
  pendingSlug,
  onSelect,
}: {
  label: string;
  icon: ReactNode;
  cosmetics: ProfileCosmetic[];
  pendingSlug: string | null;
  onSelect: (cosmetic: ProfileCosmetic) => void;
}) {
  return (
    <section>
      <div className="mb-2 flex items-center gap-2">
        {icon}
        <span className="text-xs font-semibold text-black/70">{label}</span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {cosmetics.map((cosmetic) => {
          const cosmeticSlug = isCosmeticSlug(cosmetic.slug) ? cosmetic.slug : null;
          const requirement = cosmeticRequirement(cosmetic);
          const isPending = pendingSlug === cosmetic.slug;
          const title = cosmetic.equipped
            ? `${cosmetic.name}, equipped. Activate to remove.`
            : cosmetic.unlocked
              ? `${cosmetic.name}. Activate to equip.`
              : `${cosmetic.name}, locked: ${requirement}`;

          return (
            <button
              key={cosmetic._id}
              type="button"
              onClick={() => onSelect(cosmetic)}
              disabled={pendingSlug !== null}
              aria-label={title}
              aria-pressed={cosmetic.equipped}
              title={title}
              className={`relative grid h-14 w-14 shrink-0 place-items-center rounded-2xl border bg-white/80 transition ${
                cosmetic.equipped
                  ? "border-emerald-600 ring-2 ring-emerald-500/25"
                  : cosmetic.unlocked
                    ? "border-black/15 hover:-translate-y-0.5 hover:border-black/30"
                    : "border-black/10 opacity-60"
              } ${isPending ? "animate-pulse" : ""}`}
            >
              {cosmeticSlug ? (
                <CosmeticPreview
                  slug={cosmeticSlug}
                  size={48}
                  locked={!cosmetic.unlocked}
                  selected={cosmetic.equipped}
                />
              ) : (
                <Sparkles className="h-5 w-5 text-black/30" />
              )}
              {cosmetic.equipped && (
                <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-emerald-700 text-white shadow-sm">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              )}
              {!cosmetic.unlocked && (
                <span className="absolute bottom-0.5 right-0.5 grid h-5 w-5 place-items-center rounded-full border border-black/10 bg-white text-black/60">
                  <LockKeyhole className="h-3 w-3" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default function ProfileTab() {
  const { signOut } = useClerk();
  const { isSignedIn, isLoaded } = useAuth();
  const me = useQuery(api.users.getMyProfile, {});
  
  // Only run achievements queries when auth is fully loaded AND user is signed in
  const shouldQueryAchievements = isLoaded && isSignedIn === true;
  
  // Achievements queries - only run when signed in
  const badgesData = useQuery(
    api.achievements.getMyBadges, 
    shouldQueryAchievements ? {} : "skip"
  );
  const streaksData = useQuery(
    api.achievements.getMyStreaks, 
    shouldQueryAchievements ? {} : "skip"
  );
  const cosmeticsData = useQuery(
    api.achievements.getMyCosmetics, 
    shouldQueryAchievements ? {} : "skip"
  );
  const avatarCustomization = useQuery(
    api.avatarCustomization.getMine,
    shouldQueryAchievements ? {} : "skip",
  );
  const contributionStats = useQuery(
    api.achievements.getContributionStats, 
    shouldQueryAchievements ? {} : "skip"
  );
  
  // Achievements seed mutation (for initial setup only)
  const seedAchievements = useMutation(api.achievements.seedAllAchievements);
  const equipCosmetic = useMutation(api.achievements.equipCosmetic);
  const unequipCosmeticType = useMutation(api.achievements.unequipCosmeticType);
  const purchaseCosmetic = useMutation(api.achievements.purchaseCosmetic);
  const setAvatarPart = useMutation(api.avatarCustomization.setPart);
  const setAvatarColor = useMutation(api.avatarCustomization.setColor);
  const resetAvatar = useMutation(api.avatarCustomization.resetMine);
  
  // Achievements tab state
  const [achievementsTab, setAchievementsTab] = useState<AchievementTab>("badges");
  const [selectedBadgeSlug, setSelectedBadgeSlug] = useState<string | null>(null);
  const [celebrationBadge, setCelebrationBadge] = useState<ProfileBadge | null>(null);
  const [pendingCosmeticSlug, setPendingCosmeticSlug] = useState<string | null>(null);
  const [cosmeticNotice, setCosmeticNotice] = useState<string | null>(null);
  const [pendingAvatarControl, setPendingAvatarControl] = useState<string | null>(null);

  const profile = me?.profile;
  const stats = me?.stats;
  const user = me?.user;

  const screenName = profile?.screenName ?? null;
  const [pickerOpen, setPickerOpen] = useState(false);

  const accountAge = useMemo(
    () => (user?.createdAt ? `${daysSince(user.createdAt)}d` : "—"),
    [user],
  );
  
  // Auto-seed achievements data on first load if empty
  const [achievementsSeeded, setAchievementsSeeded] = useState(false);
  useEffect(() => {
    // If signed in and badges data loaded but empty, seed the achievements
    const missingAvatarDefaults =
      cosmeticsData !== undefined &&
      !cosmeticsData.cosmetics.some((cosmetic) => cosmetic.slug === "top_market_overalls");
    if (
      shouldQueryAchievements &&
      badgesData &&
      (badgesData.badges.length === 0 || missingAvatarDefaults) &&
      !achievementsSeeded
    ) {
      setAchievementsSeeded(true);
      seedAchievements({}).catch(console.error);
    }
  }, [shouldQueryAchievements, badgesData, cosmeticsData, achievementsSeeded, seedAchievements]);
  
  // Get daily scan streak
  const dailyScanStreak = streaksData?.find(s => s.streakType === "daily_scan");
  
  // Get unlocked badges (up to 5 for display)
  const allBadges = (badgesData?.badges ?? []) as ProfileBadge[];
  const unlockedBadges = allBadges.filter((badge) => badge.unlocked);
  const lockedBadges = allBadges.filter((badge) => !badge.unlocked);
  const newestUnlockedBadge = [...unlockedBadges].sort(
    (a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0),
  )[0];
  const selectedBadge =
    allBadges.find((badge) => badge.slug === selectedBadgeSlug) ??
    newestUnlockedBadge ??
    lockedBadges[0];
  
  // Get cosmetics by type
  const allCosmetics = (cosmeticsData?.cosmetics ?? []) as ProfileCosmetic[];
  const frameCosmetics = allCosmetics.filter((cosmetic) => cosmetic.type === "frame");
  const backgroundCosmetics = allCosmetics.filter((cosmetic) => cosmetic.type === "background");
  const accessoryCosmetics = allCosmetics.filter((cosmetic) => cosmetic.type === "accessory");
  const effectCosmetics = allCosmetics.filter((cosmetic) => cosmetic.type === "effect");
  const equippedCosmeticSlugs = allCosmetics
    .filter(
      (cosmetic) =>
        cosmetic.equipped &&
        !isAvatarEquipmentSlot(cosmetic.type),
    )
    .map((cosmetic) => cosmetic.slug);

  useEffect(() => {
    if (!selectedBadgeSlug && newestUnlockedBadge) {
      setSelectedBadgeSlug(newestUnlockedBadge.slug);
    }
  }, [newestUnlockedBadge, selectedBadgeSlug]);

  useEffect(() => {
    if (!profile?._id || unlockedBadges.length === 0) return;

    const storageKey = `openaisle:seen-badges:${profile._id}`;
    const currentSlugs = unlockedBadges.map((badge) => badge.slug);
    const stored = window.localStorage.getItem(storageKey);
    const seen = new Set<string>(stored ? JSON.parse(stored) as string[] : []);
    const newlyUnlocked = unlockedBadges
      .filter((badge) => !seen.has(badge.slug))
      .sort((a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0));

    /**
     * Celebrate anything we haven't shown before.
     *
     * The previous rule also required either a prior localStorage entry or an
     * unlock within the last 10 minutes, which meant a brand-new profile's
     * very first badge — the one most worth celebrating — was silently
     * swallowed. Tracking seen slugs is enough on its own to avoid repeats.
     */
    const mostRecent = newlyUnlocked[0];
    if (mostRecent) {
      setCelebrationBadge(mostRecent);
    }

    window.localStorage.setItem(storageKey, JSON.stringify(currentSlugs));
  }, [profile?._id, unlockedBadges]);

  const handleCosmeticSelection = async (cosmetic: ProfileCosmetic) => {
    if (pendingCosmeticSlug) return;

    setPendingCosmeticSlug(cosmetic.slug);
    setCosmeticNotice(null);

    try {
      if (isAvatarEquipmentSlot(cosmetic.type)) {
        if (!cosmetic.unlocked) {
          setCosmeticNotice(`Locked: ${cosmeticRequirement(cosmetic)}.`);
          return;
        }
        await setAvatarPart({ slot: cosmetic.type, slug: cosmetic.slug });
        setCosmeticNotice(`${cosmetic.name} equipped.`);
        return;
      }

      if (cosmetic.equipped) {
        await unequipCosmeticType({ type: cosmetic.type });
        setCosmeticNotice(`${cosmetic.name} removed.`);
        return;
      }

      if (cosmetic.unlocked) {
        await equipCosmetic({ cosmeticId: cosmetic._id });
        setCosmeticNotice(`${cosmetic.name} equipped.`);
        return;
      }

      if (cosmetic.unlockMethod !== "points") {
        setCosmeticNotice(`Locked: ${cosmeticRequirement(cosmetic)}.`);
        return;
      }

      const cost = Number.parseInt(cosmetic.unlockRequirement ?? "0", 10);
      if ((stats?.communityPoints ?? 0) < cost) {
        setCosmeticNotice(`You need ${fmtInt(cost)} points to unlock ${cosmetic.name}.`);
        return;
      }

      await purchaseCosmetic({ cosmeticId: cosmetic._id });
      await equipCosmetic({ cosmeticId: cosmetic._id });
      setCosmeticNotice(`${cosmetic.name} unlocked and equipped.`);
    } catch (error) {
      setCosmeticNotice(error instanceof Error ? error.message : "Could not update that cosmetic.");
    } finally {
      setPendingCosmeticSlug(null);
    }
  };

  const handleAvatarPartChange = async (slot: AvatarEquipmentSlot, slug: string) => {
    setPendingAvatarControl(slot);
    setCosmeticNotice(null);
    try {
      await setAvatarPart({ slot, slug });
      setCosmeticNotice(`${slot.replaceAll("_", " ")} updated.`);
    } catch (error) {
      setCosmeticNotice(error instanceof Error ? error.message : "Could not update that avatar part.");
    } finally {
      setPendingAvatarControl(null);
    }
  };

  const handleAvatarColorChange = async (slot: AvatarColorSlot, value: string) => {
    setPendingAvatarControl(slot);
    setCosmeticNotice(null);
    try {
      await setAvatarColor({ slot, value });
      setCosmeticNotice(`${slot.replaceAll("_", " ")} color updated.`);
    } catch (error) {
      setCosmeticNotice(error instanceof Error ? error.message : "Could not update that avatar color.");
    } finally {
      setPendingAvatarControl(null);
    }
  };

  const handleAvatarReset = async () => {
    setPendingAvatarControl("reset");
    setCosmeticNotice(null);
    try {
      await resetAvatar({});
      setCosmeticNotice("Avatar reset to the Market Buddy defaults.");
    } catch (error) {
      setCosmeticNotice(error instanceof Error ? error.message : "Could not reset the avatar.");
    } finally {
      setPendingAvatarControl(null);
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
              <Avatar
                screenName={screenName ?? ""}
                avatarId={profile?.avatarId ?? "default"}
                equippedCosmetics={equippedCosmeticSlugs}
                customization={avatarCustomization}
                size={120}
              />
              <div className="min-w-0 flex-1">
                {/* Skeleton while the profile resolves, matching the rest of the app */}
                {screenName === null ? (
                  <div
                    className="h-5 w-32 animate-pulse rounded bg-black/10"
                    aria-label="Loading screen name"
                  />
                ) : (
                  <div className="truncate text-base font-semibold text-black">
                    {screenName}
                  </div>
                )}
                <div className="mt-0.5 text-xs text-black/60">Aisle Scout identity</div>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                disabled={screenName === null}
                className="rounded-2xl border border-black/10 bg-white/80 px-3 py-2 text-xs font-semibold text-black/80 hover:bg-white disabled:opacity-50"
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
                <div className="flex gap-2.5 overflow-x-auto px-0.5 pb-2 pt-1">
                  {allBadges.length > 0
                    ? allBadges.map((badge) => {
                        const selected = selectedBadge?.slug === badge.slug;
                        const state = badge.unlocked
                          ? selected
                            ? "featured"
                            : "unlocked"
                          : "locked";

                        return (
                          <button
                            key={badge.slug}
                            type="button"
                            onClick={() => setSelectedBadgeSlug(badge.slug)}
                            aria-pressed={selected}
                            aria-label={`${badge.name}, ${badge.unlocked ? "earned" : "locked"}`}
                            className={`grid h-16 w-16 shrink-0 place-items-center rounded-2xl transition ${
                              selected ? "bg-amber-50 ring-2 ring-amber-400/35" : "hover:bg-black/[0.03]"
                            }`}
                          >
                            <BadgeArt
                              slug={badge.slug}
                              tier={badge.tier}
                              category={badge.category}
                              state={state}
                              size={58}
                              title=""
                            />
                          </button>
                        );
                      })
                    : EMPTY_BADGE_SLUGS.map((slug) => (
                        <div
                          key={slug}
                          className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-black/[0.025]"
                        >
                          <BadgeArt slug={slug} state="locked" size={56} title="" />
                        </div>
                      ))}
                </div>

                {selectedBadge && (
                  <div className="mt-3 rounded-2xl border border-black/10 bg-[#FCFAF5] p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-black">{selectedBadge.name}</div>
                        <p className="mt-1 text-xs leading-relaxed text-black/60">
                          {selectedBadge.description}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-black/[0.06] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-black/55">
                        {selectedBadge.tier}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      <span className={selectedBadge.unlocked ? "font-semibold text-emerald-700" : "text-black/45"}>
                        {selectedBadge.unlocked ? "Earned" : "Locked"}
                      </span>
                      <span className="font-semibold text-amber-700">
                        +{fmtInt(selectedBadge.pointsAwarded)} points
                      </span>
                    </div>
                  </div>
                )}

                <div className="mt-3 text-xs text-black/55">
                  {unlockedBadges.length > 0
                    ? `${unlockedBadges.length} earned · ${lockedBadges.length} left to discover`
                    : "Scan prices to earn your first badge!"}
                </div>
              </div>
            )}
            
            {/* Streaks section */}
            {achievementsTab === "streaks" && (
              <div className="mt-4">
                <div className="flex items-center gap-4 rounded-2xl border border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50 p-4">
                  <BadgeArt
                    slug={
                      (dailyScanStreak?.currentStreak ?? 0) >= 30
                        ? "streak_champion"
                        : (dailyScanStreak?.currentStreak ?? 0) >= 7
                          ? "week_warrior"
                          : "streak_starter"
                    }
                    state={(dailyScanStreak?.currentStreak ?? 0) > 0 ? "featured" : "locked"}
                    size={58}
                    title="Current daily scanning streak"
                  />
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
                  {STREAK_MILESTONES.map((milestone) => {
                    const earned = (dailyScanStreak?.currentStreak ?? 0) >= milestone.days;
                    return (
                      <div
                        key={milestone.slug}
                        className={`flex flex-col items-center rounded-xl border p-2 text-center ${
                          earned
                            ? "border-amber-300 bg-amber-100"
                            : "border-transparent bg-black/5"
                        }`}
                      >
                        <BadgeArt
                          slug={milestone.slug}
                          tier={milestone.tier}
                          state={earned ? "miniature" : "locked"}
                          size={42}
                          title=""
                        />
                        <div className="mt-1 text-[11px] font-semibold">{milestone.days} days</div>
                        <div className="text-[9px] text-black/50">{earned ? "Earned" : "Locked"}</div>
                      </div>
                    );
                  })}
                </div>
                
                <div className="mt-3 text-xs text-black/55">
                  Scan prices daily to build your streak and unlock rewards!
                </div>
              </div>
            )}
            
            {/* Cosmetics section */}
            {achievementsTab === "cosmetics" && (
              <div className="mt-4">
                <div className="mb-4 flex flex-col items-center gap-3 rounded-3xl border border-black/10 bg-[#FCFAF5] p-5 text-center sm:flex-row sm:text-left">
                  <Avatar
                    screenName={screenName ?? ""}
                    avatarId={profile?.avatarId ?? "default"}
                    equippedCosmetics={equippedCosmeticSlugs}
                    customization={avatarCustomization}
                    size={180}
                    state="featured"
                  />
                  <div>
                    <div className="text-sm font-bold text-black">Your Aisle Scout</div>
                    <p className="mt-1 text-xs leading-relaxed text-black/55">
                      Choose a background, frame, accessory, and effect. Tap an equipped item to remove it.
                    </p>
                  </div>
                </div>

                <AvatarStudio
                  customization={avatarCustomization}
                  items={allCosmetics}
                  pendingControl={pendingAvatarControl}
                  onPartChange={(slot, slug) => void handleAvatarPartChange(slot, slug)}
                  onColorChange={(slot, value) => void handleAvatarColorChange(slot, value)}
                  onReset={() => void handleAvatarReset()}
                />

                <div className="mt-4 space-y-4">
                  <CosmeticShelf
                    label="Frames"
                    icon={<Frame className="h-4 w-4 text-black/55" />}
                    cosmetics={frameCosmetics}
                    pendingSlug={pendingCosmeticSlug}
                    onSelect={(cosmetic) => void handleCosmeticSelection(cosmetic)}
                  />
                  <CosmeticShelf
                    label="Backgrounds"
                    icon={<Palette className="h-4 w-4 text-black/55" />}
                    cosmetics={backgroundCosmetics}
                    pendingSlug={pendingCosmeticSlug}
                    onSelect={(cosmetic) => void handleCosmeticSelection(cosmetic)}
                  />
                  <CosmeticShelf
                    label="Accessories"
                    icon={<Crown className="h-4 w-4 text-black/55" />}
                    cosmetics={accessoryCosmetics}
                    pendingSlug={pendingCosmeticSlug}
                    onSelect={(cosmetic) => void handleCosmeticSelection(cosmetic)}
                  />
                  <CosmeticShelf
                    label="Effects"
                    icon={<Sparkles className="h-4 w-4 text-black/55" />}
                    cosmetics={effectCosmetics}
                    pendingSlug={pendingCosmeticSlug}
                    onSelect={(cosmetic) => void handleCosmeticSelection(cosmetic)}
                  />
                </div>

                {cosmeticNotice && (
                  <div
                    role="status"
                    className="mt-4 rounded-xl border border-black/10 bg-white/75 px-3 py-2 text-xs text-black/65"
                  >
                    {cosmeticNotice}
                  </div>
                )}

                <div className="mt-4 text-xs text-black/55">
                  Earn badges and streaks—or spend contribution points—to unlock more.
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
            {/*
              The market dashboard has no tab of its own — this is the only
              route into it from inside the app.
            */}
            <Link
              href="/market"
              className="flex items-center justify-between px-5 py-4 hover:bg-black/[0.03] border-b border-black/10"
            >
              <div className="flex items-center gap-3">
                <BarChart3 className="h-5 w-5 text-black/60" />
                <div>
                  <div className="text-sm font-semibold text-black">Market data</div>
                  <div className="text-xs text-black/60">
                    Price trends, movers and store comparisons
                  </div>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-black/40" />
            </Link>

            <Link
              href="/account"
              className="flex items-center justify-between px-5 py-4 hover:bg-black/[0.03]"
            >
              <div className="flex items-center gap-3">
                <Shield className="h-5 w-5 text-black/60" />
                <div>
                  <div className="text-sm font-semibold text-black">Account & Security</div>
                  <div className="text-xs text-black/60">Email, phone, sign-in methods</div>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-black/40" />
            </Link>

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


        </SignedIn>
      </div>

      <SignedIn>
        <ScreenNamePicker
          open={pickerOpen}
          current={profile?.screenName ?? ""}
          onClose={() => setPickerOpen(false)}
        />
      </SignedIn>

      {celebrationBadge && (
        <RewardCelebration
          open
          onClose={() => setCelebrationBadge(null)}
          badge={{
            slug: celebrationBadge.slug,
            name: celebrationBadge.name,
            description: celebrationBadge.description,
            tier: celebrationBadge.tier,
            points: celebrationBadge.pointsAwarded,
          }}
        />
      )}
    </div>
  );
}
