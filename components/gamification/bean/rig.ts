import type { BeanLook, BeanSlot } from "@/lib/beanAvatar";

export type BeanFoot = "far" | "near";

const crown = "C70.8 65.7 84.2 43.6 116 43.4C147.7 43.3 163.4 62.7 170.6 87.9";

/** Bean faces slightly left, so the character's right hand is on our left.
 * All masks, attachment points and crops use the unscaled 236 × 236 artboard. */
export const BEAN_RIG = Object.freeze({
  body:
    "M59.1 166.6C59.1 145.7 60.1 116.2 65.4 91.1" +
    crown +
    "C176.3 107.5 179.5 128.5 180 148.1C180.45 165.74 182.9 183.6 172.6 196.5C164.2 207 144.4 208.5 120.1 207.8C99.27 207.2 73 204.6 64.7 192.7C60.55 186.75 59.1 177.3 59.1 166.6Z",
  crownContour: "M65.4 91.1" + crown,
  origin: [118, 194],
  ground: [118, 219],
  faceOrigin: [106, 100],
  farStrap: [59, 113],
  nearStrap: [173, 106],
  nearArm:
    "M155.1 147C155.1 130.7 162.9 114.1 170.9 114.1C176.3 114.1 183.1 127.2 186.7 136.9C189.04 143.2 190.05 150.6 190.05 156.1C190.05 169.4 181.6 181.5 172.6 181.5C161.2 181.5 155.1 166.8 155.1 147Z",
  farArm: "M64 119.6C57 119.6 46 142.2 46 156.4C46 164.6 50.9 171.2 57.8 171.2C64.6 171.2 68 163 68 148L68 127Z",
  // The same two arms bent at the elbow to carry something. Each starts at its resting
  // shoulder, then the forearm comes forward so the object sits behind it.
  // The far upper arm stays behind Bean. Only its forearm comes round in front.
  heldFarArm:
    "M64 119.6C57 119.6 45 142 45 157C45 171 53 179 65 179C72 179.3 77 178 80.5 175.5C88 169.5 85.5 158.5 76 159C72 159 69 157 68 150L68 127Z",
  heldFarForearm:
    "M45 157C45 171 53 179 65 179C72 179.3 77 178 80.5 175.5C88 169.5 85.5 158.5 76 159C70 159.3 65 160 62 155C58 149 49 148.5 45 157Z",
  heldNearArm:
    "M155.1 147C155.1 130.7 162.9 114.1 170.9 114.1C176.3 114.1 183.1 127.2 186.7 136.9C189.04 143.2 190.05 150.6 190.05 156.1C190.05 172 181 184 168 184.5C159 185 152 184.5 147 181.5C138.5 175.5 140 163 150 162.5C155 162.2 157.5 160 156.5 155.5C155.8 152.5 155.1 150 155.1 147Z",
  bareFarFoot:
    "M71 206.1C71 198.9 79.8 193.2 89.2 193.2C98.9 193.2 104.8 198 104.8 204.1C104.8 211.8 96.3 216.1 86.1 216.1C77.2 216.1 71 212.4 71 206.1Z",
  bareNearFoot:
    "M133.3 207.7C133.3 200.2 140.3 195.5 149 195.5C158 195.5 166.2 200.6 166.2 207.9C166.2 214.7 159.8 218.6 149.6 218.6C139.3 218.6 133.3 214.1 133.3 207.7Z",
  neckline: "M58 114C69 124 85 129 104 130C124 131 153 121 172 112Q177 112 180 115",
  waist: "M59 166C80 176 141 179 180 164",
  // The original tote illustration has its own larger coordinate system.
  toteTransform: "translate(12 -5) scale(.174 .198)",
  farFoot: [87, 210],
  nearFoot: [149, 212],
  farEye: [84, 99],
  nearEye: [129, 100],
  mouth: [106, 116],
  farArmRoot: [64, 119.6],
  nearArmRoot: [170.9, 114.1],
} as const);

export function footAnchor(side: BeanFoot) {
  return side === "near" ? BEAN_RIG.nearFoot : BEAN_RIG.farFoot;
}

export const SCENE = { x: 13.9, y: 7, scale: 0.88 } as const;
export const SCENE_TRANSFORM = `translate(${SCENE.x} ${SCENE.y}) scale(${SCENE.scale})`;

/** Close-up viewBox for each category, used by the tiles and by Zoom. */
export const BEAN_CROPS: Partial<Record<BeanSlot, string>> = {
  face: "49 55 134 100",
  eyes: "55 62 106 77",
  beard: "54 75 112 83",
  mouth: "61 80 90 65",
  glasses: "50 65 134 91",
  hair: "22 3 194 170",
  shoes: "41 169 155 70",
  hat: "14 0 204 111",
  top: "29 68 178 153",
  bottom: "36 142 165 86",
  right: "0 80 125 125",
  left: "83 97 153 132",
};
export const FULL_VIEW = "0 0 236 236";

export function beanCrop(slot: BeanSlot, choice: number) {
  // The kite hangs a full string above the hand. Keep the shorter props close up.
  return slot === "right" && choice === 4 ? "0 20 125 188" : BEAN_CROPS[slot];
}

/** In front of a background the character is drawn at 88%, so a close-up has to follow it. */
export function viewOnBackground(view: string) {
  const offset = [SCENE.x, SCENE.y, 0, 0];
  return view
    .split(" ")
    .map((value, i) => Number(value) * SCENE.scale + offset[i])
    .join(" ");
}

/** These choices affect only composition. Never mutate or discard saved choices. */
export function fitBean({ top, bottom, hat }: BeanLook) {
  const outerwear = [3, 5, 8].includes(top);
  return {
    outerwear,
    topOverWaist: outerwear || top === 2,
    belt: bottom === 10,
    tuck: bottom > 0 && bottom !== 10,
    skirt: [2, 7, 8, 9].includes(bottom) || (top === 7 && (bottom === 0 || bottom === 10)),
    openCrown: [0, 6, 7, 9, 11].includes(hat),
  };
}
