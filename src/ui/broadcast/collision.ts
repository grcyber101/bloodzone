import { progressionStorageKey } from "../progressionStorageKey";
import { audioPreference, readAudioSettings } from "../pixi/matchAudio";
import { observeVisibility, scenePaused } from "../sceneVisibility";
import { broadcastFanfare, collision } from "./draftFanfare";

export type Finish = "skipped" | "completed";

export function timeline(complete: (reason: Finish) => void) {
  let done = false;
  let elapsed = 0;
  return {
    advance(ms: number) {
      elapsed = Math.min(collision.duration, elapsed + ms);
      if (elapsed === collision.duration && !done) {
        done = true;
        complete("completed");
      }
      return elapsed;
    },
    skip() {
      if (done) return;
      done = true;
      complete("skipped");
    },
    cancel() { done = true; },
  };
}

export function armCollision(playtest = false) {
  let context: AudioContext | undefined;
  try {
    const settings = readAudioSettings(localStorage.getItem(progressionStorageKey(audioPreference, playtest)));
    if (settings.muted || !settings.master || !settings.effects) return null;
    context = new AudioContext();
    void context.resume().catch(() => {});
    return { context, gain: settings.master * settings.effects };
  } catch {
    void context?.close().catch(() => {});
    return null;
  }
}

export type CollisionAudio = ReturnType<typeof armCollision>;

function music(bus: CollisionAudio) {
  if (!bus) return;
  const { context, gain } = bus;
  try {
    const source = context.createBufferSource();
    const volume = context.createGain();
    volume.gain.value = gain;
    source.buffer = broadcastFanfare(context, "collision");
    source.connect(volume).connect(context.destination);
    source.start();
    return context;
  } catch {
    void context.close().catch(() => {});
  }
}

// Paused Web Animations are sampled together. Only time on air advances the clock.
export function playCollision(root: HTMLElement, reduced: boolean, silent: boolean, complete: (reason: Finish) => void, bus?: CollisionAudio) {
  const effects: { animation: Animation; delay: number }[] = [];
  function animate(selector: string, delay: number, end: number, frames: Keyframe[]) {
    root.querySelectorAll(selector).forEach(node => {
      const animation = node.animate(frames, { duration: end - delay, fill: "both", easing: "cubic-bezier(.2,.75,.25,1)" });
      animation.pause();
      animation.currentTime = 0;
      effects.push({ animation, delay });
    });
  }
  const { challengers, strike, hold } = collision;
  if (!reduced && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    animate(".collision-brand", 0, challengers, [{ transform:"scale(1.45)", opacity:0 }, { transform:"none", opacity:1 }]);
    for (const [side, direction] of [["upper", -1], ["lower", 1]] as const) {
      animate("." + side + " .territory", 0, challengers, [
        { transform:"translateX(" + direction * 110 + "%)" }, { transform:"none" },
      ]);
      animate("." + side + " .collision-mark", challengers, strike, [
        { transform:"translateX(" + direction * 125 + "%) scale(.58)" },
        { transform:"scale(1.09)", offset:.73 }, { transform:"none" },
      ]);
      animate("." + side + " .collision-copy", challengers + 105, strike, [
        { transform:"translateX(" + -direction * 125 + "%)" }, { transform:"none" },
      ]);
    }
    animate(".collision-burst", strike, hold, [
      { transform:"scale(0)" }, { transform:"scale(1.16)", offset:.58 }, { transform:"none" },
    ]);
    animate(".collision-vs", strike, hold, [
      { transform:"scale(2.3) rotate(-17deg)", opacity:0 },
      { transform:"scale(.88)", opacity:1, offset:.5 }, { transform:"none", opacity:1 },
    ]);
  }
  const audio = music(silent ? null : bus === undefined ? armCollision() : bus);
  let frame = 0, last = performance.now();
  let closed = false;
  const clock = timeline(reason => { dispose(); complete(reason); });
  function tick() {
    if (closed || scenePaused()) return;
    const now = performance.now();
    const elapsed = clock.advance(now - last);
    last = now;
    if (closed) return;
    for (const { animation, delay } of effects) animation.currentTime = Math.max(0, elapsed - delay);
    frame = requestAnimationFrame(tick);
  }
  const unsubscribe = observeVisibility(() => {
    cancelAnimationFrame(frame);
    if (scenePaused()) void audio?.suspend().catch(() => {});
    else {
      void audio?.resume().catch(() => {});
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  });
  function dispose() {
    if (closed) return;
    closed = true;
    clock.cancel();
    unsubscribe();
    cancelAnimationFrame(frame);
    for (const { animation } of effects) animation.cancel();
    void audio?.close().catch(() => {});
  }
  frame = requestAnimationFrame(tick);
  return { dispose, skip: clock.skip };
}
