import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { franchises } from "../../engine/franchises";
import { timeline } from "./collision";
import { broadcastFanfare, collision } from "./draftFanfare";
import { MatchupBroadcast } from "./MatchupBroadcast";

describe("Collision", () => {
  it("completes once per take, even after repeated skips or cancellation", () => {
    const done = vi.fn();
    const first = timeline(done);
    first.advance(2999);
    expect(done).not.toHaveBeenCalled();
    first.advance(1);
    first.skip();
    first.advance(100);
    const second = timeline(done);
    second.skip();
    second.skip();
    second.advance(3000);
    const third = timeline(done);
    third.cancel();
    third.skip();
    third.advance(3000);
    expect(done.mock.calls).toEqual([["completed"], ["skipped"]]);
  });

  it("synthesises a finite, repeatable three-second cue with an impact at one second", () => {
    function render() {
      const context = { createBuffer: (_channels: number, n: number) => {
        const data = new Float32Array(n);
        return { getChannelData: () => data };
      }} as unknown as AudioContext;
      return broadcastFanfare(context, "collision").getChannelData(0);
    }
    const wave = render();
    expect(wave.length).toBe(22050 * collision.duration / 1000);
    expect(wave.every(n => Number.isFinite(n) && Math.abs(n) <= 1)).toBe(true);
    const copy = render();
    expect(wave.every((n,i) => n === copy[i])).toBe(true);
    expect(Math.max(...wave.slice(22050, 24000))).toBeGreaterThan(.4);
    expect(Math.abs(wave.at(-1)!)).toBeLessThan(.001);
  });

  it("renders all twelve franchises with the supplied identities and only committed stakes", () => {
    const sides = franchises.map(f => ({ ...f.logo, emblemId: "custom" as const, name:f.name, coach:f.coach }));
    for (const [i, upper] of sides.entries()) {
      const lower = sides[(i + 1) % sides.length];
      const stake = ([0,1,2,3] as const)[i % 4];
      const html = renderToStaticMarkup(<MatchupBroadcast ref={null} upper={upper} lower={lower}
        stake={stake} onReady={() => {}} onComplete={() => {}} />);
      for (const side of [upper,lower]) {
        expect(html).toContain(side.name);
        expect(html).toContain(side.coach);
      }
      expect(html.includes("pack-icon")).toBe(stake > 0);
      if (stake) expect(html).toContain(stake + " Trade Pack" + (stake === 1 ? "" : "s") + "<");
      else expect(html).toContain("Scrim");
    }
  });
});
