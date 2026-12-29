import { describe, expect, it, vi } from "vitest";
import { audioDefaults, MatchAudio, readAudioSettings } from "./matchAudio";

function testAudio(ambience = true, score?: "arena"|"club") {
  const sources: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; loop: boolean }[] = [];
  const node = () => ({ connect: vi.fn(), disconnect: vi.fn() });
  const context = {
    state: "running", currentTime: 0, destination: {},
    createGain: () => ({ ...node(), gain: { setTargetAtTime: vi.fn(), value: 1 } }),
    createBuffer: vi.fn(() => ({ getChannelData: () => new Float32Array(64) })),
    createBufferSource: () => {
      const source = { ...node(), loop: false, playbackRate: { value: 1 }, start: vi.fn(), stop: vi.fn() };
      sources.push(source);
      return source;
    },
    resume: vi.fn(async () => { context.state = "running"; }),
    suspend: vi.fn(async () => { context.state = "suspended"; }),
    close: vi.fn(async () => { context.state = "closed"; }),
  };
  const audio = new MatchAudio(() => context as unknown as AudioContext, ambience,score);
  return { audio, context, sources };
}

describe("match audio", () => {
  it.each([["draft-complete", 72765], ["qualified", 97020]] as const)("caches %s and cuts it on interruption", (cue, length) => {
    const { audio, context, sources } = testAudio(false);
    audio.unlock();
    audio.play(cue);
    audio.clearEffects();
    expect(sources[0].stop).toHaveBeenCalledOnce();
    audio.play(cue);
    expect(context.createBuffer).toHaveBeenCalledOnce();
    expect(context.createBuffer).toHaveBeenCalledWith(1, length, 22050);
    audio.setHidden(true);
    expect(sources[1].stop).toHaveBeenCalledOnce();
    audio.setHidden(false);
    audio.configure({ ...audioDefaults, muted: true });
    audio.play(cue);
    expect(sources).toHaveLength(2);
    audio.dispose();
  });

  it("fills old or broken settings and clamps finite saved levels", () => {
    expect(readAudioSettings("broken")).toEqual(audioDefaults);
    expect(readAudioSettings('{"master":2,"effects":-1,"ambience":"loud","muted":true}')).toEqual({
      ...audioDefaults, master: 1, effects: 0, muted: true,
    });
  });

  it("starts on gesture, reuses buffers, and resumes with a single bed after visibility and mute changes", async () => {
    const { audio, context, sources } = testAudio();
    audio.play("ranged");
    expect(sources).toHaveLength(0);
    audio.unlock();
    audio.unlock();
    audio.play("ranged");
    audio.play("ranged");
    expect(context.createBuffer).toHaveBeenCalledTimes(2);
    expect(sources.filter(({ loop }) => loop)).toHaveLength(1);
    audio.setHidden(true);
    expect(context.state).toBe("suspended");
    expect(sources.every((source) => source.stop.mock.calls.length === 1)).toBe(true);
    audio.configure({ ...audioDefaults, muted: true });
    audio.setHidden(false);
    await Promise.resolve();
    expect(audio.status).toBe("muted");
    expect(sources).toHaveLength(3);
    audio.configure(audioDefaults);
    await Promise.resolve();
    expect(sources.filter(({ loop }) => loop)).toHaveLength(2);
    expect(context.createBuffer).toHaveBeenCalledTimes(2);
    audio.dispose();
    expect(context.state).toBe("closed");
    expect(sources.at(-1)?.stop).toHaveBeenCalledOnce();
  });

  it("plays a gesture-driven channel switch without an arena bed and respects mute", () => {
    const { audio, sources } = testAudio(false);
    audio.unlock();
    audio.play("switch");
    expect(sources).toHaveLength(1);
    expect(sources[0].loop).toBe(false);
    audio.configure({ ...audioDefaults, muted: true });
    audio.play("card");
    expect(sources).toHaveLength(1);
    expect(sources[0].stop).toHaveBeenCalledOnce();
    audio.dispose();
  });

  it("cuts presenter cues on interruption and reuses them without an arena bed", () => {
    const { audio, context, sources } = testAudio(false);
    audio.unlock();
    audio.play("max-welcome", .09);
    audio.clearEffects();
    expect(sources[0].stop).toHaveBeenCalledOnce();
    audio.play("max-welcome");
    audio.play("nikki-chuckle");
    expect(context.createBuffer).toHaveBeenCalledTimes(2);
    audio.setHidden(true);
    audio.play("nikki-cut");
    expect(sources).toHaveLength(3);
    expect(sources.every(s => !s.loop && s.stop.mock.calls.length === 1)).toBe(true);
    audio.configure({ ...audioDefaults, muted: true });
    audio.setHidden(false);
    audio.play("nikki-cut");
    expect(sources).toHaveLength(3);
    audio.dispose();
  });

  it("caps low-priority voices and reserves room for significant impacts", () => {
    const { audio, sources } = testAudio();
    audio.unlock();
    for (let i = 0; i < 14; i++) audio.play("card");
    expect(sources).toHaveLength(9);
    audio.play("knockout");
    expect(sources).toHaveLength(10);
    expect(sources[1].stop).toHaveBeenCalledOnce();
    expect(sources.at(-1)?.start).toHaveBeenCalledOnce();
  });
});

it("reuses one relay sample and respects silence and suspension",()=>{
  const {audio,context,sources}=testAudio(false);
  audio.unlock();
  audio.play("turn");
  audio.stopTurn();
  expect(sources[0].stop).toHaveBeenCalledOnce();
  audio.play("turn");
  expect(context.createBuffer).toHaveBeenCalledTimes(1);
  for(const setting of [{master:0},{effects:0},{muted:true}]){
    audio.configure({...audioDefaults,...setting});
    audio.play("turn");
  }
  audio.setHidden(true);
  audio.play("turn");
  expect(sources).toHaveLength(2);
  audio.dispose();
});

it.each(["arena","club"] as const)("owns one %s loop and stops it at exit",arrangement=>{
  const {audio,sources}=testAudio(false,arrangement);
  audio.unlock();
  audio.unlock();
  expect(sources.filter(s=>s.loop)).toHaveLength(1);
  audio.setHidden(true);
  expect(sources[0].stop).toHaveBeenCalledOnce();
  audio.dispose();
});

it("switches location scores without stacking loops or defeating mute", async () => {
  const { audio, sources } = testAudio(false);
  audio.setScore("menu");
  audio.unlock();
  audio.setScore("bay");
  audio.setScore("bay");
  expect(sources).toHaveLength(2);
  expect(sources[0].stop).toHaveBeenCalledOnce();
  audio.configure({ ...audioDefaults, muted:true });
  audio.setScore("road");
  expect(sources[1].stop).toHaveBeenCalledOnce();
  expect(sources).toHaveLength(2);
  audio.configure(audioDefaults);
  await Promise.resolve();
  expect(sources).toHaveLength(3);
  audio.setScore(undefined);
  expect(sources[2].stop).toHaveBeenCalledOnce();
  audio.dispose();
});
