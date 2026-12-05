import { describe, expect, it } from "vitest";
import { atmospherePause, cameraDelay, cameraDuration, cameraMinGap, pulseEnvelope } from "./atmosphereTiming";

describe("arena atmosphere timing", () => {
  it("schedules an early first flash and spaces later flashes apart", () => {
    expect(cameraDelay(0, true)).toBeGreaterThan(0);
    expect(cameraDelay(1, true) + cameraDuration).toBeLessThan(5000);
    expect(cameraDelay(0)).toBeGreaterThan(cameraMinGap);
    expect(cameraMinGap).toBeGreaterThan(cameraDuration);
  });

  it("fades to zero after a single continuous flash", () => {
    expect(pulseEnvelope(0, cameraDuration)).toBe(0);
    expect(pulseEnvelope(cameraDuration * 0.28, cameraDuration)).toBeCloseTo(1);
    expect(pulseEnvelope(cameraDuration * 0.75, cameraDuration)).toBeLessThan(0.5);
    expect(pulseEnvelope(cameraDuration, cameraDuration)).toBe(0);
  });

  it("identifies suppressed animation and allows a visible match to animate", () => {
    expect(atmospherePause(true, false, true)).toBe("Reduced motion");
    expect(atmospherePause(false, true, true)).toBe("Page hidden");
    expect(atmospherePause(false, false, false)).toBe("Arena offscreen");
    expect(atmospherePause(false, false, true)).toBeUndefined();
  });
});
