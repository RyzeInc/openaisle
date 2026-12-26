/** The object's origin and angle on the rig artboard. */
type Carry = readonly [x: number, y: number, angle: number];

// Bean has no hands. He bends an arm around what he carries, keeping it close: the
// object goes down first and the forearm crosses its handle, stem or base.
export const HAND_POSES = {
  right: [
    null,
    [72, 168, 0], // Coffee
    [74, 161, -24], // Baguette
    [74, 159, -10], // Carrot
    [76, 167, -20], // Kite
    [69, 167, 14], // Frying pan
    [79, 167, -76], // Dumbbell
    [75, 166, -2], // Sunflower
    [72, 165, 0], // Ice cream
    [78, 156, -6], // Basketball
    [69, 167, 12], // Whisk
  ],
  left: [
    null,
    null, // The market tote is drawn against the body already.
    [164, 198, 4], // Basket
    [143, 159, -5], // Milk carton
    [142, 159, -10], // Apple
    [143, 158, -10], // Receipt
    [143, 157, -12], // Phone
    [142, 159, -6], // Honey jar
    [143, 162, -20], // Bouquet
    [143, 160, -4], // Juice cup
    [142, 156, -8], // Recipe book
    [141, 160, -12], // Avocado
  ],
} as const satisfies Record<"right" | "left", readonly (Carry | null)[]>;

export function handPose(side: "right" | "left", choice: number) {
  return HAND_POSES[side][choice] ?? null;
}
