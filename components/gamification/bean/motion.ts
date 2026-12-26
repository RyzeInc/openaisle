import { BEAN_RIG, footAnchor, type BeanFoot } from "./rig";

/** One walk cycle, from 0 to 1. Resting avatars omit the phase. */
function walkFoot(phase: number, side: BeanFoot) {
  const t = (phase + (side === "near" ? 0.5 : 0)) % 1;
  const stance = 0.6;
  const reach = side === "near" ? 6.5 : 5.5;
  // The planted foot travels back along the ground in the in-place preview.
  if (t < stance) return { x: ((t / stance) * 2 - 1) * reach, lift: 0, angle: 0 };

  const swing = (t - stance) / (1 - stance);
  const arc = Math.sin(swing * Math.PI);
  return {
    x: reach * Math.cos(swing * Math.PI),
    lift: arc * (side === "near" ? 7 : 6),
    angle: arc * Math.cos(swing * Math.PI) * 13,
  };
}

export function beanWalk(phase: number) {
  const cycle = ((phase % 1) + 1) % 1;
  const far = walkFoot(cycle, "far");
  const near = walkFoot(cycle, "near");
  return {
    far,
    near,
    rise: Math.max(far.lift, near.lift) * 0.26,
    lean: Math.sin(cycle * Math.PI * 2) * 1.7,
  };
}

export function walkTransforms(phase?: number) {
  if (phase === undefined || !Number.isFinite(phase)) return;
  const frame = beanWalk(phase);
  const [x, y] = BEAN_RIG.origin;
  const footTransform = (side: BeanFoot) => {
    const { x, lift, angle } = frame[side];
    const [px, py] = footAnchor(side);
    return `translate(${x} ${-lift}) rotate(${angle} ${px} ${py})`;
  };
  return {
    body: `translate(0 ${-frame.rise}) rotate(${frame.lean} ${x} ${y})`,
    far: footTransform("far"),
    near: footTransform("near"),
  };
}
