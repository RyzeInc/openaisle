import { useEffect, useState } from "react";

import { BeanAvatar, type BeanAvatarProps } from "@/components/gamification/BeanAvatar";

export function WalkPreview(props: BeanAvatarProps) {
  const [phase, setPhase] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    function update() {
      setReducedMotion(preference.matches);
      if (preference.matches) setPlaying(false);
    }
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!playing || reducedMotion) return;
    const duration = 1250;
    // Resume from the current frame. Quantize playback to 25 updates per second.
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const advance = (now - last) / duration;
      if (!document.hidden) setPhase((current) => (current + advance) % 1);
      last = now;
    }, 40);
    return () => window.clearInterval(timer);
  }, [playing, reducedMotion]);

  return (
    <div className="walk">
      <div className="drawing">
        <BeanAvatar {...props} grain={false} walkPhase={phase} />
      </div>
      <div className="walk-controls">
        {!reducedMotion && (
          <button type="button" onClick={() => setPlaying(!playing)}>
            {playing ? "Pause" : "Play"}
          </button>
        )}
        <label>
          <span>Stride</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(phase * 100)}
            onChange={(event) => {
              setPlaying(false);
              setPhase(Number(event.target.value) / 100);
            }}
          />
        </label>
      </div>
    </div>
  );
}
