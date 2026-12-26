import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";

import { BeanAvatar } from "@/components/gamification/BeanAvatar";
import { BEAN_CROPS, BEAN_RIG } from "@/components/gamification/bean/rig";
import type { AssetSlot, BeanAsset } from "@/lib/beanReferences";

// Rasterize small details close up, before trimming. A full-board render of
// a tiny expression would only give us a handful of pixels to enlarge.
const [x, y] = BEAN_RIG.mouth;
const closeUps: Partial<Record<AssetSlot, string>> = {
  mouth: `${x - 20} ${y - 20} 40 40`,
  eyes: BEAN_CROPS.eyes,
  face: BEAN_CROPS.face,
  beard: BEAN_CROPS.beard,
};

export function thumbnail({ slot, solo }: BeanAsset, size: number) {
  const markup = renderToStaticMarkup(
    <BeanAvatar
      {...solo}
      isolated={slot === "outfit" ? undefined : slot}
      grain={false}
      view={closeUps[slot]}
      size={600}
    />,
  );
  return sharp(Buffer.from(markup)).trim().resize(size, size, { fit: "contain", background: "transparent" });
}
