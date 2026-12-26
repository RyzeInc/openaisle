/**
 * Audio & Haptic Feedback Utilities
 * 
 * Provides distinct audio cues for different scanning events:
 * - Barcode lock: Short beep (higher pitch)
 * - Price lock: Confirmation tone (two-note)
 * - Save success: Pleasant ding (musical)
 * - Error: Low buzz
 */

// ============================================
// AUDIO CONTEXT MANAGEMENT
// ============================================

let audioContext: AudioContext | null = null;

const MUTE_KEY = "openaisle:scan-muted";

export function isSoundMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    // Private browsing: the choice just isn't remembered.
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined" || isSoundMuted()) return null;
  
  if (!audioContext) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioContext = new AudioCtx();
    }
  }
  
  // Resume if suspended (required for iOS)
  if (audioContext && audioContext.state === "suspended") {
    audioContext.resume().catch(() => {});
  }
  
  return audioContext;
}

// ============================================
// SOUND GENERATORS
// ============================================

/**
 * Barcode Lock Sound
 * Short, crisp beep at 880Hz (A5)
 * Duration: 70ms
 */
export function playBarcodeLockSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = "square";
    osc.frequency.value = 880; // A5
    
    gain.gain.setValueAtTime(0.04, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.07);
  } catch {
    // Ignore audio errors
  }
}

/**
 * Price Lock Sound
 * Two-note confirmation (C5 -> E5)
 * Duration: 150ms total
 */
export function playPriceLockSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    
    // First note: C5 (523Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    
    osc1.type = "sine";
    osc1.frequency.value = 523;
    
    gain1.gain.setValueAtTime(0.05, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    
    osc1.start(ctx.currentTime);
    osc1.stop(ctx.currentTime + 0.08);
    
    // Second note: E5 (659Hz)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    
    osc2.type = "sine";
    osc2.frequency.value = 659;
    
    gain2.gain.setValueAtTime(0.05, ctx.currentTime + 0.07);
    gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    
    osc2.start(ctx.currentTime + 0.07);
    osc2.stop(ctx.currentTime + 0.15);
  } catch {
    // Ignore audio errors
  }
}

/**
 * Save Success Sound
 * Pleasant ding with harmonics (G5 + overtones)
 * Duration: 300ms
 */
export function playSaveSuccessSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    
    // Fundamental: G5 (784Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    
    osc1.type = "sine";
    osc1.frequency.value = 784;
    
    gain1.gain.setValueAtTime(0.06, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    
    osc1.start(ctx.currentTime);
    osc1.stop(ctx.currentTime + 0.3);
    
    // Overtone: B5 (988Hz) - adds brightness
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    
    osc2.type = "sine";
    osc2.frequency.value = 988;
    
    gain2.gain.setValueAtTime(0.03, ctx.currentTime);
    gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
    
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    
    osc2.start(ctx.currentTime);
    osc2.stop(ctx.currentTime + 0.2);
    
    // High overtone: D6 (1175Hz)
    const osc3 = ctx.createOscillator();
    const gain3 = ctx.createGain();
    
    osc3.type = "sine";
    osc3.frequency.value = 1175;
    
    gain3.gain.setValueAtTime(0.015, ctx.currentTime);
    gain3.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    
    osc3.connect(gain3);
    gain3.connect(ctx.destination);
    
    osc3.start(ctx.currentTime);
    osc3.stop(ctx.currentTime + 0.15);
  } catch {
    // Ignore audio errors
  }
}

/**
 * Error Sound
 * Low buzz (150Hz)
 * Duration: 150ms
 */
export function playErrorSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = "sawtooth";
    osc.frequency.value = 150;
    
    gain.gain.setValueAtTime(0.03, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.15);
  } catch {
    // Ignore audio errors
  }
}

// ============================================
// HAPTIC FEEDBACK
// ============================================

export type HapticPattern = "light" | "medium" | "heavy" | "success" | "error" | "warning";

const HAPTIC_PATTERNS: Record<HapticPattern, number | number[]> = {
  light: 10,
  medium: 20,
  heavy: 40,
  success: [10, 50, 20],  // Short-pause-medium
  error: [50, 30, 50],    // Long-pause-long
  warning: [30, 20, 30],  // Medium-pause-medium
};

/**
 * Trigger haptic feedback if available
 */
export function triggerHaptic(pattern: HapticPattern = "light"): void {
  if (typeof navigator === "undefined") return;
  if (!("vibrate" in navigator)) return;
  
  try {
    const vibrationPattern = HAPTIC_PATTERNS[pattern];
    navigator.vibrate(vibrationPattern);
  } catch {
    // Ignore haptic errors
  }
}

// ============================================
// COMBINED FEEDBACK HELPERS
// ============================================

/**
 * Barcode locked feedback - sound + haptic
 */
export function feedbackBarcodeLocked(): void {
  playBarcodeLockSound();
  triggerHaptic("medium");
}

/**
 * Price locked feedback - sound + haptic
 */
export function feedbackPriceLocked(): void {
  playPriceLockSound();
  triggerHaptic("light");
}

/**
 * Save success feedback - sound + haptic
 */
export function feedbackSaveSuccess(): void {
  playSaveSuccessSound();
  triggerHaptic("success");
}

/**
 * Error feedback - sound + haptic
 */
export function feedbackError(): void {
  playErrorSound();
  triggerHaptic("error");
}

// ============================================
// INITIALIZATION
// ============================================

/**
 * Pre-initialize audio context on first user interaction
 * Call this on a button click or touch event to enable audio on iOS
 */
export function initAudioContext(): void {
  getAudioContext();
}
