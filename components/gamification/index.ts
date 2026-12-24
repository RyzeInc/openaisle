export {
  BadgeArt,
  BADGE_ART_REGISTRY,
  isBadgeSlug,
  type BadgeArtMetadata,
  type BadgeArtProps,
  type BadgeCategory,
  type BadgeSlug,
  type BadgeState,
  type BadgeTier,
} from "./BadgeArt";

export {
  Avatar,
  AvatarArtLayer,
  COSMETIC_ART_REGISTRY,
  COSMETIC_SLUGS,
  CosmeticPreview,
  isCosmeticSlug,
  resolveAvatarCosmetics,
  type AvatarProps,
  type AvatarState,
  type CosmeticArtMetadata,
  type CosmeticPreviewProps,
  type CosmeticSlug,
  type CosmeticTier,
  type CosmeticType,
} from "./Avatar";

export {
  AVATAR_COLOR_LABELS,
  AVATAR_COLOR_SLOTS,
  AVATAR_EQUIPMENT_SLOTS,
  AVATAR_PART_MANIFEST,
  AVATAR_SCHEMA_VERSION,
  AVATAR_SLOT_LABELS,
  DEFAULT_AVATAR_COLORS,
  DEFAULT_AVATAR_CUSTOMIZATION,
  DEFAULT_AVATAR_PARTS,
  isAvatarColorSlot,
  isAvatarEquipmentSlot,
  isHexColor,
  resolveAvatarCustomization,
  type AvatarColors,
  type AvatarColorSlot,
  type AvatarCustomization,
  type AvatarCustomizationInput,
  type AvatarEquipmentSlot,
  type AvatarParts,
} from "@/lib/avatarCustomization";

export {
  RewardCelebration,
  type RewardCelebrationBadge,
  type RewardCelebrationProps,
} from "./RewardCelebration";
