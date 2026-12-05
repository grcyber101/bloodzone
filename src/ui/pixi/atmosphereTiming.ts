export type AtmosphereEffect = "camera" | "neon" | "industrial" | "broadcast" | "floor" | "combat";
export type AtmospherePause = "Reduced motion" | "Page hidden" | "Arena offscreen";

export function atmospherePause(reduced: boolean, hidden: boolean, inView: boolean): AtmospherePause | undefined {
  if (reduced) return "Reduced motion";
  if (hidden) return "Page hidden";
  if (!inView) return "Arena offscreen";
}

export const cameraDuration = 480;
export const cameraMinGap = 2600;

export function cameraDelay(random: number, first = false) {
  return first ? 850 + random * 650 : 3600 + random * 3100;
}

export function pulseEnvelope(elapsed: number, duration: number, rise = 0.28) {
  const phase = elapsed / duration;
  if (phase <= 0 || phase >= 1) return 0;
  const ramp = Math.min(phase / rise, (1 - phase) / (1 - rise));
  return ramp * ramp * (3 - 2 * ramp);
}
