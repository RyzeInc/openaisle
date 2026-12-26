import { BEAN_RIG, SCENE_TRANSFORM } from "@/components/gamification/bean/rig";

const marks = [
  ["Body pivot", BEAN_RIG.origin],
  ["Face origin", BEAN_RIG.faceOrigin],
  ["Far strap", BEAN_RIG.farStrap],
  ["Near strap", BEAN_RIG.nearStrap],
  ["Far arm attachment", BEAN_RIG.farArmRoot],
  ["Near arm attachment", BEAN_RIG.nearArmRoot],
  ["Far foot pivot", BEAN_RIG.farFoot],
  ["Near foot pivot", BEAN_RIG.nearFoot],
] as const;

export function RigOverlay({ view, scene }: { view: string; scene: boolean }) {
  const [gx, gy] = BEAN_RIG.ground;
  return (
    <svg className="rig-overlay" viewBox={view} role="img" aria-label="Bean body contours and attachment points">
      <g transform={scene ? SCENE_TRANSFORM : undefined} fill="none" stroke="#287b73" strokeWidth={1.1}>
        <path d={BEAN_RIG.body} strokeDasharray="3 3" />
        <path d={BEAN_RIG.crownContour} stroke="#fff9e8" />
        <path d={BEAN_RIG.waist} strokeDasharray="3 3" />
        <line x1={gx - 68} x2={gx + 68} y1={gy} y2={gy} strokeDasharray="4 3" />
        {marks.map(([name, [x, y]]) => (
          <circle key={name} cx={x} cy={y} r={2.5} fill="#fff9e8">
            <title>{name}</title>
          </circle>
        ))}
      </g>
    </svg>
  );
}
