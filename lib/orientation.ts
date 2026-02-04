/**
 * Orientation helpers
 * - lockToPortrait(): tries the Screen Orientation API and returns a boolean
 *   indicating whether the lock succeeded.
 * - unlockOrientation(): best-effort unlock wrapper.
 */

export async function lockToPortrait(): Promise<boolean> {
  if (typeof window === "undefined") return false;

  const nav: any = window.navigator || {};

  // Modern API: screen.orientation.lock
  const s: any = window.screen as any;
  if (s && typeof s.orientation === "object" && typeof s.orientation.lock === "function") {
    try {
      // Use generic 'portrait' so it works for both portrait-primary/secondary
      await s.orientation.lock("portrait");
      return true;
    } catch (err) {
      // Lock failed (e.g., not in fullscreen, not allowed, or not supported)
      console.warn("Orientation lock failed:", err);
      return false;
    }
  }

  // Legacy vendor-prefixed support (rare): try lockOrientation / moz/ etc.
  const legacyLock = (s && (s.lockOrientation || s.mozLockOrientation || s.msLockOrientation));
  if (typeof legacyLock === "function") {
    try {
      const ok = legacyLock("portrait");
      return !!ok;
    } catch (err) {
      console.warn("Legacy orientation lock failed:", err);
      return false;
    }
  }

  // No supported API found
  return false;
}

export function unlockOrientation(): void {
  if (typeof window === "undefined") return;
  const s: any = window.screen as any;
  try {
    if (s && s.orientation && typeof s.orientation.unlock === "function") {
      s.orientation.unlock();
      return;
    }
    const legacyUnlock = s && (s.unlockOrientation || s.mozUnlockOrientation || s.msUnlockOrientation);
    if (typeof legacyUnlock === "function") {
      legacyUnlock();
    }
  } catch (err) {
    // Best-effort only; don't throw
    console.warn("Orientation unlock failed:", err);
  }
}

export default { lockToPortrait, unlockOrientation };
