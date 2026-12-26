import { DEFAULT_BEAN_AVATAR, type BeanAvatarData } from "@/lib/beanAvatar";

import { BeanAvatar } from "./BeanAvatar";

/** A person's avatar as it appears around the app. */
export function Avatar({
  screenName,
  avatar,
  size = 64,
  className = "",
}: {
  screenName: string;
  /** Falls back to the starting look while loading or when none is saved. */
  avatar?: BeanAvatarData | null;
  size?: number;
  className?: string;
}) {
  const { look, background } = avatar ?? DEFAULT_BEAN_AVATAR;
  return (
    <BeanAvatar
      look={look}
      background={background}
      size={size}
      grain={size >= 96}
      label={`${screenName.trim() || "OpenAisle member"}'s avatar`}
      className={`block shrink-0 ${className}`}
    />
  );
}
